// The call-note prompt and response schema (R34). Pure data: convex/llm.ts sends it to OpenAI with a strict
// JSON schema at the lowest reasoning effort, and lib/callSummary.ts parseSummary() believes only a
// well-shaped answer, then strips anything that looks like a price (hard rule 4).
import { chatBody, type SchemaNode } from "./openai";
import { MOODS, NO_QUOTE_REASONS } from "../callSummary";
import type { Round } from "../domain";

/** Bump when the prompt or schema changes. */
export const SUMMARY_PROMPT_VERSION = 2;

export const SUMMARY_SYSTEM_PROMPT = `You write a short note about ONE phone call between Molbhav's AI assistant ("assistant") and a building-material dealer ("user"), for the contractor who placed the order. The contractor reads it in the app, in Hindi or English.
Say plainly what happened: whether the dealer talked, gave rates (do NOT write the rates), had stock, declined, asked to call later, got irritated or rude, and anything else the contractor should know besides the price: delivery timing, payment or credit terms, bill, conditions, questions the dealer asked, a different brand offered, a request to send the order on WhatsApp.
Rules:
- NEVER write any rupee amount, rate, discount or total, in digits or in words. Say "gave the full rate" or "lowered the rate" instead. The app shows prices that code computed.
- NEVER repeat abusive, vulgar or insulting words. If the dealer abused, threatened or used gaalis, write only that the dealer "used abusive language".
- Write only what the transcript says. Do not guess. If the call was cut or unclear, say so.
- hi: 1 to 3 short sentences in simple, respectful Hindi in Devanagari (material and business words like TMT, PPC, GST, dealer stay in Latin script). Refer to the dealer as "dealer". Never use first-person gendered verbs.
- en: the same note in simple English.
- points: up to 4 short notes (each with hi and en) for useful facts besides the price, e.g. "Can deliver tomorrow morning", "Wants cash payment", "Asked who the buyer is". Empty if none.
- mood: friendly | neutral | busy | irritated | rude | abusive ("abusive" only for gaalis, slurs or threats; "rude" for insults or shouting without them).
- reason: if no rate was given, why (no_stock | declined | busy | callback | opted_out | rude | wrong_number | not_a_dealer | cut_off | other); "none" if the dealer gave a rate or it was a confirm call that went through. opted_out only if he clearly asked not to be called again; anger, insults or abuse without that is "rude".
Output only JSON.`;

const STR = { type: "STRING" } as const;
const enumOf = (values: readonly string[]) => ({ type: "STRING", enum: [...values] }) as const;

export const SUMMARY_SCHEMA = {
  type: "OBJECT",
  properties: {
    hi: STR,
    en: STR,
    points: { type: "ARRAY", items: { type: "OBJECT", properties: { hi: STR, en: STR }, required: ["hi", "en"] } },
    mood: enumOf(MOODS),
    reason: enumOf(NO_QUOTE_REASONS),
  },
  required: ["hi", "en", "points", "mood", "reason"],
} as const;

const ROUND_EN: Record<Round, string> = {
  quote: "first call for a quote",
  haggle: "bargaining call (we cited another real quote)",
  match: "the contractor's regular dealer's chance to match",
  confirm: "call to confirm and place the order",
};

/** The Chat Completions request for one call note. */
export function summaryBody(model: string, input: { transcript: string; round: Round }) {
  const user = `${JSON.stringify({ call: ROUND_EN[input.round] })}\n\nTRANSCRIPT:\n${input.transcript}`;
  return chatBody({ model, system: SUMMARY_SYSTEM_PROMPT, user, schema: SUMMARY_SCHEMA satisfies SchemaNode, name: "call_note" });
}
