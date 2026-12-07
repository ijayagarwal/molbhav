// R39 (the founders, 2 Dec 2026: "take all the necessary details in one call and come up with the final
// justification"): a few lines under the winner that say why it wins and what is still open. Built in code from
// figures code already computed (hard rule 4); no LLM, no new numbers. What the winner's dealer left unsaid is
// settled by the confirm call, so no call back is offered for it; only an offer that can't be compared at all
// gets one (FollowUpSection).

export interface DecisionQuote {
  _id: string;
  dealerId: string;
  /** Landed total, paise. */
  total: number;
  creditDays?: number;
}

export type DecisionLine =
  | { kind: "cheapest"; of: number }
  // 8 Dec 2026: the winner can be up to 0.5% dearer when it gives the credit he asked for or delivers sooner
  // (pickWinner); then it is never called the cheapest: how much more, and why.
  | { kind: "nearCheapest"; dealerId: string; morePaise: number; reason: "credit" | "delivery"; days: number }
  | { kind: "only" }
  | { kind: "vsNext"; dealerId: string; lessPaise: number }
  | { kind: "settled" }
  | { kind: "toConfirm"; gaps: { kind: string; itemIds: string[] }[] };

/**
 * `ranked`: the standing comparable offers, cheapest first (the winner among them). `winnerGaps`: what the winner's
 * dealer didn't say or confirm (lib/followUp.ts listGaps); undefined while it loads (the line waits).
 */
export function decisionLines(winner: DecisionQuote | null, ranked: readonly DecisionQuote[], winnerGaps: readonly { kind: string; itemIds: string[] }[] | undefined): DecisionLine[] {
  if (winner === null) return [];
  const lines: DecisionLine[] = [];
  const others = ranked.filter((q) => q._id !== winner._id);
  const cheaper = others.reduce<DecisionQuote | null>((best, q) => (q.total < winner.total && (best === null || q.total < best.total) ? q : best), null);
  if (cheaper !== null) {
    const days = winner.creditDays ?? 0;
    lines.push({ kind: "nearCheapest", dealerId: cheaper.dealerId, morePaise: winner.total - cheaper.total, reason: days > (cheaper.creditDays ?? 0) ? "credit" : "delivery", days });
  } else lines.push(others.length === 0 ? { kind: "only" } : { kind: "cheapest", of: others.length + 1 });
  const next = others.reduce<DecisionQuote | null>((best, q) => (best === null || q.total < best.total ? q : best), null);
  if (next !== null && next.total > winner.total) lines.push({ kind: "vsNext", dealerId: next.dealerId, lessPaise: next.total - winner.total });
  if (winnerGaps !== undefined) lines.push(winnerGaps.length === 0 ? { kind: "settled" } : { kind: "toConfirm", gaps: [...winnerGaps] });
  return lines;
}
