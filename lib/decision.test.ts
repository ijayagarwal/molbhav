import { describe, expect, test } from "vitest";
import { decisionLines } from "./decision";

const W = { _id: "q1", dealerId: "agarwal", total: 19883000 };
const OM = { _id: "q2", dealerId: "omsai", total: 19940000 };
const BAL = { _id: "q3", dealerId: "balaji", total: 20010000 };

describe("the decision lines under the winner (R39)", () => {
  test("cheapest of n, how much less than the next one, and every detail settled", () => {
    expect(decisionLines(W, [W, OM, BAL], [])).toEqual([
      { kind: "cheapest", of: 3 },
      { kind: "vsNext", dealerId: "omsai", lessPaise: 57000 },
      { kind: "settled" },
    ]);
  });

  test("what the winner's dealer left unsaid goes to the confirm call, not a call back", () => {
    const gaps = [{ kind: "weight", itemIds: [] }, { kind: "delivery_time", itemIds: [] }];
    expect(decisionLines(W, [W, OM], gaps)).toContainEqual({ kind: "toConfirm", gaps });
  });

  test("one offer is honest about having nothing to compare; no winner, no lines; gaps still loading, no gap line", () => {
    expect(decisionLines(W, [W], [])).toEqual([{ kind: "only" }, { kind: "settled" }]);
    expect(decisionLines(null, [OM], [])).toEqual([]);
    expect(decisionLines(W, [W, OM], undefined)).toEqual([{ kind: "cheapest", of: 2 }, { kind: "vsNext", dealerId: "omsai", lessPaise: 57000 }]);
  });

  test("a winner that isn't the cheapest (the contractor's own dealer chosen) never claims to be less", () => {
    const pricier = { ...W, total: 20500000 };
    expect(decisionLines(pricier, [pricier, OM], []).some((l) => l.kind === "vsNext")).toBe(false);
  });
});

describe("a winner up to 0.5% dearer (8 Dec 2026)", () => {
  test("won on the credit he asked for: says how much more than the cheapest, and why; never 'the lowest'", () => {
    const bal = { ...BAL, creditDays: 15 };
    const om = { ...OM, total: 19940000 };
    const lines = decisionLines(bal, [om, bal], []);
    expect(lines[0]).toEqual({ kind: "nearCheapest", dealerId: "omsai", morePaise: 70000, reason: "credit", days: 15 });
    expect(lines.some((l) => l.kind === "cheapest" || l.kind === "vsNext")).toBe(false);
  });
  test("won on an earlier delivery (same credit): the reason is the delivery", () => {
    expect(decisionLines(BAL, [OM, BAL], [])[0]).toMatchObject({ kind: "nearCheapest", reason: "delivery" });
  });
});
