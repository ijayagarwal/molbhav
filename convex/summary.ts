// Call notes (R34): a short note on every live call that connected, whatever its outcome, so the contractor
// can read what was said even when no quote came of it (the dealer declined, was busy, or was rude).
//
//   enqueueSummary  called by convex/lib/liveCalls.ts when a live call ends with a transcript (or a late one
//                   arrives): marks the call `pending` and queues `run` on the llm pool.
//   run             llm pool job: reads the transcript, asks the LLM for a note (lib/llm/summaryPrompt.ts),
//                   believes only a well-shaped, price-free answer (lib/callSummary.ts), saves it.
//   save            writes the note once; a rude or abusive dealer gets a mark in the founders' panel.
//   onComplete      a job that failed for good leaves the call `failed`: the status line still shows.
//
// Sim calls get their note from the persona in code (convex/sim.ts), never from here. The note is deleted
// with the transcript at 30 days (convex/retention.ts). Jobs carry no round: a note never changes an order.
import { vOnCompleteArgs } from "@convex-dev/workpool";
import { v } from "convex/values";
import { dealerSaidSomething, isRudeMood, parseSummary, SILENT_CALL_NOTE } from "../lib/callSummary";
import { openaiKey } from "../lib/llm/openai";
import { internal } from "./_generated/api";
import type { Doc } from "./_generated/dataModel";
import { internalAction, internalMutation, internalQuery, type MutationCtx } from "./_generated/server";
import { callSummary } from "./schema";
import { llmPool } from "./pools";

const log = (evt: string, data: Record<string, unknown>) => console.log(JSON.stringify({ evt, ...data }));

/** Below this, a transcript is a greeting at most: the status line says enough. */
export const MIN_SUMMARY_TRANSCRIPT_CHARS = 40;

/** Queues a note for a finished live call that has something to summarise. Idempotent per call. */
export async function enqueueSummary(ctx: MutationCtx, call: Doc<"calls">): Promise<void> {
  if (call.mode !== "live") return;
  if ((call.transcript ?? "").trim().length < MIN_SUMMARY_TRANSCRIPT_CHARS) return;
  if (call.summaryState === "pending" || call.summaryState === "done") return;
  // R48: nobody spoke, so there is nothing for an LLM to summarise (it made something up on 4 Dec 2026).
  if (!dealerSaidSomething(call.transcript)) {
    await ctx.db.patch(call._id, { summary: SILENT_CALL_NOTE, summaryState: "done" });
    return;
  }
  await ctx.db.patch(call._id, { summaryState: "pending" });
  await llmPool.enqueueAction(ctx, internal.summary.run, { callId: call._id }, { onComplete: internal.summary.onComplete, context: { callId: call._id } });
}

/** What the job needs, or null when there is nothing (left) to do. */
export const info = internalQuery({
  args: { callId: v.id("calls") },
  handler: async (ctx, { callId }) => {
    const call = await ctx.db.get(callId);
    if (call === null || call.mode !== "live" || call.summaryState === "done") return null;
    const transcript = (call.transcript ?? "").trim();
    if (transcript.length < MIN_SUMMARY_TRANSCRIPT_CHARS || !dealerSaidSomething(transcript)) return null;
    return { transcript, round: call.round };
  },
});

export const run = internalAction({
  args: { callId: v.id("calls") },
  handler: async (ctx, { callId }): Promise<"saved" | "skipped" | "unusable"> => {
    const job = await ctx.runQuery(internal.summary.info, { callId });
    if (job === null) return "skipped";
    if (openaiKey(process.env) === null) {
      await ctx.runMutation(internal.summary.markFailed, { callId });
      log("call_summary_skipped", { callId, reason: "openai_not_configured" });
      return "skipped";
    }
    const raw = await ctx.runAction(internal.llm.summarizeCall, job);
    const note = parseSummary(raw);
    if (note === null) {
      // Not believable (bad shape, or only a price): throw so the pool asks once more.
      throw new Error("call_summary_unusable");
    }
    await ctx.runMutation(internal.summary.save, { callId, summary: { ...note, source: "llm" } });
    return "saved";
  },
});

export const save = internalMutation({
  args: { callId: v.id("calls"), summary: callSummary },
  handler: async (ctx, { callId, summary }) => {
    const call = await ctx.db.get(callId);
    // The transcript may have gone (30 days, a reset) while the job ran: keep nothing then.
    if (call === null || call.summaryState === "done" || (call.transcript ?? "").trim().length === 0) return;
    await ctx.db.patch(callId, { summary, summaryState: "done" });
    if (isRudeMood(summary.mood)) {
      const dealer = await ctx.db.get(call.dealerId);
      if (dealer !== null) await ctx.db.patch(dealer._id, { rudeCalls: (dealer.rudeCalls ?? 0) + 1 });
      log("call_summary_rude_dealer", { callId, dealerId: call.dealerId, mood: summary.mood });
    }
  },
});

export const markFailed = internalMutation({
  args: { callId: v.id("calls") },
  handler: async (ctx, { callId }) => {
    const call = await ctx.db.get(callId);
    if (call !== null && call.summaryState !== "done") await ctx.db.patch(callId, { summaryState: "failed" });
  },
});

export const onComplete = internalMutation({
  args: vOnCompleteArgs(v.object({ callId: v.id("calls") })),
  handler: async (ctx, { context, result }) => {
    if (result.kind === "success") return;
    const call = await ctx.db.get(context.callId);
    if (call !== null && call.summaryState === "pending") await ctx.db.patch(call._id, { summaryState: "failed" });
    log("call_summary_failed", { callId: context.callId, kind: result.kind });
  },
});
