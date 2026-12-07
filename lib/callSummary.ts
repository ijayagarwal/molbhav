// Call notes: a short summary of every call, for the contractor who ordered (R34). Pure, no Convex or React.
//
// Live calls: an LLM reads the transcript (lib/llm/summaryPrompt.ts) and parseSummary() below believes only a
// strictly shaped answer, then strips anything that looks like a price (hard rule 4: prices are shown only as
// code computed them, never from an LLM's words) and caps lengths. Demo (sim) calls: simSummary() writes the
// note from the persona's outcome, in code, at zero cost.
//
// What a call's outcome is (quoted, declined, …) stays code's and extraction's job; the note only describes
// what was said, the dealer's mood, and anything useful besides the price.

export const MOODS = ["friendly", "neutral", "busy", "irritated", "rude", "abusive"] as const;
export type Mood = (typeof MOODS)[number];

/** Why a connected call ended without a quote ("none" when it gave one, or the reason is unclear). */
export const NO_QUOTE_REASONS = ["none", "no_stock", "declined", "busy", "callback", "opted_out", "rude", "wrong_number", "not_a_dealer", "cut_off", "other"] as const;
export type NoQuoteReason = (typeof NO_QUOTE_REASONS)[number];

export interface SummaryPoint {
  hi: string;
  en: string;
}

export interface CallSummary {
  hi: string;
  en: string;
  points: SummaryPoint[];
  mood: Mood;
  reason: NoQuoteReason;
  source: "llm" | "sim" | "code";
}

/**
 * R48: the note of an answered call where the dealer never said a word, written in code. An LLM asked to summarise
 * such a transcript (only our welcome and "जी, आप लाइन पे हैं?") made something up ("asked the caller to stay on the
 * line", 4 Dec 2026).
 */
export const SILENT_CALL_NOTE: CallSummary = {
  hi: "कॉल लगी, पर उधर से कोई नहीं बोला।",
  en: "The call connected, but nobody spoke on the other end.",
  points: [],
  mood: "neutral",
  reason: "other",
  source: "code",
};

/** True when the transcript has at least one line the dealer said (our welcome alone doesn't count). */
export function dealerSaidSomething(transcript: string | undefined): boolean {
  return (transcript ?? "").split("\n").some((l) => /^user:\s*\S/.test(l.trim()));
}

export const SUMMARY_LIMITS = { text: 420, point: 140, points: 4 } as const;

/** A rupee amount in any of the ways a model may write one: ₹, Rs, "रुपये", "rupees", "/kg"-style rates, lakh/hazaar money. */
const PRICE = /₹|\brs\.?\s*\d|\binr\b|\d[\d,.]*\s*(?:\/-|rupees?|rupay|रु\.?|रुपय|रुपए|रुपये|रूपय|रूपए|रूपये|lakh|lac|लाख|hazaar|हज़ार|हजार|paise|पैसे)|(?:per|प्रति)\s*(?:kg|किलो|ton|टन|bag|बोरी)\s*\d|\d[\d,.]*\s*(?:\/\s*(?:kg|ton|bag)|प्रति\s*(?:किलो|टन|बोरी))/iu;

/** True when the text names a price in any form (hard rule 4: the note never carries one). */
export function mentionsPrice(text: string): boolean {
  return PRICE.test(text);
}

/** Sentences, kept whole (Hindi "।" and Latin ". ! ?"). */
function sentences(text: string): string[] {
  return text
    .split(/(?<=[.!?।])\s+/u)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

/** Drops every sentence that names a price, squashes whitespace and caps the length at a sentence boundary. */
export function cleanSummaryText(text: string, max: number = SUMMARY_LIMITS.text): string {
  const kept = sentences(text.replace(/\s+/g, " ").trim()).filter((s) => !mentionsPrice(s));
  let out = "";
  for (const s of kept) {
    const next = out.length === 0 ? s : `${out} ${s}`;
    if (next.length > max) break;
    out = next;
  }
  if (out.length === 0 && kept.length > 0) out = `${kept[0]!.slice(0, max - 1).trimEnd()}…`;
  return out;
}

const isStr = (x: unknown): x is string => typeof x === "string";
const oneOf = <T extends string>(values: readonly T[], x: unknown, fallback: T): T => (isStr(x) && (values as readonly string[]).includes(x) ? (x as T) : fallback);

/**
 * Believes a model's JSON answer only when it has the right shape. Returns null when the text is not JSON, a
 * required field is missing, or nothing is left of a summary after the price check, so the caller can retry
 * or fall back to the status line alone.
 */
export function parseSummary(raw: string): Omit<CallSummary, "source"> | null {
  let j: unknown;
  try {
    j = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof j !== "object" || j === null) return null;
  const o = j as Record<string, unknown>;
  if (!isStr(o.hi) || !isStr(o.en)) return null;
  const hi = cleanSummaryText(o.hi);
  const en = cleanSummaryText(o.en);
  if (hi.length === 0 || en.length === 0) return null;
  const points: SummaryPoint[] = [];
  if (Array.isArray(o.points)) {
    for (const p of o.points) {
      if (points.length >= SUMMARY_LIMITS.points) break;
      if (typeof p !== "object" || p === null) continue;
      const q = p as Record<string, unknown>;
      if (!isStr(q.hi) || !isStr(q.en)) continue;
      const ph = cleanSummaryText(q.hi, SUMMARY_LIMITS.point);
      const pe = cleanSummaryText(q.en, SUMMARY_LIMITS.point);
      if (ph.length > 0 && pe.length > 0) points.push({ hi: ph, en: pe });
    }
  }
  return { hi, en, points, mood: oneOf(MOODS, o.mood, "neutral"), reason: oneOf(NO_QUOTE_REASONS, o.reason, "other") };
}

/** Moods worth a warning chip; the dealer gets a mark in the founders' panel for these (R34). */
export const isRudeMood = (m: Mood) => m === "rude" || m === "abusive";

// ── Demo (sim) notes, written in code ──────────────────────────────────────────────────────────

type SimRound = "quote" | "haggle" | "match" | "confirm";

/** What a sim persona did on one call (a narrow view of convex/sim/personas.ts PersonaOutcome). */
export type SimOutcome =
  | { kind: "quoted"; facts: SimFacts; saidFinal: boolean }
  | { kind: "matched"; first: SimFacts; final: SimFacts; saidFinal: boolean }
  | { kind: "no_answer" }
  | { kind: "declined"; reason: string }
  | { kind: "callback"; whenText: string }
  | { kind: "confirmed" }
  | { kind: "terms_changed"; whatChanged: string };

export interface SimFacts {
  deliveryBy?: string;
  creditDays?: number;
  billType: string;
  weightBasis: string;
  /** Rupees; undefined = not said. */
  deliveryCharge?: number;
  unloadingCharge?: number;
  readBackConfirmed?: boolean;
  lines?: { gstMode: string; inStock: string }[];
}

/** What a quote left out, in plain words (never a price), so the note agrees with the board's "needs checking". */
function missingParts(f: SimFacts, hasSteel: boolean): { hi: string[]; en: string[] } {
  const hi: string[] = [];
  const en: string[] = [];
  const add = (h: string, e: string) => {
    hi.push(h);
    en.push(e);
  };
  if ((f.lines ?? []).some((l) => l.inStock === "partial" || l.inStock === "no")) add("पूरा स्टॉक", "full stock");
  if ((f.lines ?? []).some((l) => l.gstMode === "unknown")) add("GST", "GST");
  if (f.deliveryCharge === undefined) add("भाड़ा", "delivery charge");
  if (f.unloadingCharge === undefined) add("उतराई", "unloading");
  if (f.billType !== "pakka") add("पक्का बिल", "GST bill");
  if (hasSteel && f.weightBasis === "unknown") add("तौल", "weighing");
  return { hi, en };
}

const DELIVERY: Record<string, SummaryPoint> = {
  today: { hi: "आज ही डिलीवरी हो सकती है", en: "Can deliver today" },
  tomorrow_morning: { hi: "कल सुबह डिलीवरी हो सकती है", en: "Can deliver tomorrow morning" },
  tomorrow: { hi: "कल डिलीवरी हो सकती है", en: "Can deliver tomorrow" },
  day_after: { hi: "परसों डिलीवरी हो सकती है", en: "Can deliver the day after tomorrow" },
  this_week: { hi: "इसी हफ़्ते डिलीवरी हो सकती है", en: "Can deliver this week" },
  flexible: { hi: "डिलीवरी का दिन आपकी सुविधा से", en: "Delivery day is flexible" },
};

function factPoints(f: SimFacts): SummaryPoint[] {
  const out: SummaryPoint[] = [];
  if (f.deliveryBy !== undefined && DELIVERY[f.deliveryBy]) out.push(DELIVERY[f.deliveryBy]!);
  if (f.creditDays !== undefined && f.creditDays > 0) out.push({ hi: `${f.creditDays} दिन का उधार मिल सकता है`, en: `Offers ${f.creditDays} days of credit` });
  else out.push({ hi: "नक़द भुगतान पर", en: "Cash payment" });
  if (f.billType === "pakka") out.push({ hi: "पक्का GST बिल देंगे", en: "Will give a GST (pakka) bill" });
  if (f.weightBasis === "kanta") out.push({ hi: "सरिया कांटे पर तौलकर देंगे", en: "Steel weighed on a scale (kanta)" });
  return out.slice(0, SUMMARY_LIMITS.points);
}

/**
 * A demo call's note, from what its persona did. Null for an unanswered call (its status line says enough).
 * Never names a price: the parchi shows the totals code computed.
 */
export function simSummary(out: SimOutcome, round: SimRound, opts: { followUp?: boolean; hasSteel?: boolean } = {}): CallSummary | null {
  const note = (hi: string, en: string, points: SummaryPoint[], mood: Mood, reason: NoQuoteReason): CallSummary => ({ hi, en, points, mood, reason, source: "sim" });
  switch (out.kind) {
    case "no_answer":
      return null;
    case "declined":
      return out.reason === "no_stock"
        ? note("Dealer ने फ़ोन उठाया और बताया कि ये सामान अभी स्टॉक में नहीं है। आराम से बात हुई।", "The dealer picked up and said this material is not in stock right now. A polite call.", [], "neutral", "no_stock")
        : note("Dealer ने इस ऑर्डर के लिए रेट देने से मना कर दिया।", "The dealer declined to quote for this order.", [], "neutral", "declined");
    case "callback":
      return note(
        `Dealer उस वक़्त व्यस्त थे और ${out.whenText} कॉल करने को कहा।`,
        "The dealer was busy and asked us to call back later.",
        [{ hi: `दोबारा कॉल: ${out.whenText}`, en: "Asked for a call back later" }],
        "busy",
        "callback",
      );
    case "confirmed":
      return note("Dealer ने ऑर्डर की सारी शर्तें दोहराकर पक्की कीं।", "The dealer went over every term of the order and confirmed it.", [], "friendly", "none");
    case "terms_changed":
      return note("कॉन्फ़र्म कॉल पर dealer ने पहले बताई शर्तें बदल दीं, इसलिए ऑर्डर पक्का नहीं हुआ।", "On the confirm call the dealer changed the terms given earlier, so the order was not confirmed.", [], "neutral", "other");
    case "matched":
      return note(
        out.saidFinal
          ? "आपके अपने dealer को आख़िरी मौका दिया गया; उन्होंने अपना सबसे अच्छा रेट बताया और उसे पक्का किया।"
          : "आपके अपने dealer को आख़िरी मौका दिया गया; उन्होंने अपना रेट बताया।",
        out.saidFinal ? "Your own dealer got a last chance and gave their best rate, and confirmed it." : "Your own dealer got a last chance and gave their rate.",
        factPoints(out.final),
        "friendly",
        "none",
      );
    case "quoted": {
      if (opts.followUp === true) {
        return note(
          "हमने सिर्फ़ वो बातें दोबारा पूछीं जो पहली कॉल में छूट गई थीं; dealer ने बता दीं।",
          "We asked again only what the first call left out, and the dealer answered.",
          factPoints(out.facts),
          "friendly",
          "none",
        );
      }
      if (round === "haggle") {
        return note(
          out.saidFinal ? "हमने एक असली, कम रेट का हवाला देकर मोलभाव किया; dealer ने अपना आख़िरी रेट बताया।" : "हमने एक असली, कम रेट का हवाला देकर मोलभाव किया; dealer ने अपना रेट दोबारा बताया।",
          out.saidFinal ? "We bargained by citing a real lower quote; the dealer gave their final rate." : "We bargained by citing a real lower quote; the dealer repeated their rate.",
          [],
          "neutral",
          "none",
        );
      }
      // Say what was missing, so the note agrees with the board's "needs checking" (audit, 2 Dec 2026).
      const miss = missingParts(out.facts, opts.hasSteel ?? true);
      const confirmed = out.facts.readBackConfirmed !== false;
      if (miss.hi.length === 0 && confirmed) {
        return note(
          "Dealer ने फ़ोन उठाया, स्टॉक होने की बात कही और पूरा रेट बताया: GST, भाड़ा और उतराई समेत। रेट दोहराकर पक्का किया गया।",
          "The dealer picked up, said the material is in stock and gave the full rate with GST, delivery and unloading. The rate was read back and confirmed.",
          factPoints(out.facts),
          "friendly",
          "none",
        );
      }
      const hi = [
        "Dealer ने फ़ोन उठाया और रेट बताया",
        miss.hi.length > 0 ? `, पर ये नहीं बताया: ${miss.hi.join(", ")}।` : "।",
        confirmed ? "" : " रेट दोहराने पर साफ़ हाँ नहीं मिली।",
        " इसलिए ये रेट अभी तुलना में नहीं गिना गया।",
      ].join("");
      const en = [
        "The dealer picked up and gave a rate",
        miss.en.length > 0 ? `, but didn't say: ${miss.en.join(", ")}.` : ".",
        confirmed ? "" : " There was no clear yes when the rate was read back.",
        " So this rate isn't counted in the comparison yet.",
      ].join("");
      return note(hi, en, factPoints(out.facts), "neutral", "none");
    }
  }
}

// ── How a call ended, as the contractor reads it (code, never the LLM) ─────────────────────────

export type NoteTone = "good" | "warn" | "bad" | "muted";

export type NoteStatusKey =
  | "quoted" | "declined" | "callback" | "opted_out" | "no_quote" | "confirmed" | "terms_changed" | "disclosure_failed" | "talked"
  | "no_answer" | "busy" | "dropped" | "not_connected" | "stopped" | "silent";

interface NoteCall {
  status: string;
  outcome?: string;
  transcript?: string;
  durationSec?: number;
}

const OUTCOME_STATUS: Record<string, { key: NoteStatusKey; tone: NoteTone }> = {
  quoted: { key: "quoted", tone: "good" },
  callback_requested: { key: "callback", tone: "warn" },
  declined: { key: "declined", tone: "muted" },
  opted_out: { key: "opted_out", tone: "muted" },
  no_quote: { key: "no_quote", tone: "warn" },
  confirmed: { key: "confirmed", tone: "good" },
  terms_changed: { key: "terms_changed", tone: "warn" },
  disclosure_failed: { key: "disclosure_failed", tone: "warn" },
};

/** How a finished call ended, for its status line; null for a call still running, or stopped before it rang. */
export function noteStatus(c: NoteCall): { key: NoteStatusKey; tone: NoteTone } | null {
  const talked = (c.transcript ?? "").trim().length > 0 || (c.durationSec ?? 0) > 0;
  switch (c.status) {
    case "completed":
      // R48: picked up, but he never said a word (a live call; sim transcripts always have his lines).
      if ((c.transcript ?? "").trim() !== "" && !dealerSaidSomething(c.transcript)) return { key: "silent", tone: "muted" };
      return (c.outcome !== undefined ? OUTCOME_STATUS[c.outcome] : undefined) ?? { key: "talked", tone: "muted" };
    case "no_answer":
      return { key: "no_answer", tone: "muted" };
    case "busy":
      return { key: "busy", tone: "muted" };
    case "failed":
      return talked ? { key: "dropped", tone: "warn" } : { key: "not_connected", tone: "muted" };
    case "cancelled":
      return talked ? { key: "stopped", tone: "muted" } : null;
    default:
      return null;
  }
}

/** The mood chip, when the mood is worth one (neutral gets none). */
export function noteMood(m: Mood): { key: Exclude<Mood, "neutral">; tone: NoteTone } | null {
  switch (m) {
    case "friendly":
      return { key: "friendly", tone: "good" };
    case "busy":
      return { key: "busy", tone: "muted" };
    case "irritated":
      return { key: "irritated", tone: "warn" };
    case "rude":
    case "abusive":
      return { key: m, tone: "bad" };
    default:
      return null;
  }
}
