// Quote extraction, the code side (ARCHITECTURE §6.5, §6.6 item 2a, §8.2; DECISIONS C4, S5, R1, R17).
// The LLM (or, in sim, the persona's ground truth) says WHAT the dealer said; this file decides what to
// believe: it maps the raw JSON strictly, inherits a haggle or match-final quote from the dealer's earlier
// one, and runs the transcript checks (disclosure, every rate said by the dealer, the read-back "हाँ").
// Pure: no Convex imports. lib/pricing.ts then computes every total and flag.
import type {
  BillType,
  DeliverBy,
  GstMode,
  LumpSumPart,
  OrderItem,
  QuoteLine,
  Round,
  StockState,
  Tier,
  Unit,
  UnpricedKind,
  WeightBasis,
} from "./domain";
import { candidateAmounts } from "./numbers";
import { chargeForOrder, type ChargeBasis, type QuoteFacts } from "./pricing";
import { disclosureMade, parseTurns, type Turn } from "./transcript";

// ── Types ──────────────────────────────────────────────────────────────────────────────

export type ExtractOutcome = "quoted" | "declined" | "callback" | "opt_out" | "terms_changed" | "confirmed" | "no_quote";

/** Terms as the dealer said them. Undefined (or "unknown" for bill and weighing) means not said. */
export interface ExtractedTerms {
  lines: QuoteLine[];
  lumpSumTotal?: number;
  lumpSumIncludes?: LumpSumPart[];
  lumpSumScope?: "order" | "partial";
  deliveryCharge?: number;
  unloadingCharge?: number;
  deliveryEtaText?: string;
  deliveryBy?: DeliverBy;
  creditDays?: number;
  billType?: BillType;
  weightBasis?: WeightBasis;
  validityText?: string;
  /** R48: percentages he gave in this call without a rupee figure (a discount, a surcharge, interest on credit). */
  unpriced?: UnpricedKind[];
  /** R51: a discount he gave as a percentage of the bill (10 = 10%), which code applies (lib/pricing.ts). */
  discountPct?: number;
}

export interface Extraction extends ExtractedTerms {
  outcome: ExtractOutcome;
  callbackWhenText?: string;
  /** Match calls only: what the dealer said BEFORE any other number was cited (P2, R1). */
  first?: ExtractedTerms;
  saidFinal: boolean;
  confidence: number;
}

// ── Strict mapping of raw JSON (the LLM's answer, or a job argument) ─────────────────────

const OUTCOMES: readonly ExtractOutcome[] = ["quoted", "declined", "callback", "opt_out", "terms_changed", "confirmed", "no_quote"];
const UNITS: readonly Unit[] = ["kg", "ton", "quintal", "bag"];
const GST_MODES: readonly GstMode[] = ["included", "extra", "unknown"];
const TIERS: readonly Tier[] = ["branded", "local_isi", "any"];
const STOCK: readonly StockState[] = ["yes", "partial", "no", "unknown"];
const BILLS: readonly BillType[] = ["pakka", "kachcha", "unknown"];
const WEIGHTS: readonly WeightBasis[] = ["kanta", "standard", "unknown"];
const DELIVER: readonly DeliverBy[] = ["today", "tomorrow_morning", "tomorrow", "day_after", "this_week", "flexible"];
const PARTS: readonly LumpSumPart[] = ["gst", "delivery", "unloading"];
const BASES: readonly ChargeBasis[] = ["total", "per_quintal", "per_ton", "per_bag"];
const UNPRICED: readonly UnpricedKind[] = ["discount", "surcharge", "credit_surcharge"];

/**
 * Words a dealer says for a type, a grade or a promise, not a company (CALL_SCRIPT: "TMT, ISI, Fe500D, PPC, OPC or
 * लोकल is a type, not a company"). Live calls on 4 and 5 Dec 2026 stored "TMT" and "पक्की कंपनी" as brands, so such
 * a quote looked complete; code now reads them as no brand (brand_unknown), whatever the model wrote (R48).
 */
const NOT_BRAND_WORDS = new Set([
  "tmt", "टीएमटी", "isi", "आईएसआई", "fe500", "fe500d", "fe550", "fe550d", "fe", "500", "500d", "550", "550d", "ppc", "पीपीसी", "opc", "ओपीसी",
  "लोकल", "local", "branded", "ब्रांडेड", "ब्रांड", "brand", "कंपनी", "कम्पनी", "company", "co", "पक्की", "पक्का", "pakki", "pakka", "अच्छी",
  "अच्छा", "बढ़िया", "बढ़िया", "badhiya", "achhi", "original", "ओरिजिनल", "असली", "कोई", "भी", "any", "सरिया", "सीमेंट", "cement", "steel", "स्टील",
  "का", "की", "के", "वाला", "वाली", "वाले", "होगा", "होगी", "है", "the",
]);

/** A brand only when some word of it is more than a type, grade or "पक्की कंपनी" (R48). */
export function isRealBrand(brand: string): boolean {
  const words = brand.normalize("NFC").toLowerCase().replace(/[.,।()'"-]/g, " ").split(/\s+/).filter(Boolean);
  return words.some((w) => !NOT_BRAND_WORDS.has(w));
}
/** Display-only text from a call is kept short and never reaches an agent (S3, R7). */
const MAX_TEXT = 80;

type Raw = Record<string, unknown>;
const isObj = (x: unknown): x is Raw => typeof x === "object" && x !== null && !Array.isArray(x);
const oneOf = <T extends string>(x: unknown, allowed: readonly T[]): T | undefined =>
  typeof x === "string" && (allowed as readonly string[]).includes(x) ? (x as T) : undefined;
/** A non-negative finite number, else undefined (null, strings and NaN are "not said"). */
const amount = (x: unknown): number | undefined => (typeof x === "number" && Number.isFinite(x) && x >= 0 ? x : undefined);
const text = (x: unknown): string | undefined => {
  if (typeof x !== "string") return undefined;
  const t = x.replace(/\s+/g, " ").trim();
  return t === "" ? undefined : t.slice(0, MAX_TEXT);
};
const days = (x: unknown): number | undefined => {
  const n = amount(x);
  return n === undefined || n > 365 ? undefined : Math.round(n);
};

function mapLine(raw: unknown, itemIds: ReadonlySet<string>): QuoteLine | null {
  if (!isObj(raw)) return null;
  const orderItemId = typeof raw.orderItemId === "string" ? raw.orderItemId : undefined;
  const rateUnit = oneOf(raw.rateUnit, UNITS);
  if (orderItemId === undefined || !itemIds.has(orderItemId) || rateUnit === undefined) return null;
  const inStock = oneOf(raw.inStock, STOCK) ?? "unknown";
  const rate = amount(raw.rate);
  // A line without a rate is kept only to record "not in stock" (pricing then flags missing_item).
  if ((rate === undefined || rate === 0) && inStock !== "no") return null;
  const line: QuoteLine = { orderItemId, rate: rate ?? 0, rateUnit, gstMode: oneOf(raw.gstMode, GST_MODES) ?? "unknown", inStock };
  const brand = text(raw.brandOffered);
  if (brand !== undefined && isRealBrand(brand)) line.brandOffered = brand;
  const tier = oneOf(raw.tierOffered, TIERS);
  if (tier !== undefined) line.tierOffered = tier;
  const creditRate = amount(raw.creditRate);
  if (creditRate !== undefined && creditRate > 0) line.creditRate = creditRate;
  return line;
}

function mapTerms(raw: Raw, items: readonly OrderItem[]): ExtractedTerms {
  const itemIds = new Set(items.map((i) => i.id));
  const lines: QuoteLine[] = [];
  for (const l of Array.isArray(raw.lines) ? raw.lines : []) {
    const line = mapLine(l, itemIds);
    // One line per item: the first one the model gave.
    if (line !== null && !lines.some((x) => x.orderItemId === line.orderItemId)) lines.push(line);
  }
  const terms: ExtractedTerms = { lines };
  const lump = amount(raw.lumpSumTotal);
  if (lump !== undefined && lump > 0) {
    terms.lumpSumTotal = lump;
    const parts = Array.isArray(raw.lumpSumIncludes) ? raw.lumpSumIncludes.map((p) => oneOf(p, PARTS)).filter((p): p is LumpSumPart => p !== undefined) : [];
    terms.lumpSumIncludes = [...new Set(parts)];
    const scope = oneOf(raw.lumpSumScope, ["order", "partial"] as const);
    if (scope !== undefined) terms.lumpSumScope = scope;
  }
  const set = <K extends keyof ExtractedTerms>(k: K, val: ExtractedTerms[K] | undefined) => {
    if (val !== undefined) terms[k] = val;
  };
  // R48: a charge said per quintal, ton or bag becomes what it comes to for this order (lib/pricing.ts).
  const charge = (value: unknown, basis: unknown) => {
    const a = amount(value);
    return a === undefined ? undefined : chargeForOrder(a, oneOf(basis, BASES) ?? "total", items);
  };
  set("deliveryCharge", charge(raw.deliveryCharge, raw.deliveryChargeBasis));
  set("unloadingCharge", charge(raw.unloadingCharge, raw.unloadingChargeBasis));
  set("deliveryEtaText", text(raw.deliveryEtaText));
  set("deliveryBy", oneOf(raw.deliveryBy, DELIVER));
  set("creditDays", days(raw.creditDays));
  set("billType", oneOf(raw.billType, BILLS));
  set("weightBasis", oneOf(raw.weightBasis, WEIGHTS));
  set("validityText", text(raw.validityText));
  const unpriced = Array.isArray(raw.unpricedTerms)
    ? raw.unpricedTerms.map((u) => oneOf(isObj(u) ? u.kind : u, UNPRICED)).filter((k): k is UnpricedKind => k !== undefined)
    : [];
  // Interest on credit is priced once every quoted item has its credit rate in rupees (the model listed it anyway
  // in a rehearsal where the dealer gave both).
  const quoted = lines.filter((l) => l.inStock !== "no");
  const creditPriced = quoted.length > 0 && quoted.every((l) => l.creditRate !== undefined);
  let kept = [...new Set(unpriced)].filter((k) => !(k === "credit_surcharge" && creditPriced));
  // R51: a discount with its percentage is priced in code; without one (or a percentage too large to trust) it stays unpriced.
  const pct = amount(raw.discountPercent);
  if (pct !== undefined && pct > 0 && pct <= 100) {
    terms.discountPct = pct;
    kept = kept.filter((k) => k !== "discount");
  }
  if (kept.length > 0) terms.unpriced = kept;
  return terms;
}

/**
 * Maps raw JSON (the LLM's answer to the §8.2 schema, or a job argument) to an Extraction. Never trusts
 * it: unknown item ids, units and enum values are dropped, nulls become "not said", negative or
 * non-numeric figures are ignored, text is trimmed, and confidence is clamped to 0..1.
 */
export function parseExtraction(raw: unknown, items: readonly OrderItem[], round?: Round): Extraction {
  const r = isObj(raw) ? raw : {};
  const conf = typeof r.confidence === "number" && Number.isFinite(r.confidence) ? Math.min(1, Math.max(0, r.confidence)) : 0;
  const terms = mapTerms(r, items);
  let outcome = oneOf(r.outcome, OUTCOMES) ?? "no_quote";
  // "confirmed" and "terms_changed" only exist on a confirm call. Code, not the LLM, decides: elsewhere a
  // dealer agreeing with the read-back ("हाँ जी, सही है") is still a quote if he said a figure.
  if (round !== undefined && round !== "confirm" && (outcome === "confirmed" || outcome === "terms_changed")) {
    outcome = ratesSaid(terms).length > 0 || terms.lumpSumTotal !== undefined ? "quoted" : "no_quote";
  }
  const out: Extraction = {
    ...terms,
    outcome,
    saidFinal: r.saidFinal === true,
    confidence: conf,
  };
  const when = text(r.callbackWhenText);
  if (when !== undefined) out.callbackWhenText = when;
  if (isObj(r.first)) out.first = mapTerms(r.first, items);
  return out;
}

// R48: a percentage the model listed as unpriced although he said the new rate in rupees later in the call (the
// agent asks for it). Each kind is looked for in his turns; a later turn of his that says one of his quoted rates
// (the cash rate for a discount or surcharge, the credit rate for credit interest) settles it.
const PERCENT = /%|प्रतिशत|परसेंट|पर्सेंट|percent/iu;
const KIND_WORDS: Record<UnpricedKind, RegExp> = {
  // "लेस": the 8 Dec live call's "10% लेस कर देंगे" (R51).
  discount: /डिस्काउंट|छूट|कम|लेस|घटा|discount|less/iu,
  credit_surcharge: /उधार|ब्याज|क्रेडिट|credit|interest/iu,
  surcharge: /ज़्यादा|ज्यादा|extra|अलग|ऊपर/iu,
};

/** The percentages a turn says: "10%", "10 प्रतिशत", "दस प्रतिशत" → [10]. */
function percentsSaid(text: string): number[] {
  if (!PERCENT.test(text)) return [];
  const digits = [...text.matchAll(/(\d+(?:\.\d+)?)\s*(?:%|प्रतिशत|परसेंट|पर्सेंट|percent)/giu)].map((m) => Number(m[1]));
  return [...new Set([...digits, ...candidateAmounts(text)])];
}

/**
 * R51: a percentage discount is applied only as he said it. It must be in one of his turns, with discount words
 * and that very number (never a figure the model made up); and if a later turn of his says one of the quoted
 * rates, the discount is already in those rates and is not applied again. Otherwise it is dropped.
 */
function settleDiscount(turns: Turn[], ex: Extraction): Extraction {
  const pct = ex.discountPct;
  if (pct === undefined) return ex;
  const at = turns.findIndex((t) => t.speaker === "dealer" && KIND_WORDS.discount.test(t.text) && percentsSaid(t.text).includes(pct));
  // His figure can sit in the turn before the discount words ("टोटल बिल में से 10%।" … "लेस कर देंगे।").
  const atSplit = at >= 0 ? at : turns.findIndex((t, i) => t.speaker === "dealer" && percentsSaid(t.text).includes(pct) && turns.slice(i + 1, i + 3).some((n) => n.speaker === "dealer" && KIND_WORDS.discount.test(n.text)));
  // A quoted rate he says after the percentage that he had NOT said before it is the new, discounted rate.
  const before = new Set(turns.slice(0, Math.max(0, atSplit)).filter((t) => t.speaker === "dealer").flatMap((t) => candidateAmounts(t.text)));
  const fresh = new Set(ex.lines.filter((l) => l.inStock !== "no").map((l) => l.rate).filter((r) => !before.has(r)));
  const restated = atSplit >= 0 && turns.slice(atSplit + 1).some((t) => t.speaker === "dealer" && candidateAmounts(t.text).some((a) => fresh.has(a)));
  if (atSplit >= 0 && !restated) return ex;
  const out: Extraction = { ...ex };
  delete out.discountPct;
  return out;
}

/** The extraction with every percentage he later turned into a rupee rate taken off its unpriced list (and R51's discount checked). */
export function settleUnpriced(transcript: string, exIn: Extraction): Extraction {
  const turnsAll = parseTurns(transcript);
  const ex = settleDiscount(turnsAll, exIn);
  if (ex.unpriced === undefined || ex.unpriced.length === 0) return ex;
  const turns = turnsAll;
  const cash = new Set(ex.lines.filter((l) => l.inStock !== "no").map((l) => l.rate));
  const credit = new Set(ex.lines.flatMap((l) => (l.creditRate === undefined ? [] : [l.creditRate])));
  const kept = ex.unpriced.filter((kind) => {
    const at = turns.findIndex((t) => t.speaker === "dealer" && PERCENT.test(t.text) && KIND_WORDS[kind].test(t.text));
    if (at < 0) return true;
    const rates = kind === "credit_surcharge" ? credit : cash;
    return !turns.slice(at + 1).some((t) => t.speaker === "dealer" && candidateAmounts(t.text).some((a) => rates.has(a)));
  });
  if (kept.length === ex.unpriced.length) return ex;
  const out: Extraction = { ...ex };
  if (kept.length > 0) out.unpriced = kept;
  else delete out.unpriced;
  return out;
}

// ── Facts for lib/pricing.ts ───────────────────────────────────────────────────────────

/** A haggle line keeps whatever the dealer didn't restate (GST mode, brand, tier, stock) from his earlier line. */
function inheritLine(earlier: QuoteLine, said: QuoteLine): QuoteLine {
  const line: QuoteLine = {
    ...said,
    gstMode: said.gstMode === "unknown" ? earlier.gstMode : said.gstMode,
    inStock: said.inStock === "unknown" ? earlier.inStock : said.inStock,
  };
  const brand = said.brandOffered ?? earlier.brandOffered;
  if (brand !== undefined) line.brandOffered = brand;
  const tier = said.tierOffered ?? earlier.tierOffered;
  if (tier !== undefined) line.tierOffered = tier;
  // A credit rate belongs to the cash rate it was said with.
  const credit = said.creditRate ?? (said.rate === earlier.rate ? earlier.creditRate : undefined);
  if (credit !== undefined) line.creditRate = credit;
  else delete line.creditRate;
  return line;
}

/** Item ids whose rate the dealer said in these terms (a "not in stock" line carries no rate). */
export function ratesSaid(terms: ExtractedTerms): string[] {
  return terms.lines.filter((l) => l.inStock !== "no").map((l) => l.orderItemId);
}

export interface FactsInput {
  terms: ExtractedTerms;
  round: Round;
  /** Haggle and match-final quotes start from the same dealer's earlier quote (§6.6 2a). */
  earlier?: QuoteFacts;
  confidence: number;
  readBackConfirmed: boolean;
  ratesInTranscript: boolean;
  /** The same dealer's earlier landed total (paise), for the stated-drop sanity check (R17). */
  previousTotal?: number;
}

/** QuoteFacts from what was said in one call, inheriting everything unchanged from the earlier quote. */
export function toFacts(i: FactsInput): QuoteFacts {
  const { terms, earlier } = i;
  const said = (b: BillType | WeightBasis | undefined) => (b === undefined || b === "unknown" ? undefined : b);
  let lines = terms.lines;
  if (earlier !== undefined) {
    lines = earlier.lines.map((l) => {
      const now = terms.lines.find((t) => t.orderItemId === l.orderItemId);
      return now === undefined ? l : inheritLine(l, now);
    });
    for (const t of terms.lines) if (!lines.some((l) => l.orderItemId === t.orderItemId)) lines.push(t);
  }
  const lumpSaid = terms.lumpSumTotal !== undefined;
  const facts: QuoteFacts = {
    round: i.round,
    lines,
    ratesSaidThisCall: ratesSaid(terms),
    lumpSumSaidThisCall: lumpSaid,
    billType: (said(terms.billType) as BillType | undefined) ?? earlier?.billType ?? "unknown",
    weightBasis: (said(terms.weightBasis) as WeightBasis | undefined) ?? earlier?.weightBasis ?? "unknown",
    confidence: i.confidence,
    readBackConfirmed: i.readBackConfirmed,
    ratesInTranscript: i.ratesInTranscript,
  };
  if (terms.unpriced !== undefined && terms.unpriced.length > 0) facts.unpriced = [...terms.unpriced];
  // R51: a discount said in this call; one from an earlier call stays only while he gave no new rates (new rates
  // replace the ones it was taken off).
  const discountPct = terms.discountPct ?? (terms.lines.length === 0 ? earlier?.discountPct : undefined);
  if (discountPct !== undefined) facts.discountPct = discountPct;
  const lumpFrom = lumpSaid ? terms : earlier;
  if (lumpFrom?.lumpSumTotal !== undefined) {
    facts.lumpSumTotal = lumpFrom.lumpSumTotal;
    if (lumpFrom.lumpSumIncludes !== undefined) facts.lumpSumIncludes = [...lumpFrom.lumpSumIncludes];
    if (lumpFrom.lumpSumScope !== undefined) facts.lumpSumScope = lumpFrom.lumpSumScope;
  }
  const pick = <K extends "deliveryCharge" | "unloadingCharge" | "deliveryBy" | "creditDays">(k: K) => {
    const val = terms[k] ?? earlier?.[k];
    if (val !== undefined) facts[k] = val as QuoteFacts[K];
  };
  pick("deliveryCharge");
  pick("unloadingCharge");
  pick("deliveryBy");
  pick("creditDays");
  if (i.previousTotal !== undefined) facts.previousTotal = i.previousTotal;
  return facts;
}

// ── Transcript checks (C4, S5) ─────────────────────────────────────────────────────────

/** Figures (rupees) the dealer must have said himself for these terms: every rate, credit rate and all-in figure. */
export function amountsToCheck(terms: ExtractedTerms): number[] {
  const out: number[] = [];
  for (const l of terms.lines) {
    if (l.inStock === "no") continue;
    out.push(l.rate);
    if (l.creditRate !== undefined) out.push(l.creditRate);
  }
  if (terms.lumpSumTotal !== undefined) out.push(terms.lumpSumTotal);
  return out;
}

const NEGATION = /(?<![\p{L}\p{M}])(?:नहीं|नही|ना|मत|गलत|ग़लत|nahi|nahin|nai|galat|no|not)(?![\p{L}\p{M}])/iu;
const AFFIRM_HI = /^(?:जी[\s,।!.]*)?(?:हाँ|हां|हा|हाँजी|सही|ठीक|बिल्कुल|बिलकुल|पक्का)(?![\p{L}\p{M}])/u;
const AFFIRM_ROMAN = /^(?:ji[\s,.!]*)?(?:haan|han|haa|ha|sahi|theek|thik|bilkul|pakka|yes)(?![a-z])/i;
const BARE_JI = /^(?:जी|ji)[\s,।!.]*$/iu;

/** A dealer's "हाँ" (or "जी", "सही है", "ठीक है"), with no "नहीं" anywhere in the turn. */
export function isAffirmation(textIn: string): boolean {
  const t = textIn.trim();
  if (NEGATION.test(t)) return false;
  return AFFIRM_HI.test(t) || AFFIRM_ROMAN.test(t) || BARE_JI.test(t);
}

/** The agent's final read-back ends with a "सही है?" (CALL_SCRIPT Quote step 7); a per-rate check ends "…, सही?". */
export function isReadBackQuestion(textIn: string): boolean {
  return /(?:सही|ठीक)\s*है\s*[?？]\s*$/u.test(textIn.trim()) || /(?:sahi|theek|thik)\s+hai\s*\?\s*$/i.test(textIn.trim());
}

/** The LAST read-back in these turns is answered, in the very next turn, by the dealer's "हाँ" (C4). */
export function readBackConfirmedIn(turns: readonly Turn[]): boolean {
  for (let i = turns.length - 1; i >= 0; i--) {
    if (turns[i].speaker !== "agent" || !isReadBackQuestion(turns[i].text)) continue;
    const next = turns[i + 1];
    return next !== undefined && next.speaker === "dealer" && isAffirmation(next.text);
  }
  return false;
}

/** Index of the first agent turn that says the cited total (in words or digits), or -1. */
export function citationIndex(turns: readonly Turn[], citedRupees: number | undefined): number {
  if (citedRupees === undefined) return -1;
  return turns.findIndex((t) => t.speaker === "agent" && candidateAmounts(t.text).some((c) => Math.abs(c - citedRupees) < 0.005));
}

/** A turn that only echoes a number back ("दो लाख? नहीं जी…"): a question or a refusal. */
const echoOnly = (t: string) => /[?？]/.test(t) || NEGATION.test(t);

/**
 * Every figure appears in a dealer turn, as digits or Hindi words (lib/numbers.ts). A figure equal to the
 * cited total counts only from a dealer turn that isn't a question or a refusal: a number that only
 * echoes the agent's citation was never offered (Phase 3 review, R17).
 */
export function figuresSaid(figures: readonly number[], dealerTurns: readonly string[], citedRupees?: number): boolean {
  return figures.every((a) => {
    const turns = citedRupees !== undefined && Math.abs(a - citedRupees) < 0.005 ? dealerTurns.filter((t) => !echoOnly(t)) : dealerTurns;
    return turns.some((t) => candidateAmounts(t).some((c) => Math.abs(c - a) < 0.005));
  });
}

export interface CallChecks {
  /** S5: "AI" and "रिकॉर्ड" in the agent turns before the dealer's first rate. */
  disclosure: boolean;
  /** The final terms: every figure said by the dealer, and his "हाँ" after the last read-back. */
  final: { ratesInTranscript: boolean; readBackConfirmed: boolean };
  /** Match calls: the first-stage terms, checked against the turns BEFORE the first citation only. */
  first?: { ratesInTranscript: boolean; readBackConfirmed: boolean };
}

/**
 * Runs the code checks of §6.5 step 3 on one call's transcript. Pass the cited total (rupees) for haggle
 * and match calls, so the match call's first-stage figures are looked for before the citation only.
 */
export function checkCall(transcript: string, extraction: Extraction, citedRupees?: number): CallChecks {
  const turns = parseTurns(transcript);
  const dealerTexts = (ts: readonly Turn[]) => ts.filter((t) => t.speaker === "dealer").map((t) => t.text);
  const checks: CallChecks = {
    disclosure: disclosureMade(transcript),
    final: {
      ratesInTranscript: figuresSaid(amountsToCheck(extraction), dealerTexts(turns), citedRupees),
      readBackConfirmed: readBackConfirmedIn(turns),
    },
  };
  if (extraction.first !== undefined) {
    const cut = citationIndex(turns, citedRupees);
    const before = cut < 0 ? turns : turns.slice(0, cut);
    checks.first = {
      ratesInTranscript: figuresSaid(amountsToCheck(extraction.first), dealerTexts(before)),
      readBackConfirmed: readBackConfirmedIn(before),
    };
  }
  return checks;
}
