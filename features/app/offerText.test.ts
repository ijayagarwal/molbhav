import { describe, expect, test } from "vitest";
import { en } from "@/lib/i18n/en";
import type { DictKey } from "@/lib/i18n/getDict";
import type { OrderItem } from "@/lib/domain";
import { deliveryChecks, type BoardQuote } from "./offerText";

const t = (key: DictKey, vars: Record<string, string | number> = {}) =>
  (en[key] as string).replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? ""));

const ITEMS: OrderItem[] = [
  { id: "steel", material: "tmt_steel", diameterMm: 12, grade: "Fe500D", tier: "local_isi", quantity: 2, unit: "ton" },
  { id: "cement", material: "cement", cementType: "PPC", tier: "any", quantity: 150, unit: "bag" },
];

const quote = (over: Partial<BoardQuote> = {}): BoardQuote =>
  ({
    total: 19883000,
    totalSource: "computed",
    landed: { subtotal: 16850000, gst: 3033000, delivery: 0, unloading: 0, total: 19883000 },
    lines: [
      { orderItemId: "steel", rate: 56.5, rateUnit: "kg", gstMode: "extra", brandOffered: "Shakti TMT", inStock: "yes" },
      { orderItemId: "cement", rate: 370, rateUnit: "bag", gstMode: "extra", brandOffered: "Jaipur Gold", inStock: "yes" },
    ],
    flags: [],
    billType: "pakka",
    weightBasis: "kanta",
    ...over,
  }) as unknown as BoardQuote;

describe("deliveryChecks (R55)", () => {
  test("every item with its quantity and brand, the kanta, the bill for the total, free unloading", () => {
    expect(deliveryChecks(quote(), ITEMS, t)).toEqual([
      "TMT steel 12mm: 2 ton · Shakti TMT: weighed on a scale in front of you",
      "PPC cement: 150 bags · Jaipur Gold: count the bags",
      "A GST (pakka) bill for ₹1,98,830",
      "Unloading by the dealer, at no extra charge",
    ]);
  });

  test("nothing he didn't say: no bill line without a pakka bill, no unloading line when it's charged or unknown", () => {
    const lines = deliveryChecks(quote({ billType: "kachcha", weightBasis: "unknown", flags: ["unloading_unknown"] }), ITEMS, t);
    expect(lines).toEqual(["TMT steel 12mm: 2 ton · Shakti TMT", "PPC cement: 150 bags · Jaipur Gold: count the bags"]);
  });

  test("a percentage discount on the bill is listed", () => {
    const lines = deliveryChecks(quote({ discountPct: 10, landed: { subtotal: 16850000, discount: 1685000, gst: 2729700, delivery: 0, unloading: 0, total: 17894700 } }), ITEMS, t);
    expect(lines).toContain("The 10% discount is on the bill");
  });
});
