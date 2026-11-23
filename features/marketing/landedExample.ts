import "server-only";
import { personaCall } from "@/convex/sim/personas";
import { PRICE_BAND_SEEDS } from "@/lib/config";
import { DEMO_ITEMS } from "@/lib/fixtures/demoOrder";
import { extraCostPaise, priceQuote, type PricingContext, type QuoteFacts } from "@/lib/pricing";

// The landing's "lowest rate isn't the cheapest delivery" example (R30), priced by lib/pricing.ts like every
// real quote: dealer A has the lower steel rate but charges for delivery and more for unloading; dealer B is the
// TEAM_TEST Agarwal card. Both fictional, labelled as an example. The client gets plain numbers only.

const FIXTURE_DATE = Date.UTC(2026, 10, 15);

export interface LandedCard {
  steelRate: number;
  cementRate: number;
  deliveryRupees: number;
  unloadingRupees: number;
  totalPaise: number;
}

export interface LandedExample {
  low: LandedCard;
  best: LandedCard;
  /** How much more the lower-rate dealer costs, delivered (paise). */
  extraPaise: number;
}

export function landedExample(): LandedExample {
  const ctx: PricingContext = {
    items: DEMO_ITEMS,
    city: "Jaipur",
    now: FIXTURE_DATE,
    wantsCredit: false,
    bands: PRICE_BAND_SEEDS.Jaipur.map((b) => ({ material: b.material, unit: b.unit as "kg" | "bag", minPaise: b.minRupees * 100, maxPaise: b.maxRupees * 100, updatedAt: FIXTURE_DATE })),
  };
  const out = personaCall({ persona: "perkg_gst_extra", round: "quote", items: DEMO_ITEMS });
  if (out.kind !== "quoted") throw new Error("the example persona didn't quote");
  const best: QuoteFacts = { ...out.facts, creditDays: 0 };
  const low: QuoteFacts = {
    ...best,
    lines: best.lines.map((l) => (l.orderItemId === "steel" ? { ...l, rate: l.rate - 1, creditRate: undefined } : { ...l, creditRate: undefined })),
    deliveryCharge: 2500,
    unloadingCharge: 1500,
  };
  const card = (f: QuoteFacts): LandedCard => ({
    steelRate: f.lines.find((l) => l.orderItemId === "steel")!.rate,
    cementRate: f.lines.find((l) => l.orderItemId === "cement")!.rate,
    deliveryRupees: f.deliveryCharge ?? 0,
    unloadingRupees: f.unloadingCharge ?? 0,
    totalPaise: priceQuote(f, ctx).landed.total,
  });
  const a = card(low);
  const b = card(best);
  return { low: a, best: b, extraPaise: extraCostPaise(a.totalPaise, b.totalPaise) };
}
