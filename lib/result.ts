// The result of an order (DESIGN §12.7, ARCHITECTURE §6.6 item 4, §6.8), from its priced quotes. Pure:
// it reuses lib/pricing.ts for everything (standing offers, the outlier rule, the winner, the savings), so
// the screen only renders. When the engine froze a winner (order.winningQuoteId), that one is the winner;
// when it froze a ranking (order.ranking), that ranking is used as is, so the outlier rule never runs twice.
import type { DeliverBy, Flag, Round } from "./domain";
import { computeSavings, pickWinner, placeableWithCheck, rankStanding, standingQuotes, type Contender, type Savings } from "./pricing";

export interface ResultQuote {
  _id: string;
  dealerId: string;
  round: Round;
  /** Landed total, paise. */
  total: number;
  comparable: boolean;
  citable: boolean;
  flags: Flag[];
  /** Match quote: his first total, computed in code from what he said before any citation (R1). */
  firstTotal?: number;
  /** Whether that first rate was itself comparable (R17). Absent = treat as comparable. */
  firstComparable?: boolean;
  creditDays?: number;
  deliveryBy?: DeliverBy;
  /** R28: a follow-up replaced this quote; it is history only and never ranks. */
  supersededBy?: string;
}

export interface ResultInput {
  quotes: ResultQuote[];
  regularDealerId: string | null;
  wantsCredit: boolean;
  winningQuoteId?: string;
  /** The engine's frozen ranking (order.ranking, cheapest first), once the order is ready. */
  ranking?: string[];
  /** Offers set aside after a confirm call (order.termsChangedQuoteIds): never offered again. */
  setAside?: string[];
}

/**
 * R50: one dealer's offer as Result lists it. `ranked`: comparable, in the ranking; `check`: can't win until
 * something is checked (its flags say what); `setAside`: the confirm call didn't go through (terms changed, a no,
 * not reached). `placeable`: whether the contractor may confirm it (a `check` offer only with the confirm call as
 * the check, and never one with an unpriced item or short stock).
 */
export interface Offer {
  quote: ResultQuote;
  kind: "ranked" | "check" | "setAside";
  winner: boolean;
  placeable: boolean;
}

export interface ResultView {
  winner: ResultQuote | null;
  /** Standing comparable offers, cheapest first (the comparison table). */
  ranked: ResultQuote[];
  /** Standing offers that can't win ("जाँच बाकी, जीत नहीं सकता"). */
  notComparable: ResultQuote[];
  savings: Savings | null;
  /** The regular dealer's card, when he was called. */
  regular: { dealerId: string; first: number | null; final: number | null; won: boolean } | null;
  /** Exactly one comparable offer came in: an honest result, no comparison (DESIGN §12.7). */
  onlyOne: boolean;
  /** R50: every dealer's offer: the ranked ones (cheapest first), then those needing a check (cheapest first), then the set-aside ones. */
  offers: Offer[];
}

const ROUND_ORDER: Record<Round, number> = { quote: 0, haggle: 1, match: 2, confirm: 3 };

export function buildResult(input: ResultInput): ResultView {
  const ordered = [...input.quotes].filter((q) => q.round !== "confirm" && q.supersededBy === undefined).sort((a, b) => ROUND_ORDER[a.round] - ROUND_ORDER[b.round]);
  const byId = new Map(ordered.map((q) => [q._id, q]));
  const contenders: Contender[] = ordered.map((q) => ({
    quoteId: q._id,
    dealerId: q.dealerId,
    round: q.round,
    total: q.total,
    creditDays: q.creditDays,
    deliveryBy: q.deliveryBy,
    comparable: q.comparable,
    citable: q.citable,
  }));
  const setAside = new Set(input.setAside ?? []);
  const standing = standingQuotes(contenders);
  const byContender = new Map(contenders.map((c) => [c.quoteId, c]));
  const ranked = (
    input.ranking ? input.ranking.map((id) => byContender.get(id)).filter((c): c is Contender => c !== undefined) : rankStanding(standing)
  ).filter((c) => !setAside.has(c.quoteId));
  const rankedDealers = new Set(ranked.map((c) => c.dealerId));
  const frozen = input.winningQuoteId ? ranked.find((c) => c.quoteId === input.winningQuoteId) : undefined;
  // R50: an offer placed after a check isn't in the ranking; once placed (share, Placed) it is still the one chosen.
  const chosenOutside =
    input.winningQuoteId && frozen === undefined && !setAside.has(input.winningQuoteId) ? contenders.find((c) => c.quoteId === input.winningQuoteId) : undefined;
  const winnerC = frozen ?? chosenOutside ?? pickWinner(ranked, { wantsCredit: input.wantsCredit });

  const regularQuotes = input.regularDealerId ? ordered.filter((q) => q.dealerId === input.regularDealerId) : [];
  const match = regularQuotes.find((q) => q.round === "match");
  const askFirst = regularQuotes.find((q) => q.round === "quote" && q.comparable);
  const regularStanding = input.regularDealerId ? ranked.find((c) => c.dealerId === input.regularDealerId) : undefined;

  // No saving is claimed for an offer that was never comparable (R50): its total was checked only on the confirm call.
  const savings = winnerC && winnerC.comparable
    ? computeSavings({
        winner: winnerC,
        cheapestTotal: ranked[0]?.total ?? winnerC.total,
        quoteRoundComparableTotals: ordered.filter((q) => q.round === "quote" && q.comparable).map((q) => q.total),
        regular:
          input.regularDealerId && regularQuotes.length > 0
            ? {
                dealerId: input.regularDealerId,
                firstTotal: match?.firstTotal,
                firstComparable: match?.firstTotal !== undefined ? (match.firstComparable ?? true) : undefined,
                askFirstComparableTotal: askFirst?.total,
                finalTotal: regularStanding?.total,
              }
            : undefined,
      })
    : null;

  const notComparable = standing.filter((c) => !rankedDealers.has(c.dealerId) && !setAside.has(c.quoteId)).map((c) => byId.get(c.quoteId)!);
  const setAsideQuotes = (input.setAside ?? []).map((id) => byId.get(id)).filter((q): q is ResultQuote => q !== undefined);
  const offers: Offer[] = [
    ...ranked.map((c) => ({ quote: byId.get(c.quoteId)!, kind: "ranked" as const, winner: c.quoteId === winnerC?.quoteId, placeable: true })),
    ...[...notComparable].sort((a, b) => a.total - b.total).map((q) => ({ quote: q, kind: "check" as const, winner: false, placeable: placeableWithCheck(q.flags) })),
    ...setAsideQuotes.map((q) => ({ quote: q, kind: "setAside" as const, winner: false, placeable: false })),
  ];

  return {
    winner: winnerC ? (byId.get(winnerC.quoteId) ?? null) : null,
    ranked: ranked.map((c) => byId.get(c.quoteId)!),
    notComparable,
    savings,
    regular:
      input.regularDealerId && regularQuotes.length > 0
        ? {
            dealerId: input.regularDealerId,
            first: match?.firstTotal ?? askFirst?.total ?? null,
            final: regularStanding?.total ?? null,
            won: winnerC?.dealerId === input.regularDealerId,
          }
        : null,
    onlyOne: ranked.length === 1,
    offers,
  };
}
