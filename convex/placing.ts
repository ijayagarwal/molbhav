// Place and confirm (ARCHITECTURE §6.7, DECISIONS C5, R9, R15, R18). Public functions go through the guarded
// builders and the order's ownership check; they return plain values. The confirm call only relays terms
// the contractor approved: if anything differs the dealer gets no deal, the order goes back to ready and
// the runner-up is offered (extract.ts confirmResult).
import { ConvexError, v } from "convex/values";
import { CALLS } from "../lib/config";
import { withinCallHours } from "../lib/ist";
import { placeableWithCheck, standingQuotes } from "../lib/pricing";
import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import { internalMutation, type MutationCtx } from "./_generated/server";
import { contender, createCall, isFinal, roundCalls, setAsidePlaced, undoWindowMs } from "./engine";
import { closeFollowUpsForPlace } from "./followUp";
import { requireOwnedOrder } from "./lib/access";
import { liveEnv } from "./lib/live";
import { userMutation } from "./lib/functions";

/**
 * R50: an offer that can't win, which the contractor chose knowingly on Result ("जाँच के साथ confirm कीजिए"): it must
 * be that dealer's standing offer in this order, not set aside, and price the whole order (placeableWithCheck).
 * The confirm call is the check: it says the full total and needs a clear हाँ; any difference sets it aside (C5).
 */
async function placeableAfterCheck(ctx: MutationCtx, order: Doc<"orders">, quoteId: Id<"quotes">): Promise<boolean> {
  if ((order.termsChangedQuoteIds ?? []).includes(quoteId)) return false;
  const quotes = (await ctx.db.query("quotes").withIndex("by_order", (q) => q.eq("orderId", order._id)).collect()).filter(
    (q) => q.round !== "confirm" && q.supersededBy === undefined,
  );
  const standing = standingQuotes(quotes.map(contender)).find((c) => c.quoteId === quoteId);
  const quote = quotes.find((q) => q._id === quoteId);
  return standing !== undefined && quote !== undefined && placeableWithCheck(quote.flags);
}

/**
 * Places the order with the offer the contractor chose on Result: the winner, or another comparable
 * standing offer from the frozen ranking ("उन्हीं से लीजिए": his own dealer, DESIGN §12.7). Refuses
 * (`winner_changed`) anything else: a quote that can't win, one whose terms changed, or a stale screen. The confirm
 * call to that dealer starts at once (R50). Only when UNDO_WINDOW_SEC is set does it wait that long first, so
 * undoPlace can still cancel it; returns when the window ends (now, without one).
 */
export const place = userMutation({
  args: { orderId: v.id("orders"), expectedQuoteId: v.id("quotes"), withCheck: v.optional(v.boolean()) },
  handler: async (ctx, { orderId, expectedQuoteId, withCheck }): Promise<{ undoUntil: number }> => {
    const order = await requireOwnedOrder(ctx, orderId);
    if (order.status !== "ready") throw new ConvexError({ code: "not_ready", status: order.status });
    const ranked =
      order.winningQuoteId !== undefined &&
      (expectedQuoteId === order.winningQuoteId ||
        ((order.ranking ?? []).includes(expectedQuoteId) && !(order.termsChangedQuoteIds ?? []).includes(expectedQuoteId)));
    // R50: an offer that can't win, only when the contractor chose it knowingly (the screen sends withCheck).
    const choosable = ranked || (withCheck === true && (await placeableAfterCheck(ctx, order, expectedQuoteId)));
    if (!choosable) throw new ConvexError({ code: "winner_changed" });
    // R28: a follow-up call on now must finish first (its answer may change the result); one only queued is dropped.
    if (!(await closeFollowUpsForPlace(ctx, order))) throw new ConvexError({ code: "follow_up_running" });
    // A live confirm call dials through claimDial like every live call. Outside call hours it would be refused
    // and the winner wasted (audit, 2 Dec 2026): refuse here instead, with the hours, and keep the order ready.
    if (order.mode === "live") {
      const env = liveEnv();
      if (!env.trial && !withinCallHours(Date.now(), env.callHours)) {
        throw new ConvexError({ code: "call_hours", start: env.callHours.start, end: env.callHours.end });
      }
    }
    const windowMs = undoWindowMs();
    if (windowMs === 0) {
      const quote = await ctx.db.get(expectedQuoteId);
      if (quote === null || quote.orderId !== order._id) throw new ConvexError({ code: "winner_changed" });
      await ctx.db.patch(order._id, { status: "placing", placeJobId: undefined, undoUntil: undefined, placedQuoteId: expectedQuoteId });
      await createCall(ctx, { ...order, status: "placing", placeJobId: undefined, undoUntil: undefined, placedQuoteId: expectedQuoteId }, { dealerId: quote.dealerId, round: "confirm", confirmQuoteId: expectedQuoteId, delayMs: 0 });
      return { undoUntil: Date.now() };
    }
    const undoUntil = Date.now() + windowMs;
    const placeJobId = await ctx.scheduler.runAt(undoUntil, internal.placing.startConfirm, { orderId, roundSeq: order.roundSeq, quoteId: expectedQuoteId });
    await ctx.db.patch(order._id, { status: "placing", placeJobId, undoUntil, placedQuoteId: expectedQuoteId });
    return { undoUntil };
  },
});

/** A confirm call that really went out: one a guard refused before it rang never uses up the retry (audit, 2 Dec 2026). */
export const dialled = (c: { status: string; startedAt?: number; providerExecutionId?: string }) =>
  !(c.status === "cancelled" && c.startedAt === undefined && c.providerExecutionId === undefined);

/** "रद्द" inside the undo window: no call is made and the order is back at ready. False once the window has passed. */
export const undoPlace = userMutation({
  args: { orderId: v.id("orders") },
  handler: async (ctx, { orderId }): Promise<boolean> => {
    const order = await requireOwnedOrder(ctx, orderId);
    if (order.status !== "placing" || order.placeJobId === undefined) return false;
    await ctx.scheduler.cancel(order.placeJobId as Id<"_scheduled_functions">);
    await ctx.db.patch(order._id, { status: "ready", placeJobId: undefined, undoUntil: undefined, placedQuoteId: undefined });
    return true;
  },
});

/**
 * A confirm call that didn't connect (no answer, busy, failed) or didn't settle anything leaves the order
 * placing ("dealer से बात नहीं हो पाई"); this places one more confirm call to the same dealer. Per order and
 * dealer: the confirm call plus one retry (R15, R18). False when there is nothing to retry.
 */
export const retryConfirm = userMutation({
  args: { orderId: v.id("orders") },
  handler: async (ctx, { orderId }): Promise<boolean> => {
    const order = await requireOwnedOrder(ctx, orderId);
    if (order.status !== "placing" || order.placeJobId !== undefined) return false;
    const confirms = (await roundCalls(ctx, order)).filter((c) => c.round === "confirm");
    const last = confirms[confirms.length - 1];
    if (last === undefined || !isFinal(last.status)) return false;
    if (last.status === "completed" && last.extract !== "done" && last.extract !== "failed") return false;
    // A dealer who said no or opted out is never called again about it (those outcomes already moved the order on).
    if (last.outcome === "confirmed" || last.outcome === "terms_changed" || last.outcome === "declined" || last.outcome === "opted_out") return false;
    if (last.cancelReason === "opted_out" || (await ctx.db.get(last.dealerId))?.consent === "opted_out") return false;
    if (confirms.filter((c) => c.dealerId === last.dealerId && dialled(c)).length >= CALLS.maxConfirmCallsPerOrderPerDealer) return false;
    await createCall(ctx, order, { dealerId: last.dealerId, round: "confirm", confirmQuoteId: last.confirmQuoteId, delayMs: 0 });
    return true;
  },
});

/**
 * The confirm call didn't settle anything (not reached after the retry, or no clear answer) and the contractor
 * moves on: that offer is set aside and the order is back at Result with the next cheapest (C5). Also
 * allowed before the retry is used. False while the undo window or a confirm call is still running.
 */
export const chooseAnother = userMutation({
  args: { orderId: v.id("orders") },
  handler: async (ctx, { orderId }): Promise<boolean> => {
    const order = await requireOwnedOrder(ctx, orderId);
    if (order.status !== "placing" || order.placeJobId !== undefined || order.placedQuoteId === undefined) return false;
    const confirms = (await roundCalls(ctx, order)).filter((c) => c.round === "confirm");
    const last = confirms[confirms.length - 1];
    if (last === undefined || !isFinal(last.status) || last.outcome === "confirmed") return false;
    if (last.status === "completed" && last.extract !== "done" && last.extract !== "failed") return false;
    return await setAsidePlaced(ctx, order, order.placedQuoteId, "not_reached");
  },
});

/** The end of the undo window: the confirm call to the chosen offer's dealer, relaying the approved terms only (C5). */
export const startConfirm = internalMutation({
  args: { orderId: v.id("orders"), roundSeq: v.number(), quoteId: v.id("quotes") },
  handler: async (ctx, { orderId, roundSeq, quoteId }) => {
    const order = await ctx.db.get(orderId);
    // Only the job of the current placement may dial: an undo and a new place make an older job stale.
    if (order === null || order.status !== "placing" || order.roundSeq !== roundSeq || order.placedQuoteId !== quoteId) return;
    if (order.undoUntil !== undefined && Date.now() < order.undoUntil) return;
    const quote = await ctx.db.get(quoteId);
    if (quote === null) return;
    if ((await roundCalls(ctx, order)).some((c) => c.round === "confirm" && !isFinal(c.status))) return;
    await ctx.db.patch(order._id, { placeJobId: undefined, undoUntil: undefined });
    await createCall(ctx, { ...order, placeJobId: undefined }, { dealerId: quote.dealerId, round: "confirm", confirmQuoteId: quoteId, delayMs: 0 });
  },
});
