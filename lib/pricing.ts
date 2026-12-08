// All money math for Molbhav (CLAUDE.md hard rules 4–5, ARCHITECTURE §9, DECISIONS P2–P4, B7, C4, R1, R5, R6).
// Pure TypeScript, integer paise. The LLM only extracts what was said; this file decides every total,
// every flag, and what is comparable (may win) and citable (may be cited in a haggle or match call). There are no
// price bands (R52): whether a rate is believable is judged against the other dealers' rates in the same order.
import { BRAND_TIERS, DELIVER_BY, GST_BPS, PRICING, type BrandTiers, type City } from "./config";
import type {
  BillType,
  DeliverBy,
  Flag,
  Landed,
  LumpSumPart,
  Material,
  OrderItem,
  QuoteLine,
  Round,
  Tier,
  Unit,
  WeightBasis,
  UnpricedKind,
} from "./domain";

// ── Inputs ─────────────────────────────────────────────────────────────────────────────

/** What one call produced, after extraction, inheritance (haggle/match-final, §6.6 2a) and the code checks. */
export interface QuoteFacts {
  round: Round;
  /** One line per item; for haggle and match-final quotes, the earlier quote's lines with this call's changes applied. */
  lines: QuoteLine[];
  /** Order item ids whose rate the dealer said in THIS call (for the stated all-in rule, R1). */
  ratesSaidThisCall: string[];
  /** An all-in figure the dealer said, in rupees, and what it includes. */
  lumpSumTotal?: number;
  lumpSumIncludes?: LumpSumPart[];
  /** True when `lumpSumTotal` was said in this call (not inherited). */
  lumpSumSaidThisCall: boolean;
  /** What the all-in figure is for: the whole order, or only part of it ("सरिया का सब मिलाके"). Only "order" can be a landed total (R17). */
  lumpSumScope?: "order" | "partial";
  /** Haggle and match-final quotes: the same dealer's earlier landed total (paise), to sanity-check a stated drop (R17). */
  previousTotal?: number;
  /** Rupees; undefined means not said (unknown, never free, B7). */
  deliveryCharge?: number;
  unloadingCharge?: number;
  deliveryBy?: DeliverBy;
  creditDays?: number;
  billType: BillType;
  weightBasis: WeightBasis;
  /** R48: percentages he gave without a rupee figure (said in this call). */
  unpriced?: UnpricedKind[];
  /** R51: a discount he gave as a percentage of the bill ("टोटल बिल में से 10% लेस": 10). */
  discountPct?: number;
  confidence: number;
  /** A dealer "हाँ" right after the agent's read-back, found in code (C4). */
  readBackConfirmed: boolean;
  /** Every rate and stated figure appears in a dealer turn (lib/numbers.ts amountSaid, C4). */
  ratesInTranscript: boolean;
}

export interface PricingContext {
  items: OrderItem[];
  city: City;
  /** The contractor asked for credit, so a quoted credit rate is the one that counts (§9). */
  wantsCredit: boolean;
  brandTiers?: BrandTiers;
}

export interface PricedQuote {
  landed: Landed;
  flags: Flag[];
  comparable: boolean;
  /**
   * Citable on its own: comparable, read back, confident and with no flag at all. A quote is cited only when the
   * market check over the order's quotes (marketVerdicts, R52) also says "ok"; convex/engine.ts applyMarket stores that.
   */
  citable: boolean;
  totalSource: "computed" | "stated";
}

// ── Money helpers ──────────────────────────────────────────────────────────────────────

export const toPaise = (rupees: number): number => Math.round(rupees * 100);
/** Half-up rounding of a non-negative paise amount to whole paise. */
const roundPaise = (paise: number): number => Math.floor(paise + 0.5);
/** The landed total is rounded to the rupee once, half up (R5). */
export const roundToRupee = (paise: number): number => Math.floor((paise + 50) / 100) * 100;

const KG_PER: Record<Exclude<Unit, "bag">, number> = { kg: 1, quintal: 100, ton: 1000 };
/** Cement is sold in 50 kg bags (§9, lib/parse.ts). */
const KG_PER_BAG = 50;

/** How a delivery or unloading charge was said: one amount, or per quintal, ton or bag (R48). */
export type ChargeBasis = "total" | "per_quintal" | "per_ton" | "per_bag";

/**
 * A charge said per quintal, ton or bag ("उतराई तीन सौ रुपये क्विंटल", "हमाली पाँच रुपये कट्टा"), as the rupees it
 * comes to for this order (R48: a live call stored "350 per quintal" as a flat 350). Per quintal or ton counts the
 * whole order's weight (steel as ordered, cement at 50 kg a bag); per bag counts the cement bags. Undefined when it
 * can't be worked out honestly: an item without a quantity, or "per bag" on an order with no bags.
 */
export function chargeForOrder(amountRupees: number, basis: ChargeBasis, items: readonly OrderItem[]): number | undefined {
  if (basis === "total") return amountRupees;
  if (items.some((i) => i.quantity === undefined || i.unit === undefined)) return undefined;
  let units: number;
  if (basis === "per_bag") {
    units = items.filter((i) => i.unit === "bag").reduce((n, i) => n + (i.quantity ?? 0), 0);
  } else {
    const kg = items.reduce((n, i) => n + (i.unit === "bag" ? (i.quantity ?? 0) * KG_PER_BAG : (i.quantity ?? 0) * KG_PER[i.unit as Exclude<Unit, "bag">]), 0);
    units = kg / (basis === "per_quintal" ? 100 : 1000);
  }
  if (!(units > 0)) return undefined;
  return roundPaise(toPaise(amountRupees) * units) / 100;
}

/** Exclusion flags: any of these and the quote can't win (§9 comparable, R1, R6). */
const NOT_COMPARABLE: ReadonlySet<Flag> = new Set<Flag>([
  "missing_item",
  "partial_stock",
  "stock_unknown",
  "tier_mismatch",
  "no_bill",
  "brand_unknown",
  "weight_unknown",
  "delivery_unknown",
  "unloading_unknown",
  "gst_unclear",
  "outlier",
  "unit_mismatch",
  "rate_not_in_transcript",
  "lump_sum_mismatch",
  "out_of_band", // retired (R52); a quote stored with it before then still can't win
  "below_market", // R52: more than 20% below the other dealers' rates; wins only after a check
  "implausible_rate", // R57: a rate no market has (a misheard number); wins only after a check
  "unpriced_surcharge", // R48: the real price is higher than any total we can compute
]);

/**
 * R50: what keeps an offer that can't win from being chosen by the contractor even after a check: part of the
 * order has no rate, or the dealer can't supply all of it. Anything else (an unusual rate, GST or a charge left
 * unclear, a brand not named…) the contractor may still choose knowingly: the confirm call says the full total
 * and needs his clear हाँ, and any difference sets the offer aside (C5).
 */
const NOT_PLACEABLE: ReadonlySet<Flag> = new Set<Flag>(["missing_item", "partial_stock"]);

/** R50: an offer that can't win may still be confirmed by the contractor, with the confirm call as the check. */
export function placeableWithCheck(flags: readonly Flag[]): boolean {
  return !flags.some((f) => NOT_PLACEABLE.has(f));
}

const ALL_IN: readonly LumpSumPart[] = ["gst", "delivery", "unloading"];

/** R51: the largest percentage discount applied in code; anything above is more likely a mishearing (left unpriced). */
export const MAX_DISCOUNT_PCT = 25;

// ── Tiers ──────────────────────────────────────────────────────────────────────────────

const brandWords = (b: string) => b.trim().toLowerCase().split(/\s+/);

/** Same brand: equal, or the same first word ("Tata" and "Tata Tiscon", "JSW" and "JSW Neosteel"). */
export function sameBrand(a: string, b: string): boolean {
  const [wa, wb] = [brandWords(a), brandWords(b)];
  return wa.join(" ") === wb.join(" ") || wa[0] === wb[0];
}

function listedTier(brand: string, material: Material, tiers: BrandTiers): Tier | undefined {
  if (material === "tmt_steel") {
    if (tiers.steelBranded.some((b) => sameBrand(b, brand))) return "branded";
    if (tiers.steelLocalIsi.some((b) => sameBrand(b, brand))) return "local_isi";
    return undefined;
  }
  return tiers.cementBranded.some((b) => sameBrand(b, brand)) ? "branded" : undefined;
}

/**
 * The tier a quoted line is in. A brand on the city's lists decides it, whatever the LLM tagged (C4: code
 * decides, R17); an unlisted brand uses what the dealer said, else local ISI for steel and "any" for cement.
 */
export function offeredTier(line: QuoteLine, material: Material, tiers: BrandTiers): Tier | undefined {
  const brand = line.brandOffered;
  if (brand === undefined) return line.tierOffered;
  return listedTier(brand, material, tiers) ?? line.tierOffered ?? (material === "tmt_steel" ? "local_isi" : "any");
}

function tierMatches(item: OrderItem, line: QuoteLine, tiers: BrandTiers): boolean {
  if (item.brand !== undefined) return line.brandOffered !== undefined && sameBrand(item.brand, line.brandOffered);
  // The LLM's tag disagreeing with the city list is itself a mismatch (a local brand tagged "branded").
  const brand = line.brandOffered;
  const listed = brand === undefined ? undefined : listedTier(brand, item.material, tiers);
  if (listed !== undefined && line.tierOffered !== undefined && line.tierOffered !== listed && !(item.material === "cement" && line.tierOffered === "any")) {
    return false;
  }
  const offered = offeredTier(line, item.material, tiers);
  if (item.material === "cement") {
    const wanted = item.tier ?? "any";
    if (wanted === "any") return true;
    return wanted === "branded" ? offered === "branded" : false;
  }
  // Steel must be ordered in one tier; anything else fails closed (R10, R17).
  if (item.tier !== "branded" && item.tier !== "local_isi") return false;
  if (offered === undefined) return true; // unknown brand is flagged brand_unknown instead
  return item.tier === offered;
}

// ── One quote ──────────────────────────────────────────────────────────────────────────

interface LineMath {
  subtotal: number;
  gst: number;
  /** Paise per kg (steel) or per bag (cement) before GST, for the market check (R52). */
  perUnitPaise: number | null;
  unitMismatch: boolean;
}

function lineMath(item: OrderItem, line: QuoteLine, useCreditRate: boolean): LineMath {
  const rate = useCreditRate && line.creditRate !== undefined ? line.creditRate : line.rate;
  const ratePaise = toPaise(rate);
  const qty = item.quantity ?? 0;
  const orderUnit = item.unit;
  let subtotal = 0;
  let perUnitPaise: number | null = null;
  let unitMismatch = false;
  if (item.material === "tmt_steel") {
    if (line.rateUnit === "bag" || orderUnit === undefined || orderUnit === "bag") unitMismatch = true;
    else {
      const qtyKg = qty * KG_PER[orderUnit];
      subtotal = roundPaise((ratePaise * qtyKg) / KG_PER[line.rateUnit]);
      perUnitPaise = ratePaise / KG_PER[line.rateUnit];
    }
  } else {
    if (line.rateUnit !== "bag" || orderUnit !== "bag") unitMismatch = true;
    else {
      subtotal = roundPaise(ratePaise * qty);
      perUnitPaise = ratePaise;
    }
  }
  const gst = line.gstMode === "included" ? 0 : roundPaise((subtotal * GST_BPS[item.material]) / 10000);
  // Rates are compared before GST: take GST out of a GST-included rate (R17, R52).
  if (perUnitPaise !== null && line.gstMode === "included") perUnitPaise = perUnitPaise / (1 + GST_BPS[item.material] / 10000);
  return { subtotal, gst, perUnitPaise, unitMismatch };
}

/**
 * Per-item amounts for display (the parchi's lines), from the same math as priceQuote, so the lines can
 * never disagree with the total. Only for a computed total: when the dealer's own all-in figure is the
 * total (totalSource "stated", R1), the per-item lines no longer add up to it and are not shown.
 */
/** How much more the dearer of two landed totals costs, in paise (never negative). For "₹X dearer" lines. */
/**
 * A line's rate in its material's base unit, for display only: steel per kg (a ton or quintal rate divided out),
 * cement per bag. Rupees, rounded to the paisa. The comparison table shows one unit per column (audit, 2 Dec 2026).
 */
export function displayRatePerBase(line: Pick<QuoteLine, "rate" | "rateUnit">): { rate: number; unit: Unit } {
  if (line.rateUnit === "bag" || line.rateUnit === "kg") return { rate: line.rate, unit: line.rateUnit };
  return { rate: Math.round((line.rate / KG_PER[line.rateUnit]) * 100) / 100, unit: "kg" };
}

export function extraCostPaise(dearer: number, cheaper: number): number {
  return Math.max(0, dearer - cheaper);
}

export function lineBreakdown(items: OrderItem[], lines: QuoteLine[], wantsCredit: boolean) {
  return items.flatMap((item) => {
    const line = lines.find((l) => l.orderItemId === item.id);
    if (line === undefined || item.quantity === undefined || item.unit === undefined || line.inStock === "no") return [];
    const m = lineMath(item, line, wantsCredit);
    if (m.unitMismatch) return [];
    const rate = wantsCredit && line.creditRate !== undefined ? line.creditRate : line.rate;
    return [{ itemId: item.id, rate, rateUnit: line.rateUnit, gstMode: line.gstMode, subtotal: m.subtotal, gst: m.gst }];
  });
}

/**
 * Landed total, flags, comparable and citable for one quote (ARCHITECTURE §9). Outliers need all quotes: see priceQuotes.
 * `carried`: flags a re-price keeps from the quote's earlier pricing because its facts can't reproduce them
 * (R28: a follow-up re-prices a stored quote; an `outlier` or `lump_sum_mismatch` found then stays).
 */
export function priceQuote(facts: QuoteFacts, ctx: PricingContext, carried: readonly Flag[] = []): PricedQuote {
  const tiers = ctx.brandTiers ?? BRAND_TIERS[ctx.city];
  const flags = new Set<Flag>();

  let subtotal = 0;
  let gst = 0;
  let cashSubtotalAndGst = 0;
  for (const item of ctx.items) {
    const line = facts.lines.find((l) => l.orderItemId === item.id);
    if (item.quantity === undefined || item.unit === undefined || line === undefined || line.inStock === "no") {
      flags.add("missing_item");
      continue;
    }
    if (line.inStock === "partial") flags.add("partial_stock");
    if (line.inStock === "unknown") flags.add("stock_unknown");
    if (line.gstMode === "unknown") flags.add("gst_unclear");
    if (line.brandOffered === undefined) flags.add("brand_unknown");
    if (!tierMatches(item, line, tiers)) flags.add("tier_mismatch");
    const m = lineMath(item, line, ctx.wantsCredit);
    if (m.unitMismatch) flags.add("unit_mismatch");
    subtotal += m.subtotal;
    gst += m.gst;
    const cash = lineMath(item, line, false);
    cashSubtotalAndGst += cash.subtotal + cash.gst;
    if (m.perUnitPaise !== null && !plausibleRate(item.material, m.perUnitPaise)) flags.add("implausible_rate");
  }

  const delivery = facts.deliveryCharge === undefined ? 0 : toPaise(facts.deliveryCharge);
  const unloading = facts.unloadingCharge === undefined ? 0 : toPaise(facts.unloadingCharge);
  if (facts.deliveryCharge === undefined) flags.add("delivery_unknown");
  if (facts.unloadingCharge === undefined) flags.add("unloading_unknown");
  // R51: a percentage discount on the bill comes off the items (never the delivery or unloading he charges), and
  // GST is on what is left. Worked out here, in paise; the agent never does this sum.
  const pct = facts.discountPct;
  const usablePct = pct !== undefined && pct > 0 && pct <= MAX_DISCOUNT_PCT ? pct : undefined;
  const keep = (paise: number) => (usablePct === undefined ? paise : roundPaise((paise * (100 - usablePct)) / 100));
  const discount = usablePct === undefined ? 0 : subtotal - keep(subtotal);
  const gstAfter = keep(gst);
  const computed = subtotal - discount + gstAfter + delivery + unloading;

  // R1: the dealer's own all-in figure.
  const coversAll = facts.lumpSumIncludes !== undefined && ALL_IN.every((p) => facts.lumpSumIncludes?.includes(p));
  const wholeOrder = coversAll && facts.lumpSumScope === "order";
  const statedAllIn = facts.lumpSumTotal !== undefined && wholeOrder ? toPaise(facts.lumpSumTotal) : undefined;
  const everyRateSaid = ctx.items.every((i) => facts.ratesSaidThisCall.includes(i.id));
  // An all-in said in this call that we can't use (part of the order, or not covering GST, delivery and
  // unloading) means the quote's total is stale: needs checking (R17).
  if (facts.lumpSumSaidThisCall && facts.lumpSumTotal !== undefined && statedAllIn === undefined) flags.add("lump_sum_mismatch");

  let totalSource: PricedQuote["totalSource"] = "computed";
  let landed: Landed;
  if (everyRateSaid || statedAllIn === undefined || !facts.lumpSumSaidThisCall) {
    if (everyRateSaid && statedAllIn !== undefined && facts.lumpSumSaidThisCall && computed > 0) {
      // The all-in is asked before the credit rate (C2), so it may match the cash total or the credit one.
      const cashComputed = keep(cashSubtotalAndGst) + delivery + unloading;
      const gap = (total: number) => (Math.abs(statedAllIn - total) * 10000) / total;
      if (Math.min(gap(computed), gap(cashComputed)) > PRICING.lumpSumToleranceBps) flags.add("lump_sum_mismatch");
    }
    landed = { subtotal, ...(discount > 0 ? { discount } : {}), gst: gstAfter, delivery, unloading, total: roundToRupee(computed) };
    if (discount > 0) flags.add("percent_discount");
  } else {
    // An all-in figure said without a rate for every item: his figure is the landed total. It already
    // includes GST, delivery and unloading, so those can't be unclear; the per-item lines aren't current.
    totalSource = "stated";
    flags.delete("gst_unclear");
    flags.delete("delivery_unknown");
    flags.delete("unloading_unknown");
    const total = roundToRupee(statedAllIn);
    landed = { subtotal: total, gst: 0, delivery: 0, unloading: 0, total };
    // A stated drop of more than 5% from his own earlier total is more likely a mishearing than a haggle (R17).
    if (facts.previousTotal !== undefined && total < facts.previousTotal * (1 - PRICING.maxStatedDropBps / 10000)) flags.add("outlier");
  }

  if (ctx.items.some((i) => i.material === "tmt_steel") && facts.weightBasis === "unknown") flags.add("weight_unknown");
  if (facts.billType !== "pakka") flags.add("no_bill");
  if (facts.confidence < PRICING.minConfidence) flags.add("low_confidence");
  if (!facts.readBackConfirmed) flags.add("not_read_back");
  if (!facts.ratesInTranscript) flags.add("rate_not_in_transcript");
  // R48: a percentage he never turned into rupees. Credit interest counts only when the contractor wants credit.
  const unpriced = facts.unpriced ?? [];
  if (unpriced.includes("surcharge") || (unpriced.includes("credit_surcharge") && ctx.wantsCredit)) flags.add("unpriced_surcharge");
  // A discount priced in code (R51) is no longer unpriced; one we couldn't apply (too large, or on his own all-in figure) still is.
  const discountApplied = flags.has("percent_discount");
  if ((unpriced.includes("discount") || pct !== undefined) && !discountApplied) flags.add("unpriced_discount");
  for (const f of carried) flags.add(f);

  return finish(landed, [...flags], facts, totalSource);
}

/**
 * Whether two quoted lines say the same rate: the same rupees per kg (steel, whatever unit each was said in)
 * or per bag (cement). "सत्तावन पचास किलो" and "पाँच हज़ार सात सौ पचास क्विंटल" are the same rate. A follow-up
 * (R28) uses it to tell a restated rate from a new one.
 */
export function sameLineRate(a: Pick<QuoteLine, "rate" | "rateUnit">, b: Pick<QuoteLine, "rate" | "rateUnit">): boolean {
  if ((a.rateUnit === "bag") !== (b.rateUnit === "bag")) return false;
  const perBase = (l: Pick<QuoteLine, "rate" | "rateUnit">) => (l.rateUnit === "bag" ? toPaise(l.rate) : toPaise(l.rate) / KG_PER[l.rateUnit]);
  return Math.abs(perBase(a) - perBase(b)) < 0.5;
}

/**
 * R57, the mishearing guard: whether a per-unit rate before GST (paise per bag for cement, per kg for steel) is a
 * rate any market has. Live calls heard "₹72 किलो" as "700 रुपये किलो" and "चार सौ पच्चीस" as "25"; a read-back
 * the dealer half-listened to "confirmed" them. Generous on purpose (PRICING.plausiblePaise); not a band (R52).
 */
export function plausibleRate(material: Material, perUnitPaise: number): boolean {
  const lim = material === "cement" ? PRICING.plausiblePaise.cementBag : PRICING.plausiblePaise.steelKg;
  return perUnitPaise >= lim.min && perUnitPaise <= lim.max;
}

/** Whether a quote with these flags may win (§9): none of the exclusion flags. */
export function comparableFlags(flags: readonly Flag[]): boolean {
  return !flags.some((f) => NOT_COMPARABLE.has(f));
}

/**
 * Citable on its own merits (C4): no flag at all (so comparable), the dealer's "हाँ" to the read-back, and a
 * confident extraction. The market check (R52) comes on top: see marketVerdicts.
 */
export function ownCitable(flags: readonly Flag[], readBackConfirmed: boolean, confidence: number): boolean {
  return flags.length === 0 && readBackConfirmed && confidence >= PRICING.minConfidence;
}

function finish(landed: Landed, flags: Flag[], facts: QuoteFacts, totalSource: PricedQuote["totalSource"]): PricedQuote {
  return {
    landed,
    flags: sortFlags(flags),
    comparable: comparableFlags(flags),
    citable: ownCitable(flags, facts.readBackConfirmed, facts.confidence),
    totalSource,
  };
}

const FLAG_ORDER: readonly Flag[] = [
  "gst_unclear", "delivery_unknown", "unloading_unknown", "missing_item", "partial_stock", "stock_unknown",
  "low_confidence", "tier_mismatch", "no_bill", "weight_unknown", "brand_unknown", "unit_mismatch",
  "not_read_back", "rate_not_in_transcript", "out_of_band", "below_market", "implausible_rate", "lump_sum_mismatch", "outlier", "unpriced_surcharge", "unpriced_discount", "percent_discount",
];
export function sortFlags(flags: Flag[]): Flag[] {
  return [...new Set(flags)].sort((a, b) => FLAG_ORDER.indexOf(a) - FLAG_ORDER.indexOf(b));
}

// ── The market from this order's own quotes (R52) ──────────────────────────────────────

/** One quote as the market check sees it. */
export interface MarketQuote {
  quoteId: string;
  dealerId: string;
  /** Paise per kg (steel) or per bag (cement) before GST, by order item id: only the items he gave a usable rate for. */
  rates: Record<string, number>;
  /** His own all-in figure is the total (R1): judged by its total, since its per-item lines are not current. */
  stated: boolean;
  /** paise */
  total: number;
  /** Whether the quote may win (its total may stand for the market). */
  comparable: boolean;
  /** Every figure he gave was heard in his own words (C4); only such quotes set the market. */
  heard: boolean;
}

/** ok: believable next to the others; below: more than 20% under them; unknown: no other dealer to compare with yet. */
export type MarketVerdict = "ok" | "below" | "unknown";

/** A quote's per-item rates for the market check: paise per kg (steel) or per bag (cement), before GST (R52). */
export function marketRates(items: readonly OrderItem[], lines: readonly QuoteLine[], wantsCredit: boolean): Record<string, number> {
  const out: Record<string, number> = {};
  for (const item of items) {
    const line = lines.find((l) => l.orderItemId === item.id);
    if (line === undefined || line.inStock === "no" || item.quantity === undefined || item.unit === undefined) continue;
    const m = lineMath(item, line, wantsCredit);
    if (!m.unitMismatch && m.perUnitPaise !== null && m.perUnitPaise > 0) out[item.id] = m.perUnitPaise;
  }
  return out;
}

const farBelow = (value: number, reference: number) => value * 10000 < reference * (10000 - PRICING.belowMarketBps);

/**
 * R52 (the founders, 8 Dec 2026: "the rates we get on the calls are the market; bargain on that basis, no bands"):
 * whether each quote's price is believable, judged only against the OTHER dealers' quotes in the same order.
 * For every item he priced, his rate (per kg or bag, before GST) is set against the lower median of the other
 * dealers' rates for that item; more than 20% below it on any item is "below" (a misheard rate, or one too good to
 * repeat to another dealer: never cited; it can win only after a check, the confirm call). A quote whose total is
 * his own all-in figure is set against the other dealers' comparable totals the same way. "unknown" when no other
 * dealer has a rate to compare with: such a quote can still win, but is never cited.
 * `reference` is the market now (each dealer's latest quote); `quotes` are the quotes to judge.
 * R57 `kinds` (order item id → what it is, e.g. "cement:PPC"): an item more than 20% below another item of the same
 * kind in the SAME quote ("UltraTech PPC 25, Ambuja PPC 425", a dropped "चार सौ") is "below" too. Siblings only ever
 * make a quote "below"; they never make an unknown market known, so one dealer alone is still never cited.
 */
export function marketVerdicts(quotes: readonly MarketQuote[], reference: readonly MarketQuote[], kinds?: Readonly<Record<string, string>>): Map<string, MarketVerdict> {
  const out = new Map<string, MarketVerdict>();
  for (const q of quotes) {
    const others = reference.filter((r) => r.dealerId !== q.dealerId && r.heard);
    if (q.stated) {
      const totals = others.filter((r) => r.comparable).map((r) => r.total);
      out.set(q.quoteId, totals.length === 0 ? "unknown" : farBelow(q.total, lowerMedian(totals)) ? "below" : "ok");
      continue;
    }
    const items = Object.keys(q.rates);
    let verdict: MarketVerdict = items.length === 0 ? "unknown" : "ok";
    const siblingBelow = (id: string) => {
      const kind = kinds?.[id];
      if (kind === undefined) return false;
      const siblings = items.filter((o) => o !== id && kinds?.[o] === kind).map((o) => q.rates[o]);
      return siblings.length > 0 && farBelow(q.rates[id], lowerMedian(siblings));
    };
    if (items.some(siblingBelow)) {
      out.set(q.quoteId, "below");
      continue;
    }
    for (const id of items) {
      const theirs = others.filter((r) => !r.stated && r.rates[id] !== undefined).map((r) => r.rates[id]);
      if (theirs.length === 0) {
        verdict = "unknown";
        continue;
      }
      if (farBelow(q.rates[id], lowerMedian(theirs))) {
        verdict = "below";
        break;
      }
    }
    out.set(q.quoteId, verdict);
  }
  return out;
}

/**
 * Prices every quote of one round and applies the outlier rule (|total − median| / median > 15%, the median of
 * the round's otherwise-comparable totals, needing 3+ of them).
 */
export function priceQuotes(round: QuoteFacts[], ctx: PricingContext): PricedQuote[] {
  const priced = round.map((f) => priceQuote(f, ctx));
  const pool = priced.filter((p) => p.comparable).map((p) => p.landed.total);
  if (pool.length < 3) return priced;
  const median = lowerMedian(pool);
  return priced.map((p, i) => {
    if (!p.comparable || median === 0) return p;
    const gapBps = (Math.abs(p.landed.total - median) * 10000) / median;
    if (gapBps <= PRICING.outlierBps) return p;
    return finish(p.landed, [...p.flags, "outlier"], round[i], p.totalSource);
  });
}

// ── Ranking, the winner and the saving ─────────────────────────────────────────────────

export interface Contender {
  quoteId: string;
  dealerId: string;
  round: Round;
  /** paise */
  total: number;
  creditDays?: number;
  deliveryBy?: DeliverBy;
  comparable: boolean;
  citable: boolean;
}

const ROUND_ORDER: Record<Round, number> = { quote: 0, haggle: 1, match: 2, confirm: 3 };

/**
 * Each dealer's standing offer: their latest comparable quote (a haggle drop replaces the quote-round one),
 * or their latest quote when none is comparable. Input order breaks ties within a round (chronological).
 */
export function standingQuotes(all: Contender[]): Contender[] {
  const byDealer = new Map<string, Contender[]>();
  all.forEach((c) => byDealer.set(c.dealerId, [...(byDealer.get(c.dealerId) ?? []), c]));
  const out: Contender[] = [];
  for (const quotes of byDealer.values()) {
    const ordered = quotes
      .map((q, i) => ({ q, i }))
      .filter(({ q }) => q.round !== "confirm")
      .sort((a, b) => ROUND_ORDER[a.q.round] - ROUND_ORDER[b.q.round] || a.i - b.i)
      .map(({ q }) => q);
    const comparable = ordered.filter((q) => q.comparable);
    const pick = comparable.length > 0 ? comparable[comparable.length - 1] : ordered[ordered.length - 1];
    if (pick !== undefined) out.push(pick);
  }
  return out;
}

/** Comparable quotes by total, cheapest first; equal totals keep their input order (table order). */
export function rankQuotes(quotes: Contender[]): Contender[] {
  return quotes
    .map((q, i) => ({ q, i }))
    .filter(({ q }) => q.comparable)
    .sort((a, b) => a.q.total - b.q.total || a.i - b.i)
    .map(({ q }) => q);
}

/**
 * Standing offers ranked for the result, after the outlier rule over ALL of them (not one round at a time,
 * R17): with 3+ comparable offers, one more than 15% from their median can't win.
 */
export function rankStanding(standing: Contender[]): Contender[] {
  const comparable = standing.filter((q) => q.comparable);
  if (comparable.length < 3) return rankQuotes(standing);
  const median = lowerMedian(comparable.map((q) => q.total));
  const checked = standing.map((q) =>
    q.comparable && median > 0 && (Math.abs(q.total - median) * 10000) / median > PRICING.outlierBps ? { ...q, comparable: false, citable: false } : q,
  );
  return rankQuotes(checked);
}

/**
 * Among comparable quotes within 0.5% of the cheapest: the most credit days (only when the contractor asked
 * for credit, R17), then earlier delivery, then lower total.
 */
export function pickWinner(ranked: Contender[], opts: { wantsCredit: boolean } = { wantsCredit: true }): Contender | null {
  if (ranked.length === 0) return null;
  const cheapest = ranked[0].total;
  const limit = cheapest + (cheapest * PRICING.winnerToleranceBps) / 10000;
  const near = ranked.filter((q) => q.total <= limit);
  const deliveryOrder = (q: Contender) => (q.deliveryBy === undefined ? Number.MAX_SAFE_INTEGER : DELIVER_BY[q.deliveryBy].order);
  const credit = (q: Contender) => (opts.wantsCredit ? (q.creditDays ?? 0) : 0);
  return [...near].sort(
    (a, b) =>
      credit(b) - credit(a) ||
      deliveryOrder(a) - deliveryOrder(b) ||
      a.total - b.total ||
      ranked.indexOf(a) - ranked.indexOf(b),
  )[0];
}

/** The median used for savings: with an even count, the lower of the two middle values (R5). */
export function lowerMedian(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor((sorted.length - 1) / 2)];
}

export interface SavingsInput {
  winner: Contender;
  /** The cheapest comparable standing total (ranked[0]); the winner can be dearer when it wins on credit. */
  cheapestTotal: number;
  /** Totals (paise) of the comparable QUOTE-ROUND quotes, for the median basis (R5). */
  quoteRoundComparableTotals: number[];
  regular?: {
    dealerId: string;
    /** His first rate from the match call (computed in code from what he said first, R1). */
    firstTotal?: number;
    /** Whether that first-rate quote was comparable; only then is it the savings basis (R17). */
    firstComparable?: boolean;
    /** His quote-round total when he was asked first ("पहले भी पूछिए"), only if comparable. */
    askFirstComparableTotal?: number;
    /** His standing comparable total after the match call. */
    finalTotal?: number;
  };
}

export interface Savings {
  basis: "first_rate" | "median" | "none";
  /** paise */
  basisTotal: number | null;
  /** paise, never negative */
  saved: number;
  regularIsCheapest: boolean;
  /** How much the regular dealer came down from his first rate (paise), if known. */
  regularDrop: number | null;
  /** How much more the regular dealer's final offer is than the winner (paise), if known. */
  regularGap: number | null;
}

/** Savings vs the regular dealer's first rate, else vs the median of comparable quote-round totals, never vs the max (P2). */
export function computeSavings(input: SavingsInput): Savings {
  const { winner, regular } = input;
  // His first rate counts only if it was a comparable quote (a GST-unclear first rate would inflate the saving, R17).
  const comparableFirst = regular?.firstComparable === true ? regular.firstTotal : undefined;
  const regularFirst = comparableFirst ?? regular?.askFirstComparableTotal;
  const regularWon = regular !== undefined && winner.dealerId === regular.dealerId;
  // "आपके dealer ही सबसे सस्ते" only when he really is the cheapest, not merely the winner on credit days.
  const regularIsCheapest = regular?.finalTotal !== undefined && regular.finalTotal <= input.cheapestTotal;
  const regularDrop =
    regularFirst !== undefined && regular?.finalTotal !== undefined ? Math.max(0, regularFirst - regular.finalTotal) : null;
  const regularGap = regular?.finalTotal !== undefined && !regularWon ? Math.max(0, regular.finalTotal - winner.total) : null;

  let basis: Savings["basis"] = "none";
  let basisTotal: number | null = null;
  if (regularFirst !== undefined) {
    basis = "first_rate";
    basisTotal = regularFirst;
  } else if (input.quoteRoundComparableTotals.length >= 2) {
    basis = "median";
    basisTotal = lowerMedian(input.quoteRoundComparableTotals);
  }
  const saved = basisTotal === null ? 0 : Math.max(0, basisTotal - winner.total);
  return { basis, basisTotal, saved, regularIsCheapest, regularDrop, regularGap };
}
