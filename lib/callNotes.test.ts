import { describe, expect, test } from "vitest";
import { groupCallNotes } from "./callNotes";

const call = (id: string, dealerId: string, t: number, extra: Partial<{ status: string; outcome: string; transcript: string; durationSec: number }> = {}) => ({
  _id: id,
  _creationTime: t,
  dealerId,
  status: "completed",
  outcome: "quoted",
  transcript: "assistant: नमस्ते जी\nuser: जी",
  ...extra,
});

describe("groupCallNotes (R34, R43)", () => {
  test("one group per dealer, each dealer's calls oldest first", () => {
    const groups = groupCallNotes([call("c3", "B", 30), call("c1", "A", 10), call("c4", "A", 40), call("c2", "B", 20)]);
    expect(groups.map((g) => [g.dealerId, g.notes.map((n) => n.call._id)])).toEqual([
      ["A", ["c1", "c4"]],
      ["B", ["c2", "c3"]],
    ]);
  });

  test("dealers in the given order come first, in that order; the rest by their first call", () => {
    const calls = [call("a1", "A", 10), call("b1", "B", 20), call("c1", "C", 30), call("d1", "D", 5)];
    expect(groupCallNotes(calls, ["C", "A"]).map((g) => g.dealerId)).toEqual(["C", "A", "D", "B"]);
  });

  test("Placed: the chosen dealer leads with every call, the confirm call last", () => {
    const calls = [
      call("q1", "A", 10),
      call("q2", "W", 11),
      call("h1", "W", 20),
      call("k1", "W", 50, { outcome: "confirmed" }),
      call("h2", "A", 21),
    ];
    const groups = groupCallNotes(calls, ["W", "A"]);
    expect(groups[0]).toMatchObject({ dealerId: "W" });
    expect(groups[0].notes.map((n) => [n.call._id, n.status.key])).toEqual([
      ["q2", "quoted"],
      ["h1", "quoted"],
      ["k1", "confirmed"],
    ]);
    expect(groups[1].notes.map((n) => n.call._id)).toEqual(["q1", "h2"]);
  });

  test("calls still running, or stopped before they rang, are left out; a call stopped mid-talk stays", () => {
    const calls = [
      call("run", "A", 10, { status: "in_progress", outcome: undefined }),
      call("never", "B", 20, { status: "cancelled", outcome: undefined, transcript: "", durationSec: 0 }),
      call("stopped", "C", 30, { status: "cancelled", outcome: undefined, durationSec: 12 }),
      call("noans", "D", 40, { status: "no_answer", outcome: undefined, transcript: "" }),
    ];
    expect(groupCallNotes(calls).map((g) => [g.dealerId, g.notes[0].status.key])).toEqual([
      ["C", "stopped"],
      ["D", "no_answer"],
    ]);
  });

  test("no calls, no groups", () => {
    expect(groupCallNotes([])).toEqual([]);
  });
});
