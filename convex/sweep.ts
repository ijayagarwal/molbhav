// Starting and stopping a sweep (ARCHITECTURE §6.2, DECISIONS P1, R2, R7, R10, R17). Public, through the
// guarded builders: every call checks the session and the order's ownership. They return plain ids and
// booleans, never documents.
import { ConvexError, v } from "convex/values";
import { liveAvailability } from "../lib/liveGuards";
import type { Doc, Id } from "./_generated/dataModel";
import { createCall, MAX_SWEEP_DEALERS, orderCity, simPace, stopOrder } from "./engine";
import { requireApproved, requireOwnedOrder } from "./lib/access";
import { userMutation } from "./lib/functions";
import { consumeLiveSweep, contractorOrdersToday, liveEnv, panelTestPhoneCount } from "./lib/live";
import { PACES } from "./sim/script";

/** Every item has a quantity, a unit and exactly one tier (steel: branded or local ISI; cement: branded or any). */
export function itemsReady(items: Doc<"orders">["items"]): boolean {
  if (items.length === 0) return false;
  return items.every((i) => {
    if (i.quantity === undefined || !(i.quantity > 0) || i.unit === undefined) return false;
    if (i.material === "tmt_steel") return i.tier === "branded" || i.tier === "local_isi";
    return i.tier === "branded" || i.tier === "any";
  });
}

/**
 * Starts the quote round (§6.2 item 1). The order must be the caller's, `confirmed`, with every item
 * complete. `dealerIds` are the dealers picked on the Choose screen: each must be in the order's city,
 * not opted out and not blocked. The contractor's regular dealer is always part of the sweep (P1): he
 * is held for the match call at the end, or, with "पहले भी पूछिए" (askFirst), called in the quote round
 * like the others; listing him in `dealerIds` is optional. Bumps roundSeq (older jobs go stale), sets
 * `sweeping` and creates the quote-round calls, their starts staggered.
 *
 * A live sweep (Phase 8B) needs live mode to be available to this contractor right now (the same answer as
 * settings.liveAvailable: live_unavailable with its reason code otherwise), a site (agents name its area,
 * R7) and a free MAX_LIVE_SWEEPS_PER_HOUR token (R2). Each of its calls then dials only through claimDial,
 * which checks every guard again per call. Sandbox orders are never live.
 */
export const start = userMutation({
  args: {
    orderId: v.id("orders"),
    mode: v.union(v.literal("sim"), v.literal("live")),
    dealerIds: v.array(v.id("dealers")),
  },
  handler: async (ctx, { orderId, mode, dealerIds }): Promise<{ callIds: Id<"calls">[]; heldDealerId: Id<"dealers"> | null }> => {
    const order = await requireOwnedOrder(ctx, orderId);
    // R26: an app order's calls are for approved people only (one approved earlier and later set back to
    // pending keeps reading old orders but starts nothing). Sandbox orders stay open to the /try demo.
    if (order.kind === "app") await requireApproved(ctx);
    if (order.status !== "confirmed") throw new ConvexError({ code: "not_confirmed", status: order.status });
    if (!itemsReady(order.items)) throw new ConvexError({ code: "incomplete_items" });
    if (order.kind === "sandbox" && mode !== "sim") throw new ConvexError({ code: "live_not_ready" });

    const contractor = order.contractorId === undefined ? null : await ctx.db.get(order.contractorId);
    if (order.kind === "app" && (contractor === null || contractor.userId !== ctx.userId)) throw new ConvexError({ code: "no_contractor" });
    const city = await orderCity(ctx, order);
    const book =
      contractor === null
        ? []
        : await ctx.db
            .query("contractorDealers")
            .withIndex("by_contractor", (q) => q.eq("contractorId", contractor._id))
            .collect();
    if (mode === "live") {
      // First, so a contractor who can't go live hears why ("live calls are off") before any dealer detail.
      // contractor is non-null here: a sandbox order was refused above and an app order needs its owner's profile.
      const now = Date.now();
      const opened = await contractorOrdersToday(ctx, contractor!._id, now);
      const live = liveAvailability(liveEnv(), contractor!, opened.size, now, await panelTestPhoneCount(ctx));
      if (!live.available) throw new ConvexError({ code: "live_unavailable", reason: live.reason });
      if (order.siteId === undefined) throw new ConvexError({ code: "no_site" });
    }
    const blocked = new Set<string>(book.filter((r) => r.relation === "blocked").map((r) => r.dealerId));
    // Sim calls only DEMO dealers; live only real dealers who may get AI calls (test_ok, opted_in), so a live order
    // never holds a fictional regular dealer for the match round (claimDial would refuse it anyway, B10).
    // Live on Bolna's trial: only numbers on Bolna's "Verified numbers" list can be dialled, so a dealer who isn't on
    // it is refused here (dealer_unavailable) instead of failing at Bolna (bolnaListedAt, read every 10 minutes).
    const trial = mode === "live" && liveEnv().trial;
    const fitsMode = (d: Doc<"dealers">) =>
      mode === "sim"
        ? d.isDemo === true
        : d.isDemo !== true && (d.consent === "test_ok" || d.consent === "opted_in") && (!trial || d.bolnaListedAt !== undefined);
    // A dealer the founders restricted in the panel is never part of a sweep (R24; claimDial refuses it too).
    const usable = (d: Doc<"dealers"> | null): d is Doc<"dealers"> =>
      d !== null && d.city === city && d.consent !== "opted_out" && d.restricted !== true && !blocked.has(d._id) && fitsMode(d);

    const regularRow = book.find((r) => r.relation === "regular");
    const regular = regularRow === undefined ? null : await ctx.db.get(regularRow.dealerId);
    // The screen always sends the contractor's regular dealer. When he can't be called in this mode (not on
    // Bolna's trial list, restricted, …) he is left out of this sweep instead of refusing it (audit, 2 Dec 2026);
    // the Dealers screen says why.
    const picked = [...new Set(dealerIds)].filter((id) => usable(regular) || id !== regularRow?.dealerId);
    if (picked.length > MAX_SWEEP_DEALERS) throw new ConvexError({ code: "too_many_dealers", max: MAX_SWEEP_DEALERS });
    for (const id of picked) {
      if (!usable(await ctx.db.get(id))) throw new ConvexError({ code: "dealer_unavailable", dealerId: id });
    }
    const held = usable(regular) && regularRow?.askFirst !== true ? regular._id : undefined;
    const quoteDealers = picked.filter((id) => id !== held);
    if (usable(regular) && regularRow?.askFirst === true && !quoteDealers.includes(regular._id)) quoteDealers.push(regular._id);
    if (quoteDealers.length === 0) throw new ConvexError({ code: "no_dealers" });

    if (mode === "live") {
      // Last, so a sweep refused for any other reason doesn't use up an hourly token (the transaction rolls back anyway).
      if (!(await consumeLiveSweep(ctx, liveEnv()))) throw new ConvexError({ code: "live_sweep_limit" });
    }

    const roundSeq = order.roundSeq + 1;
    await ctx.db.patch(order._id, {
      status: "sweeping",
      mode,
      roundSeq,
      selectedDealerIds: held === undefined ? quoteDealers : [...quoteDealers, held],
      matchDealerId: held,
      ranking: undefined,
      winningQuoteId: undefined,
      haggleSkipped: undefined,
      termsChangedQuoteIds: undefined,
      placeJobId: undefined,
      undoUntil: undefined,
      stopRequested: undefined,
    });
    const started = { ...order, status: "sweeping" as const, mode, roundSeq };
    const stagger = PACES[simPace()].staggerMs;
    const callIds: Id<"calls">[] = [];
    for (const [i, dealerId] of quoteDealers.entries()) {
      callIds.push(await createCall(ctx, started, { dealerId, round: "quote", delayMs: i * stagger }));
    }
    return { callIds, heldDealerId: held ?? null };
  },
});

/**
 * "सब कॉल रोकिए" (§6.2 item 6, D7): cancels every unfinished call of the sweep (cancelReason `stopped`)
 * and moves the order to `ready` with the quotes already in. Returns false when there was no sweep to stop.
 */
export const stopAll = userMutation({
  args: { orderId: v.id("orders") },
  handler: async (ctx, { orderId }): Promise<boolean> => {
    const order = await requireOwnedOrder(ctx, orderId);
    return await stopOrder(ctx, order);
  },
});

/**
 * "दूसरे dealers को कॉल कीजिए" on a Result with no deal (audit, 2 Dec 2026): the order goes back to choosing
 * dealers, for a fresh round. Only an app order that is ready and has no follow-up running; the round is bumped so
 * every pending job of the old one is a no-op. Its old calls, notes and quotes stay for the record. Every new call
 * still goes through claimDial, so dealer and order limits apply as always.
 */
export const reopen = userMutation({
  args: { orderId: v.id("orders") },
  handler: async (ctx, { orderId }): Promise<boolean> => {
    const order = await requireOwnedOrder(ctx, orderId);
    if (order.kind !== "app" || order.status !== "ready" || (order.followUpsRunning ?? []).length > 0) return false;
    await ctx.db.patch(order._id, {
      status: "confirmed",
      roundSeq: order.roundSeq + 1,
      ranking: undefined,
      winningQuoteId: undefined,
      termsChangedQuoteIds: undefined,
      matchDealerId: undefined,
      stopRequested: undefined,
      placeJobId: undefined,
      undoUntil: undefined,
      placedQuoteId: undefined,
    });
    return true;
  },
});
