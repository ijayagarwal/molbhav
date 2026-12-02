import { describe, expect, test } from "vitest";
import type { SharedParchi } from "@/convex/share";
import { getDict } from "@/lib/i18n/getDict";
import { creditName, sharedParchiText } from "./sharedView";

const hi = getDict("hi");
const en = getDict("en");

/** share.get's answer for a full parchi of a live order: Ramesh saved ₹5,470 against his dealer's first rate. */
const LIVE: SharedParchi = {
  mode: "full",
  demo: false,
  contractor: "रमेश",
  items: [
    { material: "tmt_steel", diameterMm: 12, grade: "Fe500D", cementType: null, quantity: 2, unit: "ton" },
    { material: "cement", diameterMm: null, grade: null, cementType: "PPC", quantity: 150, unit: "bag" },
  ],
  dealer: { name: "Agarwal Traders", nameHi: "अग्रवाल ट्रेडर्स" },
  total: 19_883_000,
  saved: 547_000,
  basis: "first_rate",
  deliveryBy: "tomorrow_morning",
  placed: false,
};

describe("the shared parchi's words (page, preview and image say the same)", () => {
  test("a live saving credits the contractor, against the dealer's first rate", () => {
    const text = sharedParchiText(LIVE, "hi", hi);
    expect(text.headline).toBe("रमेश जी ने ₹5,470 बचाए");
    expect(text.isSaving).toBe(true);
    expect(text.sub).toBe(hi["shared.savedVsFirst"]);
    expect(text.title).toBe("रमेश जी ने ₹5,470 बचाए · मोलभाव");
    expect(text.dealer).toBe("अग्रवाल ट्रेडर्स");
    expect(text.total).toBe("₹1,98,830");
    expect(text.description).toBe("अपने dealer के पहले रेट से · अग्रवाल ट्रेडर्स: ₹1,98,830 · TMT 12mm Fe500D · 2 टन · PPC सीमेंट · 150 बोरी");
    expect(sharedParchiText({ ...LIVE, basis: "median" }, "en", en).sub).toBe(en["shared.savedVsMedian"]);
  });

  test("a demo saving credits the contractor but says DEMO first, in the headline itself", () => {
    for (const [lang, t] of [["hi", hi], ["en", en]] as const) {
      const text = sharedParchiText({ ...LIVE, demo: true }, lang, t);
      expect(text.headline).toBe(lang === "hi" ? "डेमो: रमेश जी ने ₹5,470 बचाए" : "Demo: रमेश ji saved ₹5,470");
      expect(sharedParchiText({ ...LIVE, demo: true, contractor: null }, lang, t).headline).toBe(lang === "hi" ? "डेमो: ₹5,470 की बचत" : "Demo: ₹5,470 saved");
      expect(text.sub).toBe(t["shared.demoSub"]);
      expect(text.title.startsWith(text.headline)).toBe(true);
      expect(text.description.startsWith(t["shared.demoSub"])).toBe(true);
    }
  });

  test("a demo parchi without a saving still says DEMO in its title and under its heading", () => {
    const text = sharedParchiText({ ...LIVE, demo: true, mode: "munshi", saved: null, basis: null }, "en", en);
    expect(text.headline).toBe(en["shared.munshiTitle"]);
    expect(text.isSaving).toBe(false);
    expect(text.sub).toBe(en["shared.demoSub"]);
    expect(text.title).toBe(`DEMO · ${en["shared.munshiTitle"]} · Molbhav`);
  });

  test("savings mode shows no dealer and no total, and the description no price", () => {
    const text = sharedParchiText({ ...LIVE, mode: "savings", dealer: null, total: null }, "en", en);
    expect(text.dealer).toBeNull();
    expect(text.total).toBeNull();
    expect(text.description).not.toContain("1,98,830");
    expect(text.description).toBe("against their own dealer's first rate · TMT 12mm Fe500D · 2 ton · PPC cement · 150 bags");
  });

  test("a found parchi with no saving: the plain heading and the tagline as the description's start", () => {
    const text = sharedParchiText({ ...LIVE, saved: null, basis: null }, "en", en);
    expect(text.headline).toBe(en["shared.found"]);
    expect(text.sub).toBeNull();
    expect(text.title).toBe(`${en["shared.found"]} · Molbhav`);
    expect(text.description.startsWith(en["brand.tagline"])).toBe(true);
    expect(text.dealer).toBe("Agarwal Traders");
  });

  test("a first name typed in lower case gets its capital; anything else stays as typed", () => {
    expect(sharedParchiText({ ...LIVE, contractor: "ramesh" }, "en", en).headline).toBe("Ramesh ji saved ₹5,470");
    expect(creditName("ramesh")).toBe("Ramesh");
    expect(creditName("  sunita ")).toBe("Sunita");
    expect(creditName("Ramesh")).toBe("Ramesh");
    expect(creditName("रमेश")).toBe("रमेश");
    expect(creditName("mcDonald")).toBe("McDonald");
    expect(creditName("")).toBe("");
    expect(creditName(null)).toBe("");
  });
});
