// R38: after a call, the contractor sees the number of each real dealer that call reached and can call him with
// one tap. Pure: what counts as "reached", and what the result card shows per dealer.
import { parseTurns } from "./transcript";

/** A call reached the dealer when its transcript has at least one line he said (not just our welcome). */
export function dealerSpoke(transcript: string | undefined): boolean {
  return transcript !== undefined && parseTurns(transcript).some((t) => t.speaker === "dealer" && t.text.trim() !== "");
}

/**
 * What the result card shows for one dealer: his number (a real dealer the order's calls reached), or why there
 * is none: a demo dealer is fictional, and a dealer who asked not to be called again keeps his number hidden.
 */
export type DealerContact =
  | { dealerId: string; kind: "number"; phone: string }
  | { dealerId: string; kind: "demo" }
  | { dealerId: string; kind: "opted_out" };

export function contactFor(d: { _id: string; isDemo: boolean; consent: string; phoneE164: string }): DealerContact {
  if (d.isDemo) return { dealerId: d._id, kind: "demo" };
  if (d.consent === "opted_out") return { dealerId: d._id, kind: "opted_out" };
  return { dealerId: d._id, kind: "number", phone: d.phoneE164 };
}
