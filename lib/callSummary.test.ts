import { describe, expect, it } from "vitest";
import { cleanSummaryText, dealerSaidSomething, isRudeMood, mentionsPrice, noteMood, noteStatus, parseSummary, simSummary } from "./callSummary";

describe("mentionsPrice", () => {
  it.each([
    "dealer ने ₹56 किलो बताया",
    "rate was Rs 380 a bag",
    "56 रुपये किलो",
    "सत्तावन रुपये… 57 रुपए किलो",
    "total 1,98,830 rupees",
    "2 लाख का ऑर्डर",
    "380/bag",
    "56 प्रति किलो",
  ])("catches %s", (t) => expect(mentionsPrice(t)).toBe(true));
  it.each(["2 टन सरिया और 150 बोरी PPC", "15 दिन का उधार", "कल सुबह 9 बजे डिलीवरी", "gave the full rate with GST"])("lets %s through", (t) =>
    expect(mentionsPrice(t)).toBe(false),
  );
});

describe("cleanSummaryText", () => {
  it("drops only the sentences that name a price", () => {
    expect(cleanSummaryText("dealer ने रेट बताया। सरिया 56 रुपये किलो है। कल सुबह डिलीवरी हो सकती है।")).toBe("dealer ने रेट बताया। कल सुबह डिलीवरी हो सकती है।");
  });
  it("caps the length at a sentence boundary", () => {
    const s = "One two three. Four five six. Seven eight nine.";
    expect(cleanSummaryText(s, 30)).toBe("One two three. Four five six.");
  });
  it("cuts one very long sentence with an ellipsis", () => {
    expect(cleanSummaryText("a".repeat(50), 10)).toBe(`${"a".repeat(9)}…`);
  });
});

describe("parseSummary", () => {
  const ok = { hi: "dealer ने स्टॉक होने की बात कही।", en: "The dealer said it is in stock.", points: [{ hi: "कल डिलीवरी", en: "Delivery tomorrow" }], mood: "busy", reason: "none" };
  it("believes a well-shaped answer", () => {
    expect(parseSummary(JSON.stringify(ok))).toEqual({ hi: ok.hi, en: ok.en, points: ok.points, mood: "busy", reason: "none" });
  });
  it("rejects non-JSON, missing text and a summary that was only a price", () => {
    expect(parseSummary("not json")).toBeNull();
    expect(parseSummary(JSON.stringify({ en: "x" }))).toBeNull();
    expect(parseSummary(JSON.stringify({ ...ok, hi: "रेट 56 रुपये किलो।" }))).toBeNull();
  });
  it("falls back on unknown enums and drops priced or malformed points, keeping at most four", () => {
    const p = parseSummary(
      JSON.stringify({
        ...ok,
        mood: "angry",
        reason: "whatever",
        points: [{ hi: "₹500 भाड़ा", en: "₹500 delivery" }, 3, { hi: "a", en: "b" }, { hi: "c", en: "d" }, { hi: "e", en: "f" }, { hi: "g", en: "h" }, { hi: "i", en: "j" }],
      }),
    );
    expect(p?.mood).toBe("neutral");
    expect(p?.reason).toBe("other");
    expect(p?.points.map((x) => x.en)).toEqual(["b", "d", "f", "h"]);
  });
});

describe("simSummary", () => {
  const facts = {
    deliveryBy: "tomorrow_morning",
    creditDays: 15,
    billType: "pakka",
    weightBasis: "kanta",
    deliveryCharge: 0,
    unloadingCharge: 600,
    readBackConfirmed: true,
    lines: [{ gstMode: "extra", inStock: "yes" }],
  };
  it("says what an incomplete quote left out, so it agrees with 'needs checking' (audit)", () => {
    const s = simSummary({ kind: "quoted", facts: { ...facts, deliveryCharge: undefined, unloadingCharge: undefined, readBackConfirmed: false, lines: [{ gstMode: "unknown", inStock: "yes" }] }, saidFinal: false }, "quote")!;
    expect(s.mood).toBe("neutral");
    expect(s.hi).toContain("GST, भाड़ा, उतराई");
    expect(s.en).toContain("didn't say: GST, delivery charge, unloading");
    expect(s.en).toContain("no clear yes");
    expect(mentionsPrice(s.hi) || mentionsPrice(s.en)).toBe(false);
  });
  it("writes a quote call's note from the persona's terms, never a price", () => {
    const s = simSummary({ kind: "quoted", facts, saidFinal: false }, "quote")!;
    expect(s.source).toBe("sim");
    expect(s.mood).toBe("friendly");
    expect(s.points.map((p) => p.en)).toEqual(["Can deliver tomorrow morning", "Offers 15 days of credit", "Will give a GST (pakka) bill", "Steel weighed on a scale (kanta)"]);
    expect(mentionsPrice(s.hi) || mentionsPrice(s.en)).toBe(false);
  });
  it("explains declines and call-backs, and has no note for an unanswered call", () => {
    expect(simSummary({ kind: "declined", reason: "no_stock" }, "quote")?.reason).toBe("no_stock");
    expect(simSummary({ kind: "callback", whenText: "एक घंटे बाद" }, "quote")?.hi).toContain("एक घंटे बाद");
    expect(simSummary({ kind: "no_answer" }, "quote")).toBeNull();
  });
  it("says a follow-up call asked only what was left out", () => {
    expect(simSummary({ kind: "quoted", facts, saidFinal: false }, "quote", { followUp: true })?.en).toContain("left out");
  });
  it("notes haggles, matches, confirmations and changed terms", () => {
    expect(simSummary({ kind: "quoted", facts, saidFinal: true }, "haggle")?.en).toContain("final rate");
    expect(simSummary({ kind: "matched", first: facts, final: facts, saidFinal: true }, "match")?.en).toContain("last chance");
    expect(simSummary({ kind: "confirmed" }, "confirm")?.reason).toBe("none");
    expect(simSummary({ kind: "terms_changed", whatChanged: "rate" }, "confirm")?.en).toContain("changed the terms");
  });
});

describe("isRudeMood", () => {
  it("marks rude and abusive only", () => {
    expect(["friendly", "neutral", "busy", "irritated", "rude", "abusive"].filter((m) => isRudeMood(m as never))).toEqual(["rude", "abusive"]);
  });
});

describe("noteStatus and noteMood", () => {
  it("names how a finished call ended, from status and outcome", () => {
    expect(noteStatus({ status: "completed", outcome: "quoted" })).toEqual({ key: "quoted", tone: "good" });
    expect(noteStatus({ status: "completed", outcome: "callback_requested" })?.key).toBe("callback");
    expect(noteStatus({ status: "completed" })?.key).toBe("talked");
    expect(noteStatus({ status: "no_answer" })?.key).toBe("no_answer");
    expect(noteStatus({ status: "failed", transcript: "user: hello" })?.key).toBe("dropped");
    expect(noteStatus({ status: "failed" })?.key).toBe("not_connected");
    expect(noteStatus({ status: "cancelled", durationSec: 20 })?.key).toBe("stopped");
    expect(noteStatus({ status: "cancelled" })).toBeNull();
    expect(noteStatus({ status: "in_progress" })).toBeNull();
  });
  it("gives a chip only to moods worth one", () => {
    expect(noteMood("neutral")).toBeNull();
    expect(noteMood("abusive")).toEqual({ key: "abusive", tone: "bad" });
    expect(noteMood("friendly")?.tone).toBe("good");
  });
});

describe("R48: an answered call where the dealer never spoke", () => {
  const silent = "assistant: नमस्ते जी, ये मोलभाव की AI कॉल है, और कॉल रिकॉर्ड हो रही है।\nassistant: जी, आप लाइन पे हैं?\n";
  it("its status says so, instead of an outcome a model guessed", () => {
    expect(dealerSaidSomething(silent)).toBe(false);
    expect(dealerSaidSomething(`${silent}user: हाँ जी`)).toBe(true);
    expect(noteStatus({ status: "completed", outcome: "declined", transcript: silent, durationSec: 35 })).toEqual({ key: "silent", tone: "muted" });
    expect(noteStatus({ status: "completed", outcome: "declined", transcript: `${silent}user: नहीं चाहिए`, durationSec: 35 })?.key).toBe("declined");
  });
});
