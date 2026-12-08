// The call engine's order logic (ARCHITECTURE §6.2, §6.6, §6.7; DECISIONS B4, B5, P1, P2, C3, C5, R2, R4, R15).
// It moves an order sweeping → haggling → matching → ready, freezes the ranking, and makes sure every call
// reaches a final status (per-call deadlines and a watchdog instead of one round timer). The decisions are
// the pure brain in lib/ (pricing, haggle); this file only reads rows, asks it, and writes the answer.
//
// Staleness (B4): every job carries (orderId, roundSeq). A job acts only while the order's roundSeq is the
// call's and the order is still in a status where that call's round can matter (`roundOpen`), so a
// restart (roundSeq bump), "सब कॉल रोकिए" or an undo makes every pending job a no-op.
import { v } from "convex/values";
import { CALLS, type City } from "../lib/config";
import { nextCall, type HaggleCall, type HaggleState } from "../lib/haggle";
import {
  comparableFlags,
  marketRates,
  marketVerdicts,
  ownCitable,
  pickWinner,
  rankStanding,
  sortFlags,
  standingQuotes,
  type Contender,
  type MarketQuote,
  type PricingContext,
  type QuoteFacts,
} from "../lib/pricing";
import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import { internalMutation, type MutationCtx, type QueryCtx } from "./_generated/server";
import { kickWaitingDials } from "./lib/liveCalls";
import { dialPool } from "./pools";
import { PACES, type SimPaceKey } from "./sim/script";

type Ctx = QueryCtx | MutationCtx;
type CallStatus = Doc<"calls">["status"];
type OrderStatus = Doc<"orders">["status"];

// ── Settings ───────────────────────────────────────────────────────────────────────────

/** SIM_PACE: demo (whole flow about a minute, the default) or realistic (2–4 minutes). */
export function simPace(): SimPaceKey {
  return process.env.SIM_PACE === "realistic" ? "realistic" : "demo";
}

/** SIM_EXTRACT: groundtruth (default; no LLM) or llm (exercise the real extractor). */
export function simExtract(): "groundtruth" | "llm" {
  return process.env.SIM_EXTRACT === "llm" ? "llm" : "groundtruth";
}

/**
 * UNDO_WINDOW_SEC: an optional wait (0–600 s) between "confirm" and the confirm call. Default 0: the call to the
 * chosen dealer starts the moment the contractor confirms (R50; the founders, 8 Dec 2026: a 120 s wait before
 * the dealer is called "should not be there").
 */
export function undoWindowMs(): number {
  const raw = process.env.UNDO_WINDOW_SEC?.trim();
  const sec = Number(raw);
  return raw !== undefined && raw !== "" && Number.isInteger(sec) && sec >= 0 && sec <= 600 ? sec * 1000 : 0;
}

/** A completed call's extraction must finish by then, or the watchdog marks it failed ("रेट समझ नहीं आया"). */
export const EXTRACT_DEADLINE_MS = 5 * 60_000;
/** A sim call is closed by the watchdog this long after its script should have ended (B5: call_terminate + 30 s). */
export const SIM_GRACE_MS = 30_000;
/** The most dealers one sweep calls (the Choose screen offers 4–6, R13). */
export const MAX_SWEEP_DEALERS = 8;

// ── Status helpers ─────────────────────────────────────────────────────────────────────

const FINAL: ReadonlySet<CallStatus> = new Set(["completed", "no_answer", "busy", "failed", "cancelled"]);
export const isFinal = (s: CallStatus) => FINAL.has(s);
const SWEEP_STATUSES: ReadonlySet<OrderStatus> = new Set(["sweeping", "haggling", "matching"]);
export const isSweeping = (s: OrderStatus) => SWEEP_STATUSES.has(s);

/**
 * Whether a job for this call may still act on its order (B4). A follow-up call (R28) acts only while the order
 * is ready: placing it (or anything else that moves it on) makes every pending job of that call a no-op.
 */
export function roundOpen(order: Doc<"orders">, call: Doc<"calls">): boolean {
  if (order.roundSeq !== call.roundSeq) return false;
  if (call.followUpOf !== undefined) return order.status === "ready";
  return call.round === "confirm" ? order.status === "placing" : SWEEP_STATUSES.has(order.status);
}

/**
 * A call is settled when it reached a final status, its extraction (if it completed) is over, and no retry of
 * it is scheduled (live only: a no-answer or callback retry keeps the round waiting, at most 30 minutes, R15).
 */
export const settled = (c: Doc<"calls">) =>
  isFinal(c.status) && (c.status !== "completed" || c.extract === "done" || c.extract === "failed") && c.retryAt === undefined;

// ── Reading an order's round ───────────────────────────────────────────────────────────

export async function roundCalls(ctx: Ctx, order: Doc<"orders">): Promise<Doc<"calls">[]> {
  const all = await ctx.db
    .query("calls")
    .withIndex("by_order", (q) => q.eq("orderId", order._id))
    .collect();
  return all.filter((c) => c.roundSeq === order.roundSeq);
}

/** The quotes from this round's calls, oldest first, without the ones a follow-up replaced (R28). */
export async function roundQuotes(ctx: Ctx, order: Doc<"orders">, calls: Doc<"calls">[]): Promise<Doc<"quotes">[]> {
  const ids = new Set<string>(calls.map((c) => c._id));
  const all = await ctx.db
    .query("quotes")
    .withIndex("by_order", (q) => q.eq("orderId", order._id))
    .collect();
  return all.filter((q) => ids.has(q.callId) && q.supersededBy === undefined);
}

export function contender(q: Doc<"quotes">): Contender {
  return {
    quoteId: q._id,
    dealerId: q.dealerId,
    round: q.round,
    total: q.landed.total,
    creditDays: q.creditDays,
    deliveryBy: q.deliveryBy,
    comparable: q.comparable,
    citable: q.citable,
  };
}

/** A stored quote back as facts, so a haggle can inherit from it (§6.6 2a) and a persona can react to it. */
export function factsFromQuote(q: Doc<"quotes">): QuoteFacts {
  const f: QuoteFacts = {
    round: q.round,
    lines: q.lines.map((l) => ({ ...l })),
    ratesSaidThisCall: q.lines.map((l) => l.orderItemId),
    lumpSumSaidThisCall: false,
    billType: q.billType,
    weightBasis: q.weightBasis,
    confidence: q.confidence,
    readBackConfirmed: q.readBackConfirmed,
    ratesInTranscript: !q.flags.includes("rate_not_in_transcript"),
  };
  if (q.lumpSumTotal !== undefined) {
    f.lumpSumTotal = q.lumpSumTotal;
    if (q.lumpSumIncludes !== undefined) f.lumpSumIncludes = q.lumpSumIncludes.filter((p): p is "gst" | "delivery" | "unloading" => ["gst", "delivery", "unloading"].includes(p));
    f.lumpSumScope = "order";
  }
  if (q.deliveryCharge !== undefined) f.deliveryCharge = q.deliveryCharge;
  if (q.unloadingCharge !== undefined) f.unloadingCharge = q.unloadingCharge;
  if (q.deliveryBy !== undefined) f.deliveryBy = q.deliveryBy;
  if (q.creditDays !== undefined) f.creditDays = q.creditDays;
  if (q.discountPct !== undefined) f.discountPct = q.discountPct;
  return f;
}

/** The same dealer's latest quote in this round from before `call` was placed (what a haggle inherits). */
export async function earlierQuote(ctx: Ctx, order: Doc<"orders">, call: Doc<"calls">): Promise<Doc<"quotes"> | null> {
  const quotes = await roundQuotes(ctx, order, await roundCalls(ctx, order));
  const mine = quotes.filter((q) => q.dealerId === call.dealerId && q.callId !== call._id && q._creationTime < call._creationTime);
  return mine[mine.length - 1] ?? null;
}

/** The order's city: its site's, else the contractor's default site's (one city today). */
export async function orderCity(ctx: Ctx, order: Doc<"orders">): Promise<City> {
  const site = order.siteId === undefined ? null : await ctx.db.get(order.siteId);
  if (site !== null) return site.city as City;
  if (order.contractorId !== undefined) {
    const sites = await ctx.db
      .query("sites")
      .withIndex("by_contractor", (q) => q.eq("contractorId", order.contractorId!))
      .collect();
    const def = sites.find((s) => s.isDefault) ?? sites[0];
    if (def !== undefined) return def.city as City;
  }
  return "Jaipur";
}

/** Pricing context for an order (§9). No price bands (R52): the market check runs over the order's quotes (applyMarket). */
export async function pricingContext(ctx: Ctx, order: Doc<"orders">): Promise<PricingContext> {
  const city = await orderCity(ctx, order);
  return { items: order.items, city, wantsCredit: (order.creditDaysWanted ?? 0) > 0 };
}

/**
 * The market check over this round's quotes (R52, lib/pricing.ts marketVerdicts): every quote is judged against the
 * other dealers' latest quotes. A quote more than 20% below them gets `below_market` (can't win plainly, never
 * cited); a quote is citable only when it is citable on its own AND the market says "ok". Stored on the rows, so the
 * haggle and match steps, the dial-time check in convex/bolna.ts and the screens all read the same answer. Runs
 * before every decision (advanceOrder, rankResult); idempotent: rows already right are not written.
 * Returns the quotes as they now are, in the same order.
 */
export async function applyMarket(ctx: MutationCtx, order: Doc<"orders">, quotes: Doc<"quotes">[]): Promise<Doc<"quotes">[]> {
  const judged = quotes.filter((q) => q.round !== "confirm");
  if (judged.length === 0) return quotes;
  const wantsCredit = (order.creditDaysWanted ?? 0) > 0;
  const asMarket = (q: Doc<"quotes">): MarketQuote => ({
    quoteId: q._id,
    dealerId: q.dealerId,
    rates: q.totalSource === "stated" ? {} : marketRates(order.items, q.lines, wantsCredit),
    stated: q.totalSource === "stated",
    total: q.landed.total,
    comparable: comparableFlags(q.flags.filter((f) => f !== "below_market")),
    heard: !q.flags.includes("rate_not_in_transcript"),
  });
  // The market now: each dealer's latest quote (quotes come oldest first).
  const latest = new Map<string, Doc<"quotes">>();
  for (const q of judged) latest.set(q.dealerId, q);
  // R57: items of the same kind in one quote check each other ("UltraTech PPC 25, Ambuja PPC 425").
  const kinds = Object.fromEntries(
    order.items.map((i) => [i.id, i.material === "cement" ? `cement:${i.cementType ?? ""}` : `steel:${i.diameterMm ?? ""}:${i.grade ?? ""}`]),
  );
  const verdicts = marketVerdicts(judged.map(asMarket), [...latest.values()].map(asMarket), kinds);
  const out: Doc<"quotes">[] = [];
  for (const q of quotes) {
    const verdict = verdicts.get(q._id);
    if (verdict === undefined) {
      out.push(q);
      continue;
    }
    const base = q.flags.filter((f) => f !== "below_market");
    const flags = verdict === "below" ? sortFlags([...base, "below_market"]) : base;
    const flagsChanged = flags.length !== q.flags.length;
    const comparable = flagsChanged ? comparableFlags(flags) : q.comparable;
    const citable = comparable && verdict === "ok" && ownCitable(base, q.readBackConfirmed, q.confidence);
    if (!flagsChanged && citable === q.citable) {
      out.push(q);
      continue;
    }
    await ctx.db.patch(q._id, { flags, comparable, citable });
    out.push({ ...q, flags, comparable, citable });
  }
  return out;
}

// ── Writing calls ──────────────────────────────────────────────────────────────────────

export interface NewCall {
  dealerId: Id<"dealers">;
  round: Doc<"calls">["round"];
  citedQuoteId?: Id<"quotes">;
  confirmQuoteId?: Id<"quotes">;
  /** R28: a quote-round follow-up of this quote, asking only these gap keys (lib/followUp.ts). */
  followUp?: { quoteId: Id<"quotes">; ask: string[] };
  /** Sim: when the call starts (stagger). */
  delayMs: number;
}

/**
 * Creates a queued call row in the order's current round and starts it: sim calls get `sim.runCall`; live
 * calls get a dial job (convex/bolna.ts dialJob), which goes through internal.calls.claimDial before anything
 * reaches Bolna, and the watchdog cancels them at their 10-minute queue deadline if no slot frees (R2).
 * Every retry is a new row, attempt + 1 (R4).
 */
export async function createCall(ctx: MutationCtx, order: Doc<"orders">, c: NewCall): Promise<Id<"calls">> {
  const now = Date.now();
  const prior = (await roundCalls(ctx, order)).filter((x) => x.dealerId === c.dealerId && x.round === c.round).length;
  const deadlineAt = now + CALLS.queueDeadlineMs;
  // A dealer who opted out is never called again (S2, R15): the call is recorded as cancelled at once and
  // the round moves on without it.
  const dealer = await ctx.db.get(c.dealerId);
  if (dealer === null || dealer.consent === "opted_out") {
    const callId = await ctx.db.insert("calls", {
      orderId: order._id,
      dealerId: c.dealerId,
      round: c.round,
      mode: order.mode,
      attempt: prior + 1,
      roundSeq: order.roundSeq,
      status: "cancelled",
      statusRank: 10,
      cancelReason: "opted_out",
      endedAt: now,
      deadlineAt,
      extract: "pending",
      extractAttempts: 0,
      ...(c.citedQuoteId === undefined ? {} : { citedQuoteId: c.citedQuoteId }),
      ...(c.confirmQuoteId === undefined ? {} : { confirmQuoteId: c.confirmQuoteId }),
      ...(c.followUp === undefined ? {} : { followUpOf: c.followUp.quoteId, followUpAsk: c.followUp.ask }),
    });
    if (c.round !== "confirm" && c.followUp === undefined) await ctx.scheduler.runAfter(0, internal.engine.advance, { orderId: order._id });
    return callId;
  }
  const callId = await ctx.db.insert("calls", {
    orderId: order._id,
    dealerId: c.dealerId,
    round: c.round,
    mode: order.mode,
    attempt: prior + 1,
    roundSeq: order.roundSeq,
    status: "queued",
    statusRank: 0,
    deadlineAt,
    extract: "pending",
    extractAttempts: 0,
    ...(c.citedQuoteId === undefined ? {} : { citedQuoteId: c.citedQuoteId }),
    ...(c.confirmQuoteId === undefined ? {} : { confirmQuoteId: c.confirmQuoteId }),
    ...(c.followUp === undefined ? {} : { followUpOf: c.followUp.quoteId, followUpAsk: c.followUp.ask }),
  });
  if (order.mode === "sim") await ctx.scheduler.runAfter(c.delayMs, internal.sim.runCall, { callId, roundSeq: order.roundSeq });
  else await dialPool.enqueueAction(ctx, internal.bolna.dialJob, { callId, backstop: true });
  await ctx.scheduler.runAt(deadlineAt, internal.engine.watchdog, { callId });
  return callId;
}

/**
 * Ends a call now with a final status. A sim call's script was written ahead of time, so the lines that
 * haven't "happened" yet are deleted and a status event marks the end; lastCaption and the checklist
 * keep only what was said.
 */
export async function closeCall(
  ctx: MutationCtx,
  call: Doc<"calls">,
  status: "cancelled" | "failed",
  extra: { cancelReason?: Doc<"calls">["cancelReason"]; terminationReason?: string } = {},
): Promise<void> {
  const now = Date.now();
  const patch: Partial<Doc<"calls">> = { status, statusRank: 10, endedAt: now, ...extra };
  if (call.mode === "sim") {
    const events = await ctx.db
      .query("callEvents")
      .withIndex("by_call", (q) => q.eq("callId", call._id))
      .collect();
    const slots = { rate: false, gst: false, delivery: false, credit: false };
    let lastCaption: string | undefined;
    for (const e of events) {
      if (e.atMs > now) {
        await ctx.db.delete(e._id);
        continue;
      }
      if (e.kind === "caption") lastCaption = e.text;
      if (e.kind === "note" && e.text.startsWith("slot:")) {
        const s = e.text.slice(5);
        if (s === "rate" || s === "gst" || s === "delivery" || s === "credit") slots[s] = true;
      }
    }
    await ctx.db.insert("callEvents", { callId: call._id, orderId: call.orderId, kind: "status", text: status, atMs: now });
    patch.slots = slots;
    if (lastCaption !== undefined) patch.lastCaption = lastCaption;
  }
  await ctx.db.patch(call._id, patch);
}

// ── Moving the order on ────────────────────────────────────────────────────────────────

/** Outlier rule over the standing offers (R17): a comparable offer that rankStanding sets aside isn't comparable. */
function withOutliers(contenders: Contender[]): Contender[] {
  const standing = new Set(standingQuotes(contenders).map((c) => c.quoteId));
  const kept = new Set(rankStanding(standingQuotes(contenders)).map((c) => c.quoteId));
  return contenders.map((c) => (c.comparable && standing.has(c.quoteId) && !kept.has(c.quoteId) ? { ...c, comparable: false, citable: false } : c));
}

/**
 * Called whenever a call of a sweeping order settles. Moves the round on (§6.2 item 5, §6.6):
 * - sweeping: once 3 citable quotes are in or every quote call has settled; queued calls are stopped;
 * - haggling: once the haggle call settled, the next step of lib/haggle.ts;
 * - matching: once the regular dealer's call settled, the ranking is frozen at ready.
 */
export async function advanceOrder(ctx: MutationCtx, orderId: Id<"orders">): Promise<void> {
  const order = await ctx.db.get(orderId);
  if (order === null || !isSweeping(order.status)) return;
  const calls = await roundCalls(ctx, order);
  const quotes = await applyMarket(ctx, order, await roundQuotes(ctx, order, calls));

  // Stopped by the contractor: no next round; freeze once every completed call has been read.
  if (order.stopRequested === true) {
    if (calls.some(reading)) return;
    await freezeReady(ctx, order, quotes);
    return;
  }

  if (order.status === "sweeping") {
    const quoteCalls = calls.filter((c) => c.round === "quote");
    const citableDealers = new Set(quotes.filter((q) => q.round === "quote" && q.citable).map((q) => q.dealerId)).size;
    if (citableDealers < 3 && !quoteCalls.every(settled)) return;
    for (const c of quoteCalls) if (c.status === "queued") await closeCall(ctx, c, "cancelled", { cancelReason: "round_closed" });
    await step(ctx, order, calls, quotes);
    return;
  }
  if (order.status === "haggling") {
    if (calls.some((c) => c.round === "haggle" && !settled(c))) return;
    await step(ctx, order, calls, quotes);
    return;
  }
  // matching: the held regular dealer has no quote-round call, so any call to him is the match step
  // (a match call, or a quote call when nothing was citable).
  if (calls.some((c) => c.dealerId === order.matchDealerId && !settled(c))) return;
  await freezeReady(ctx, order, quotes);
}

/** Asks lib/haggle.ts what comes next and starts it. */
async function step(ctx: MutationCtx, order: Doc<"orders">, calls: Doc<"calls">[], quotes: Doc<"quotes">[]): Promise<void> {
  const all = quotes.map(contender);
  const quoteRound = withOutliers(all.filter((c) => c.round === "quote"));
  // A haggle result gets the same outlier rule over every standing offer before it may be cited (R17): a
  // drop more than 15% from the median is never quoted to the next dealer.
  const checked = new Map(withOutliers(all).map((c) => [c.quoteId, c]));
  const byCall = new Map<string, Doc<"quotes">>(quotes.map((q) => [q.callId, q]));
  const haggles: HaggleCall[] = calls
    .filter((c) => c.round === "haggle")
    .map((c) => {
      const q = byCall.get(c._id);
      return { dealerId: c.dealerId, citedQuoteId: c.citedQuoteId ?? "", result: !settled(c) ? undefined : q === undefined ? null : (checked.get(q._id) ?? contender(q)) };
    });
  const state: HaggleState = {
    quoteRound,
    haggles,
    heldRegularDealerId: order.matchDealerId,
    matchPlaced: order.matchDealerId !== undefined && calls.some((c) => c.dealerId === order.matchDealerId),
  };
  const citableCount = new Set(quoteRound.filter((c) => c.citable && c.comparable).map((c) => c.dealerId)).size;
  const skipped = haggles.length === 0 && citableCount < 2 ? { haggleSkipped: true } : {};
  const delayMs = PACES[simPace()].nextCallDelayMs;
  const next = nextCall(state);
  switch (next.kind) {
    case "wait":
      return;
    case "haggle":
      if (order.status !== "haggling") await ctx.db.patch(order._id, { status: "haggling" });
      await createCall(ctx, order, { dealerId: next.dealerId as Id<"dealers">, round: "haggle", citedQuoteId: next.cite.quoteId as Id<"quotes">, delayMs });
      return;
    case "match":
      await ctx.db.patch(order._id, { status: "matching", ...skipped });
      // With no citable total it is a normal quote call (§6.6 item 3, CALL_SCRIPT Agent 3).
      await createCall(ctx, order, {
        dealerId: next.dealerId as Id<"dealers">,
        round: next.cite === null ? "quote" : "match",
        citedQuoteId: next.cite === null ? undefined : (next.cite.quoteId as Id<"quotes">),
        delayMs,
      });
      return;
    case "done":
      if (Object.keys(skipped).length > 0) await ctx.db.patch(order._id, skipped);
      await freezeReady(ctx, (await ctx.db.get(order._id))!, quotes);
      return;
  }
}

/**
 * The result over these quotes (§6.6 item 4): each dealer's standing offer, the outlier rule over all of them
 * (marked on the quote rows), the ranking by total and the winner by pickWinner with the order's credit wish,
 * leaving out offers set aside after a confirm call (C5). freezeReady uses it at ready; a follow-up (R28) uses
 * it again when a merged quote lands, so both rank the same way.
 */
export async function rankResult(
  ctx: MutationCtx,
  order: Doc<"orders">,
  quotes: Doc<"quotes">[],
): Promise<{ ranking: Id<"quotes">[]; winningQuoteId: Id<"quotes"> | undefined }> {
  quotes = await applyMarket(ctx, order, quotes);
  const contenders = quotes.map(contender);
  const standing = standingQuotes(contenders);
  const ranked = rankStanding(standing);
  const kept = new Set(ranked.map((c) => c.quoteId));
  for (const s of standing) {
    if (!s.comparable || kept.has(s.quoteId)) continue;
    const q = quotes.find((x) => x._id === s.quoteId)!;
    await ctx.db.patch(q._id, { flags: q.flags.includes("outlier") ? q.flags : [...q.flags, "outlier"], comparable: false, citable: false });
  }
  const setAside = new Set<string>(order.termsChangedQuoteIds ?? []);
  const winner = pickWinner(
    ranked.filter((c) => !setAside.has(c.quoteId)),
    { wantsCredit: (order.creditDaysWanted ?? 0) > 0 },
  );
  return {
    ranking: ranked.map((c) => c.quoteId as Id<"quotes">),
    winningQuoteId: winner === null ? undefined : (winner.quoteId as Id<"quotes">),
  };
}

/**
 * Freezes the result (§6.6 item 4) and sets ready. Late results after this never change the ranking (§6.3);
 * only a follow-up the contractor starts from Result does (R28, convex/followUp.ts).
 */
export async function freezeReady(ctx: MutationCtx, order: Doc<"orders">, quotes: Doc<"quotes">[]): Promise<void> {
  const result = await rankResult(ctx, order, quotes);
  await ctx.db.patch(order._id, { status: "ready", ranking: result.ranking, winningQuoteId: result.winningQuoteId, stopRequested: undefined });
}

/**
 * The offer being placed fell through (C5): the dealer changed terms or declined on the confirm call, opted
 * out, or couldn't be reached and the contractor chose to move on. That offer is set aside for good and the
 * order is back at ready with the runner-up from the frozen ranking (pickWinner without it) offered.
 * No-op unless the order is placing that very offer.
 */
export async function setAsidePlaced(
  ctx: MutationCtx,
  order: Doc<"orders">,
  quoteId: Id<"quotes">,
  reason: NonNullable<Doc<"orders">["setAsideReason"]>,
): Promise<boolean> {
  if (order.status !== "placing" || order.placedQuoteId !== quoteId) return false;
  const setAside = [...(order.termsChangedQuoteIds ?? [])];
  if (!setAside.includes(quoteId)) setAside.push(quoteId);
  const ranked = (await Promise.all((order.ranking ?? []).map((id) => ctx.db.get(id))))
    .filter((q): q is Doc<"quotes"> => q !== null && !setAside.includes(q._id))
    .map(contender);
  const runnerUp = pickWinner(ranked, { wantsCredit: (order.creditDaysWanted ?? 0) > 0 });
  await ctx.db.patch(order._id, {
    status: "ready",
    termsChangedQuoteIds: setAside,
    setAsideReason: reason,
    winningQuoteId: runnerUp === null ? undefined : (runnerUp.quoteId as Id<"quotes">),
    placedQuoteId: undefined,
    placeJobId: undefined,
    undoUntil: undefined,
  });
  return true;
}

/**
 * After a call settles: sweep calls move the round on; a confirm call that didn't connect leaves the order
 * placing (R15); a follow-up (R28) only leaves the order's running list (its answers, if any, were merged by
 * convex/followUp.ts before this).
 */
export async function afterCallSettled(ctx: MutationCtx, call: Doc<"calls">): Promise<void> {
  if (call.followUpOf !== undefined) {
    await clearFollowUp(ctx, call);
    return;
  }
  if (call.round !== "confirm") await advanceOrder(ctx, call.orderId);
}

/** Takes a follow-up call off its order's running list (R28). Idempotent; runs whatever the order's status. */
export async function clearFollowUp(ctx: MutationCtx, call: Pick<Doc<"calls">, "_id" | "orderId">): Promise<void> {
  const order = await ctx.db.get(call.orderId);
  const running = order?.followUpsRunning;
  if (order === null || running === undefined || !running.some((f) => f.callId === call._id)) return;
  const rest = running.filter((f) => f.callId !== call._id);
  await ctx.db.patch(order._id, { followUpsRunning: rest.length > 0 ? rest : undefined });
}

/** A completed call whose words are still being read: its quote must count before the result freezes. */
const reading = (c: Doc<"calls">) => c.status === "completed" && c.extract !== "done" && c.extract !== "failed";

/**
 * Ends the sweep with what we have (§6.2 item 6, "सब कॉल रोकिए"). No call starts from here on: calls not yet
 * dialled are cancelled (stopped), and no retry or next round is started. Two cases wait (audit, 2 Dec 2026):
 * - a call that ended seconds ago and is still being read: its quote counts, so the order freezes when that
 *   extraction settles (`stopRequested`, advanceOrder), at most the extraction deadline later;
 * - a live call Bolna already has (R42): it is marked `stopRequestedAt` and stopped at Bolna. A call still queued
 *   there is cancelled; an answered Quote or Haggle call gets the stop event, so its agent says the stop line and
 *   hangs up within seconds; a ringing call gets the event once it is answered. Until Bolna reports the end it keeps
 *   its status, and so its live slot; the round is over for it, and R34 still keeps what was said. (An answered
 *   Match call can't be stopped yet: it ends with its own goodbye.)
 */
export async function stopOrder(ctx: MutationCtx, order: Doc<"orders">): Promise<boolean> {
  if (!isSweeping(order.status) || order.stopRequested === true) return false;
  const calls = await roundCalls(ctx, order);
  let freed = false;
  for (const c of calls) {
    if (isFinal(c.status)) {
      // A scheduled retry of an unanswered call never starts after a stop.
      if (c.retryAt !== undefined) await ctx.db.patch(c._id, { retryAt: undefined });
      continue;
    }
    if (c.mode === "live" && c.status !== "queued") {
      // R42: Bolna has this call. Its stop cancels it if still queued there; an answered Quote or Haggle call gets
      // the stop event and hangs up after the agent's stop line; a call still ringing gets the event once answered.
      await ctx.db.patch(c._id, { stopRequestedAt: Date.now() });
      if (c.providerExecutionId !== undefined) await ctx.scheduler.runAfter(0, internal.bolna.stopCall, { executionId: c.providerExecutionId });
      continue;
    }
    await closeCall(ctx, c, "cancelled", { cancelReason: "stopped" });
    if (c.mode === "live") freed = true;
  }
  const now = await roundCalls(ctx, order);
  if (now.some(reading)) {
    await ctx.db.patch(order._id, { stopRequested: true });
  } else {
    await freezeReady(ctx, order, await roundQuotes(ctx, order, now));
  }
  if (freed) await kickWaitingDials(ctx);
  return true;
}

// ── The watchdog (B5, R15) ─────────────────────────────────────────────────────────────

/**
 * Runs at a call's deadline. Whoever moves `deadlineAt` schedules a new run, so an early run does
 * nothing. A queued call past its deadline is cancelled (queue_timeout, or round_closed when its round
 * is over); a sim call still running is failed; a completed call whose extraction never finished is
 * marked extract failed. A live call past claimDial goes to convex/bolna.ts watchdog, which polls Bolna
 * first (and looks the dial up in the agent's executions when it has no execution id, R15).
 */
export const watchdog = internalMutation({
  args: { callId: v.id("calls") },
  handler: async (ctx, { callId }) => {
    const call = await ctx.db.get(callId);
    if (call === null || Date.now() < call.deadlineAt) return;
    const order = await ctx.db.get(call.orderId);
    const open = order !== null && roundOpen(order, call);
    if (call.status === "queued") {
      await closeCall(ctx, call, "cancelled", { cancelReason: open ? "queue_timeout" : "round_closed" });
    } else if (!isFinal(call.status)) {
      if (call.mode !== "sim") {
        await ctx.scheduler.runAfter(0, internal.bolna.watchdog, { callId });
        return;
      }
      if (open) await closeCall(ctx, call, "failed", { terminationReason: "sim_watchdog" });
      else await closeCall(ctx, call, "cancelled", { cancelReason: "round_closed" });
    } else if (call.status === "completed" && (call.extract === "pending" || call.extract === "running")) {
      // A provisional outcome from report_quote isn't confirmed without extraction; an opt-out stands (R15).
      await ctx.db.patch(call._id, { extract: "failed", outcome: call.outcome === "opted_out" ? "opted_out" : undefined });
    } else {
      return;
    }
    if (open) await afterCallSettled(ctx, call);
  },
});

/** advance as a job (for retries and tests); every caller inside a mutation uses advanceOrder directly. */
export const advance = internalMutation({
  args: { orderId: v.id("orders") },
  handler: async (ctx, { orderId }) => {
    await advanceOrder(ctx, orderId);
  },
});
