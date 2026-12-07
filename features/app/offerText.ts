"use client";

// What a quote says, in the reader's words, for every screen that shows one: the parchi's lines and chips (Result,
// a dealer's offer, Placed), and the comparison table's per-item rates (R50: every item, with the brand he named).
// The money comes from lib/pricing.ts (lineBreakdown, displayRatePerBase); this only words it.
import type { FunctionReturnType } from "convex/server";
import type { ParchiLine } from "@/components/mb/Parchi";
import type { api } from "@/convex/_generated/api";
import { DELIVER_BY } from "@/lib/config";
import type { DeliverBy, OrderItem, QuoteLine, Unit } from "@/lib/domain";
import type { DictKey } from "@/lib/i18n/getDict";
import { formatRate } from "@/lib/numbers";
import { displayRatePerBase, lineBreakdown } from "@/lib/pricing";

export type BoardQuote = FunctionReturnType<typeof api.board.get>["quotes"][number];
type T = (key: DictKey, vars?: Record<string, string | number>) => string;

/** "TMT सरिया" / "PPC सीमेंट": the item's short name. */
export function itemName(item: OrderItem, t: T): string {
  return item.material === "tmt_steel" ? t("item.steel") : t("item.cementOf", { type: item.cementType ?? "" }).trim();
}

/**
 * The parchi's lines, from the same math as the total (lib/pricing.ts lineBreakdown). A stated all-in total
 * shows no per-item lines (R1), only what the dealer said it includes.
 */
export function parchiLines(q: BoardQuote, items: OrderItem[], wantsCredit: boolean, t: T): ParchiLine[] {
  if (q.totalSource !== "computed") return [];
  const unitWord = (u: Unit) => t(`unit.${u}` as DictKey);
  const rateUnit = (u: Unit) => t(`rateUnit.${u}` as DictKey);
  const out: ParchiLine[] = [];
  for (const l of lineBreakdown(items, q.lines as QuoteLine[], wantsCredit)) {
    const item = items.find((i) => i.id === l.itemId);
    if (item === undefined) continue;
    const what = item.material === "tmt_steel" ? `TMT ${item.diameterMm ?? ""}mm ${item.grade ?? ""}`.trim() : `${item.cementType ?? ""}`;
    out.push({ label: `${what} · ${item.quantity} ${unitWord(item.unit!)} × ${formatRate(l.rate)}/${rateUnit(l.rateUnit)}`, amount: l.subtotal });
  }
  // R51: the percentage discount he gave on the bill, worked out on the items; GST below is on what is left.
  if (q.landed.discount && q.discountPct !== undefined) out.push({ label: t("parchi.discount", { pct: q.discountPct }), amount: -q.landed.discount, tone: "hara" });
  if (q.landed.gst > 0) out.push({ label: t("parchi.gst", { rate: 18 }), amount: q.landed.gst });
  const charges = q.landed.delivery + q.landed.unloading;
  out.push({ label: t("parchi.deliveryUnloading"), amount: charges === 0 ? t("parchi.free") : charges, tone: charges === 0 ? "hara" : undefined });
  return out;
}

/** The parchi's chips: when, credit or cash, pakka bill (and kanta). */
export function parchiChips(q: BoardQuote, t: T, lang: "hi" | "en"): string[] {
  return [
    q.deliveryBy ? DELIVER_BY[q.deliveryBy as DeliverBy][lang] : null,
    q.creditDays ? t("parchi.credit", { n: q.creditDays }) : t("parchi.cash"),
    q.billType === "pakka" ? (q.weightBasis === "kanta" ? `${t("parchi.pakka")} · ${t("parchi.kanta")}` : t("parchi.pakka")) : null,
  ].filter((c): c is string => c !== null);
}

/** One line per item for the comparison table: "TMT सरिया ₹65/किलो · शक्ति" (one unit per item, as the dealer said it). */
export function rateLines(q: BoardQuote | undefined, items: OrderItem[], t: T): string[] {
  if (q === undefined) return ["—"];
  const rateUnit = (u: Unit) => t(`rateUnit.${u}` as DictKey);
  const lines = items.map((item) => {
    const l = q.lines.find((x) => x.orderItemId === item.id);
    if (l === undefined) return `${itemName(item, t)} —`;
    const b = displayRatePerBase(l as QuoteLine);
    return [`${itemName(item, t)} ${formatRate(b.rate)}/${rateUnit(b.unit)}`, l.brandOffered].filter(Boolean).join(" · ");
  });
  if (q.discountPct !== undefined && lines.length > 0) lines.push(t("offer.discountLine", { pct: q.discountPct }));
  return lines.length > 0 ? lines : ["—"];
}
