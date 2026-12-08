// The quote-extraction prompt and response schema (ARCHITECTURE §8.2). Pure data: convex/llm.ts sends it
// to OpenAI, scripts/eval-extract.ts scores it on evals/extract.golden.json, and lib/extraction.ts maps
// the answer strictly. The schema is written in the OpenAPI subset (upper-case types, `nullable`);
// lib/llm/openai.ts strictSchema() turns it into OpenAI's strict JSON Schema.
import { chatBody, type SchemaNode } from "./openai";
import type { OrderItem, Round } from "../domain";
import { spokenItem } from "../numbers";
import type { ExtractedTerms } from "../extraction";

/** Bump when the prompt or schema changes, so extractCache never serves an answer to an older prompt. */
export const EXTRACT_PROMPT_VERSION = 7;

export const EXTRACT_SYSTEM_PROMPT = `You read a phone call transcript between Molbhav's AI assistant ("assistant") and a building-material dealer ("user"), plus the order items with ids.
Extract ONLY what the dealer said. Never compute totals. Never fill a value the dealer did not say.
Per item: rate as spoken and its unit; gstMode for that line ("included" if "GST milake/with GST", "extra" if "GST alag/plus GST", else "unknown"); brand and tier offered (when he names several companies and one is the company the order asks for, the ordered one is his brand: "अंबुजा और अल्ट्राटेक दोनों हैं" for an UltraTech order = UltraTech); stock: "yes" when he says the full order is there in any words ("पूरा माल है", "स्टॉक में है", "हाँ" to the stock question), also when he adds a condition such as a minimum order ("हाँ, पर मिनिमम पाँच सौ कट्टे लेने पड़ेंगे": a condition is not partial stock); "partial" only when he has less than the ordered quantity; "no" when he has none; "unknown" when he never said; creditRate only if he gave a different rate per unit for credit, in the same unit as the rate ("उधार पे अट्ठावन रुपये किलो"): null when he said the same rate on credit ("यही रेट", "same rate"), and never a fee, a lump sum or any other figure from his credit answer. When his credit answer is unclear, the read-back he confirmed decides ("पंद्रह दिन उधार पे यही रेट" + his हाँ = the same rate).
lumpSumTotal: an all-in total only if the dealer said one as a single figure, with what it includes (gst, delivery, unloading) and lumpSumScope: "order" if it is for the whole order, "partial" if for part of it (e.g. only the steel). Never add numbers up yourself.
deliveryCharge / unloadingCharge (bhada / utarai or hamali): the number as he said it (0 if they said free or included); null if not said. deliveryChargeBasis / unloadingChargeBasis: "total" for one amount for the whole delivery (also "per trip/gaadi"), "per_quintal", "per_ton" or "per_bag" (bori, katta) when he said it per unit ("उतराई 300 रुपये क्विंटल" → 300, per_quintal). Code works out the total; never multiply yourself.
brandOffered is a company name only. TMT, ISI, Fe500D, PPC, OPC, "लोकल", "पक्की कंपनी", "अच्छी कंपनी", "branded" or a word you can't make out are not brands: null. tierOffered comes only from what he said about the type ("लोकल", "ISI", "branded"), never from the company's name: null if he said nothing about it.
discountPercent: a discount he offered as a percentage of the bill or of all his rates ("टोटल बिल में से 10% लेस कर देंगे", "दस प्रतिशत डिस्काउंट", "10% कम कर देंगे"), as that number (10), even if he said it during or after the read-back. null if he gave none, or if he later said the new rates in rupees (then those rupee rates go in the lines and this is null). Code works out the discounted total; never apply it yourself, and keep the lines at the rates he said.
unpricedTerms: ONLY a price change he said as a percentage or condition and NEVER followed with the new rate in rupees anywhere later in the call: kind "discount" only for a discount with NO percentage or figure ("थोड़ा कम कर देंगे"; a discount with a percentage goes in discountPercent instead), "credit_surcharge" (interest or extra for credit, "उधार पे 10% ब्याज"), or "surcharge" (any other extra). When the assistant asked the rupee rate after a percentage and he gave it ("सरिया इक्यावन रुपये किलो"), that change is priced: put the new figures in the lines (rate, or creditRate for credit) and do NOT list it here. Empty if none.
A dealer turn that is only a list of trade words with opposite answers ("हमाली, कांटा, पक्का बिल, कच्चा बिल, अलग, मिलाके, सहित", "GST अलग, GST मिलाके") is speech-to-text noise on the line, not his answer: ignore it.
deliveryEtaText, deliveryBy (today/tomorrow_morning/tomorrow/day_after/this_week/flexible, or null), creditDays, billType (pakka/kachcha/unknown), weightBasis (kanta/standard/unknown), validityText.
first: in a match call only, the same fields (lines, lumpSumTotal, charges, GST modes) as the dealer said them BEFORE the assistant cited any other number. Code computes his first total from it.
outcome: quoted (the dealer gave a rate or a total; in quote, haggle and match calls this stays "quoted" even when he agrees with the read-back) | declined (no rate: he refused, wouldn't talk, got angry, rude or abusive, or ended the talk) | callback | opt_out | no_quote | terms_changed and confirmed (ONLY when call is "confirm": confirmed = every relayed term matched; terms_changed = something differs). callbackWhenText if given.
opt_out ONLY when the dealer clearly asked not to be called again ("आगे कॉल मत करना", "दोबारा फ़ोन मत करना", "इस नंबर पे फ़ोन मत करो", "don't call again"), with or without abuse. Anger, insults or गाली on their own, "क्यों फ़ोन किया", "दिमाग मत खा", "फ़ोन रख" or hanging up are NOT an opt-out: that is declined (or quoted if he gave a rate).
saidFinal: the dealer said this is final/last. confidence 0..1, lower if numbers were unclear or corrected.
Haggle and match calls: you also get the dealer's earlier quote. Put in "lines" ONLY the items whose rate the dealer said again in THIS call, and fill other fields only if he changed them; code carries the rest over. A number the assistant cited that the dealer only repeated as a question or refused is not his.
Follow-up calls (followUpAsked is set): the dealer already quoted earlier (earlierQuote) and was asked ONLY the listed things again. Fill only what he said in THIS call; leave everything else null or unknown. For an item whose GST mode, stock or brand he said now without saying its rate again, give its line with the earlier rate and unit and what he said now. Never take a rate from earlierQuote for an item he said nothing about.
If the dealer corrected a number, use the corrected one. A no-bill (kachcha) rate is never the quote when he also gave a pakka-bill rate.
Output only JSON.`;

const nullable = <const T extends object>(s: T) => ({ ...s, nullable: true as const });
const STR = { type: "STRING" } as const;
const NUM = { type: "NUMBER" } as const;
const enumOf = (values: readonly string[]) => ({ type: "STRING", enum: [...values] }) as const;

const LINE = {
  type: "OBJECT",
  properties: {
    orderItemId: STR,
    rate: nullable(NUM),
    rateUnit: enumOf(["kg", "ton", "quintal", "bag"]),
    gstMode: enumOf(["included", "extra", "unknown"]),
    brandOffered: nullable(STR),
    tierOffered: nullable(enumOf(["branded", "local_isi", "any"])),
    inStock: enumOf(["yes", "partial", "no", "unknown"]),
    creditRate: nullable(NUM),
  },
  required: ["orderItemId", "rateUnit", "gstMode", "inStock"],
} as const;

const TERMS = {
  lines: { type: "ARRAY", items: LINE },
  lumpSumTotal: nullable(NUM),
  lumpSumIncludes: nullable({ type: "ARRAY", items: enumOf(["gst", "delivery", "unloading"]) }),
  lumpSumScope: nullable(enumOf(["order", "partial"])),
  deliveryCharge: nullable(NUM),
  deliveryChargeBasis: nullable(enumOf(["total", "per_quintal", "per_ton", "per_bag"])),
  unloadingCharge: nullable(NUM),
  unloadingChargeBasis: nullable(enumOf(["total", "per_quintal", "per_ton", "per_bag"])),
  deliveryEtaText: nullable(STR),
  deliveryBy: nullable(enumOf(["today", "tomorrow_morning", "tomorrow", "day_after", "this_week", "flexible"])),
  creditDays: nullable(NUM),
  discountPercent: nullable(NUM),
  billType: enumOf(["pakka", "kachcha", "unknown"]),
  weightBasis: enumOf(["kanta", "standard", "unknown"]),
  validityText: nullable(STR),
  unpricedTerms: nullable({
    type: "ARRAY",
    items: { type: "OBJECT", properties: { kind: enumOf(["discount", "surcharge", "credit_surcharge"]), said: STR }, required: ["kind", "said"] },
  }),
} as const;

/** §8.2 (OpenAPI subset, `nullable` style; strictSchema() makes it OpenAI strict JSON Schema). */
export const EXTRACT_SCHEMA = {
  type: "OBJECT",
  properties: {
    outcome: enumOf(["quoted", "declined", "callback", "opt_out", "terms_changed", "confirmed", "no_quote"]),
    callbackWhenText: nullable(STR),
    ...TERMS,
    first: nullable({ type: "OBJECT", properties: TERMS, required: ["lines", "billType", "weightBasis"] }),
    saidFinal: { type: "BOOLEAN" },
    confidence: NUM,
  },
  required: ["outcome", "lines", "billType", "weightBasis", "saidFinal", "confidence"],
} as const;

export interface ExtractPromptInput {
  transcript: string;
  items: OrderItem[];
  round: Round;
  /** Haggle calls: the dealer's earlier terms, so only changes are extracted (§6.6 2a). */
  earlier?: ExtractedTerms;
  /** Haggle and match calls: the total the assistant cited, in rupees. */
  citedRupees?: number;
  /** Follow-up calls (R28): what the dealer was asked again, in plain English (lib/followUp.ts followUpSpoken). */
  followUpAsked?: string[];
}

/**
 * The Chat Completions request for one extraction (convex/llm.ts and scripts/eval-extract.ts send the same
 * one): strict JSON-schema output at the lowest reasoning effort the model accepts (lib/llm/openai.ts).
 */
export function extractBody(model: string, input: ExtractPromptInput) {
  return chatBody({ model, system: EXTRACT_SYSTEM_PROMPT, user: extractUserPrompt(input), schema: EXTRACT_SCHEMA satisfies SchemaNode, name: "quote_extraction" });
}

/** The user turn: the order items with ids (and how the agent said them), the call type, context, transcript. */
export function extractUserPrompt(i: ExtractPromptInput): string {
  const items = i.items.map((it) => ({
    id: it.id,
    material: it.material,
    spoken: it.quantity !== undefined && it.unit !== undefined ? spokenItem(it) : undefined,
    quantity: it.quantity,
    unit: it.unit,
    tier: it.tier,
    brand: it.brand,
  }));
  const context: Record<string, unknown> = { call: i.round, items };
  if (i.earlier !== undefined) context.earlierQuote = i.earlier;
  if (i.citedRupees !== undefined) context.citedTotalRupees = i.citedRupees;
  if (i.followUpAsked !== undefined) context.followUpAsked = i.followUpAsked;
  return `${JSON.stringify(context)}\n\nTRANSCRIPT:\n${i.transcript}`;
}
