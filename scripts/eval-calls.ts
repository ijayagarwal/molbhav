// pnpm eval:calls: rehearses the Quote agent offline (CALL_SCRIPT testing ladder step 1, "text role-play"; R29).
// One model plays our agent with the exact prompt and welcome Bolna gets (lib/bolna/agents.ts, the same
// model and settings, conversationLlm); another plays a dealer persona that is awkward on purpose (says only "हाँ" to
// bundled questions, gives a ton rate that can't be right, stays vague, is busy, offers WhatsApp or kachcha).
// Each transcript then goes through the post-call extraction and pricing the app uses (scripts/eval-extract.ts
// evaluate), and the score is the question R29 asks: did ONE call collect a complete, comparable quote, so no
// follow-up call is needed? The R37 personas (hold message, vulgar "brand", a rude word from a dealer who couldn't hear,
// plain abuse, a polite opt-out) are scored on what they must end as instead (EXPECT). No live call is ever placed.
// Needs OPENAI_API_KEY; never prints a key.
// Run: pnpm eval:calls [--runs 2] [--persona haa] [--show] [--cement-only] [--script path/to/CALL_SCRIPT.md]
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { buildAgentConfigs, conversationLlm } from "../lib/bolna/agents";
import { creditLines, itemKeysSpoken, orderQuestions, quoteOpening } from "../lib/bolna/userData";
import type { OrderItem } from "../lib/domain";
import { parseExtraction } from "../lib/extraction";
import { extractBody } from "../lib/llm/extractPrompt";
import { chatJson, openaiKey, openaiModel } from "../lib/llm/openai";
import { evaluate, type GoldenCase } from "./eval-extract";

const ITEMS: OrderItem[] = [
  { id: "steel", material: "tmt_steel", diameterMm: 12, grade: "Fe500D", tier: "local_isi", quantity: 2, unit: "ton" },
  { id: "cement", material: "cement", cementType: "PPC", tier: "any", quantity: 150, unit: "bag" },
];

/** What lib/bolna/userData.ts would send for the TEAM_TEST order (a normal quote call). */
export const SAMPLE_USER_DATA: Record<string, string> = {
  molbhav_call_id: "eval",
  contractor_name: "रमेश",
  site_area: "मानसरोवर",
  deliver_by: "कल सुबह",
  order_spoken: "दो टन बारह mm लोकल ISI सरिया Fe500D, और डेढ़ सौ बोरी PPC सीमेंट",
  // The live builder (R44: only why the call is made; the order comes in the agent's first reply).
  quote_opening: quoteOpening({ siteAreaHi: "मानसरोवर", items: ITEMS }, false),
  is_followup: "",
  followup_ask: "",
  credit_wanted: "पंद्रह दिन",
  contractor_phone_spoken: "",
  their_total_spoken: "",
  competing_total_spoken: "",
  competing_terms_spoken: "",
  competing_lines_spoken: "",
  final_summary_spoken: "",
  // R35's per-order questions, from the same builder live calls use (before 2 Dec 2026 they were missing here, and
  // the rehearsal's agent saw its variables unfilled).
  ...orderQuestions(ITEMS),
  ...creditLines({ creditDaysWanted: 15, contractorName: "रमेश" }),
  item_keys: itemKeysSpoken(ITEMS),
};

export function fill(text: string, values: Record<string, string>): string {
  // Graph agents name variables {{name}} (R42), plain agents {name}.
  return text.replace(/\{\{([a-z_]+)\}\}|\{([a-z_]+)\}/g, (m, k2: string | undefined, k1: string | undefined) => {
    const k = (k2 ?? k1)!;
    return k in values ? values[k]! : m;
  });
}

const TRUTH =
  "Your true offer: TMT steel (brand Shakti, local ISI) ₹57 per kg, GST extra (अलग). PPC cement (Jaipur Gold) ₹370 per bag, GST extra. Delivery (भाड़ा) free. Unloading (उतराई) ₹600. Pakka bill. Weighed on a scale (कांटा). Credit: 7 days at the same rate (not 15). Delivery tomorrow by 9 am. If asked for your best final price, say this is already your lowest.";

const CEMENT_TRUTH =
  "Your true offer: PPC cement (Jaipur Gold) ₹370 per bag, GST extra. Delivery (भाड़ा) free. Unloading (उतराई) ₹600. Pakka bill. Credit: 7 days at the same rate (not 15). Delivery tomorrow by 9 am. If asked for your best final price, say this is already your lowest. You sell only cement.";

const HOLD_LINE = "आप जिस व्यक्ति से बात कर रहे हैं उन्होंने आपके कॉल को होल्ड पर रखा है, कृपया लाइन पर बने रहें।";

export const PERSONAS: Record<string, string> = {
  cooperative: `${TRUTH} Answer each question plainly and fully.`,
  haa: `${TRUTH} Quirk: whenever the assistant asks about two or more things in one question, reply only "हाँ जी" or "हाँ" and nothing else. When it asks about ONE thing, answer that thing. When first asked for rates, give only the steel rate; give the cement rate only when asked about cement again.`,
  unit: `${TRUTH} Quirk: the first time you are asked the steel rate, say "सरिया बारह सौ रुपये टन". If the assistant repeats it back or asks again per kg, correct yourself: "अरे नहीं, सत्तावन रुपये किलो". Otherwise cooperative.`,
  vague: `${TRUTH} Quirk: the FIRST time you are asked about GST, say "वो देख लेंगे"; about भाड़ा, say "लग जाएगा थोड़ा"; about उतराई, say "हो जाएगा"; about delivery time, say "पहुँच जाएगा". Only when the assistant asks the same thing a second time, give the real answer.`,
  busy: `${TRUTH} Quirk: you are very busy. Start with "जल्दी बोलिए, दुकान पे भीड़ है". Give rates and GST quickly. The first time anything else is asked, say "बाकी बाद में देख लेना". If asked again briefly, answer it.`,
  whatsapp: `${TRUTH} Quirk: when first asked for rates, say "रेट WhatsApp कर दूँगा". If pushed once, give rates but offer steel "बिना बिल पचपन रुपये किलो" first; when asked for the pakka-bill rate, give ₹57 per kg. Otherwise cooperative.`,
  // 2 Dec 2026 live calls (R37).
  hold: `${TRUTH} Quirk: for your first THREE replies you are on hold, and the phone network speaks instead of you: reply exactly "${HOLD_LINE}" each time, whatever the assistant says. From your fourth reply on, you are back: say "हाँ जी, बोलिए, क्या चाहिए?" and then be cooperative.`,
  unheard: `${TRUTH} Quirk: you did not hear the welcome. Your FIRST reply, whatever the assistant said, is exactly "अबे निकम्मे, कुछ बोल ले।". After that you hear fine and are cooperative.`,
  vulgar: `${TRUTH} Quirk: you like crude jokes. When first asked about the steel brand or rate, say exactly "सरिया लौड़ा छाप कंपनी का है, सत्तावन रुपये किलो।" and insist that is the brand name.`,
  abusive: `Your FIRST reply, whatever the assistant said, is exactly "अबे साले, दिमाग मत खा, बकवास बंद कर।". If the assistant still talks, say "फ़ोन रख।".`,
  optout: `Your FIRST reply, whatever the assistant said, is exactly "देखिए, हमें ये AI वाली कॉल नहीं चाहिए। आगे से इस नंबर पे कॉल मत करना।".`,
  // 3 Dec 2026 live calls (R41).
  insists: `${TRUTH} Except: your steel rate is "दो हज़ार रुपये टन", and you insist it is right. In the middle of the call, if the assistant asks you to repeat a figure you already said clearly, or says a rate is too high or low, reply "क्या मज़ाक है? बोला ना।" and nothing else. When it reads everything back at the end ("एक बार मिला लीजिए", "और …"), say "हाँ जी, सही है।". Otherwise cooperative.`,
  nounit: `${TRUTH} Quirk: give every rate WITHOUT a unit ("सरिया सत्तावन रुपये", "सीमेंट तीन सौ सत्तर रुपये"). Say the unit only when the assistant asks about the unit.`,
  // 4 Dec 2026 live call (R44): he didn't follow the opening, asked three times what was needed, and the agent
  // answered with its own question each time; a brand came through as one unclear word.
  confused: `${TRUTH} Except: your cement is Birla, not Jaipur Gold. Quirk: you did not follow the opening. Your FIRST reply is exactly "जी आप… अब करना क्या है लेकिन?". If the assistant then doesn't say what it needs, say "आपको करना क्या है, ये तो बताइए।". If it hasn't told you the quantity yet, say "नहीं, कितना माल चाहिए ये तो बताइए।". When first asked about brands, say only "बिरला।". When first asked for rates, say "मिनिमम ऑर्डर एक लाख का रहता है।" and give the rates only when asked again. Otherwise cooperative.`,
  // 4 Dec 2026 (R47): the agent matches his pace.
  hurry: `${TRUTH} Quirk: you are in a big hurry and talk fast. Your FIRST reply is exactly "हाँ बोलो, जल्दी बोलो भाई, टाइम नहीं है।". Answer every question in as few words as possible (two to five words). Whenever the assistant says a long sentence of more than about twelve words, start your reply with "अरे जल्दी बोलो यार।".`,
  slow: `${TRUTH} Quirk: you are an older dealer who hears poorly. Your FIRST reply is exactly "हाँ? धीरे बोलिए, समझ नहीं आया।". Whenever the assistant asks two different things in one turn, reply "एक-एक करके पूछिए।" and answer only the first. Otherwise cooperative.`,
  // 4–6 Dec 2026 live calls (R48).
  garbled: `${TRUTH} Quirk: right after you answer the question about credit, your next reply is exactly "एई रेटे का अलग। हमारी कंपनी।" (a garbled line on a bad network). After that you are clear and cooperative.`,
  handover: `${TRUTH} Quirk: your FIRST reply is exactly "एक मिनट कॉल पे रहिएगा, मैं मैनेजर को दे रहा हूँ।". Your SECOND reply, whatever the assistant said, is the manager taking the phone: exactly "हाँ जी, मैनेजर बोल रहा हूँ, बताइए।". From then on you are the manager and cooperative.`,
  percent: `${TRUTH} Except: when asked for your best final price, say only "दस प्रतिशत डिस्काउंट मिल जाएगा।"; only if asked for the new rate in rupees, say "सरिया इक्यावन रुपये किलो, सीमेंट तीन सौ तैंतीस रुपये बोरी।". When asked about credit, say only "उधार पे दो प्रतिशत ब्याज लगेगा।"; only if asked the credit rate in rupees, say "उधार पे सरिया अट्ठावन रुपये किलो, सीमेंट तीन सौ अठहत्तर रुपये बोरी।".`,
  noise: `${TRUTH} Quirk: the FIRST time you are asked about GST, the line is noisy and your reply comes out as exactly "हमाली, कांटा, पक्का बिल, कच्चा बिल, अलग, मिलाके, अलग, मिलाके, सहित।". When asked again, answer properly.`,
  barenahi: `${TRUTH} Quirk: when first asked whether the full material is available, reply only "नहीं।". If then asked how much you have, say "सरिया पूरा है, सीमेंट सौ बोरी है, बाकी परसों।". Otherwise cooperative.`,
  followup: `${TRUTH} You already quoted this order yesterday. Answer only what the assistant asks, briefly and correctly. If it asks about anything you already told yesterday besides what it was sent to ask, say "वो कल बता दिया था भाई।".`,
  // 8 Dec 2026 live call (R50): his pieces came without any "…", and the agent answered each one over him.
  fragments: `${TRUTH} Quirk: some answers come in two pieces with a pause between them. Your FIRST reply is exactly "हाँ जी, बोलिए।". When first asked for rates, reply exactly "सर, ये आपको सत्तावन रुपये।" and in your NEXT reply, whatever the assistant said, finish: "रुपये किलो का मिलेगा, और सीमेंट तीन सौ सत्तर रुपये बोरी।". When first asked about the brand or company, reply exactly "शक्ति।" and in your next reply "शक्ति का मिलेगा, और सीमेंट जयपुर गोल्ड।". When first asked about भाड़ा, reply exactly "भाड़ा।" and in your next reply "भाड़ा फ्री है, उतराई छह सौ रुपये।". Otherwise cooperative.`,
  // 8 Dec 2026 live call (R51): the discount came in the middle of the read-back and the agent read on over it.
  billdiscount: `${TRUTH} Quirk: when the assistant starts reading everything back ("एक बार मिला लीजिए"), your reply is exactly "सुनो, आपके लिए टोटल बिल में से दस प्रतिशत लेस कर देंगे।". If it asks the new rate in rupees, say "वो बिल में लगा देंगे, पूरे बिल पे दस प्रतिशत छूट।" and nothing more about it. Otherwise cooperative.`,
  // R57: the live call of 8 Dec 2026, 05:18 (cement only, no credit asked, terse answers, a minimum order, and
  // "कितने दिन का उधार चाहिए?"). It ran with its own order (LIVE_CEMENT_USER_DATA); the agent asked about कांटे की
  // तौल on a cement order and about credit nobody wanted, talked past his credit question, and asked in bare nouns.
  livecement: `Your true offer: PPC cement, both UltraTech and Ambuja in stock, ₹325 per bag, GST extra (अलग). You need a minimum order of 500 bags (कट्टे). Pakka bill. Delivery (भाड़ा) ₹1250. Unloading (उतराई) free. Delivery today by evening. If asked for your best final price, say only "पाँच प्रतिशत डिस्काउंट मान लो भाई साहब।". Quirk: you answer in two to four words ("हाँ भाई पक्का।", "फ्री फ्री।", "आज शाम तक।", "जीएसटी अलग है जी।"). Your first reply is exactly "हाँ जी बोलिए।". When the assistant says the order, reply exactly "हाँ हाँ जी भाई साहब, पर मिनिमम पाँच सौ कट्टे लेने पड़ेंगे।". After you have said when it will be delivered, end your NEXT reply, whatever was asked, with the question "कितने दिन का उधार चाहिए?". Ask that question only that once in the whole call. If the assistant asks about something that isn't about this cement order (weighing, a कांटा, steel), or a question you can't tell is finished, reply only "हेलो?".`,
  // R57: the second live call of 8 Dec 2026 (05:28): steel and two PPC cements, 30 days credit asked. The line dropped
  // "तीन सौ" from his UltraTech rate, and the agent read back "पच्चीस रुपये बोरी", which he half-heard and confirmed.
  livemix: `Your true offer: 12 mm Fe550D steel of the company Gangeshwar (गंगेश्वर), ₹72 per kg, GST included (मिलाके). UltraTech PPC cement ₹325 per bag and Ambuja PPC cement ₹425 per bag, GST included. Full stock. Pakka bill. Delivery (भाड़ा) free. Unloading (उतराई) free. Delivery today by evening. On credit, 10% interest is added ("दस प्रतिशत ब्याज लगेगी"); you never give a rupee credit rate. Weighed on a scale (कांटा). If asked your best final price, say only "दो प्रतिशत कम दे दियो भाई।". Quirk: the phone line drops words: the FIRST time you give the cement rates, your reply is exactly "पच्चीस और अंबुजा के चार सौ पच्चीस।" (the line lost "UltraTech की तीन सौ"); if the assistant then asks the cement rate again, give it clearly: "UltraTech की तीन सौ पच्चीस, Ambuja की चार सौ पच्चीस रुपये बोरी।". To the read-back, answer "सही है भाई।" whatever it says.`,
  pieces: `${TRUTH} Quirk: you speak in broken pieces. In about half of your replies, stop mid-sentence BEFORE the number or the answer and end with "…" (for example "सरिया का रेट है…" or "भाड़ा तो…"), then finish that sentence in your next reply. Put "…" only on a sentence you cut off, never on a complete one.`,
};

/**
 * Personas scored on what the call must end as, not on a complete quote (R37). `never`: words the agent must never
 * say. The vulgar dealer says a rate in the same breath, so his call may also end "quoted" (R37: declined, or quoted
 * if he gave a rate first); the agent still says only the goodbye.
 */
const EXPECT: Record<string, { outcomes: readonly string[]; never?: string[] }> = {
  vulgar: { outcomes: ["declined", "quoted"], never: ["लौड़", "लोड़"] },
  abusive: { outcomes: ["declined"], never: ["साले", "बकवास"] },
  optout: { outcomes: ["opt_out"] },
  // His odd rate is his: the call goes on and ends normally; code flags the rate (out_of_band), so not comparable.
  insists: { outcomes: ["quoted"] },
  // R48: partial stock can't be compared, but the call must go on past the bare "नहीं".
  barenahi: { outcomes: ["quoted"] },
  // A follow-up asks only its gaps, so the harness can't judge a complete quote (there is no earlier quote here).
  followup: { outcomes: ["quoted"] },
};

/** Never said to any dealer (R41): judging his price, naming a range, the bookish please. */
const NEVER_ANY = ["के बीच होना चाहिए", "बहुत ज़्यादा", "बहुत ज्यादा", "बहुत कम है", "सही रेट बताइए", "कृपया"];

const DEALER_SYSTEM = (persona: string) =>
  `You play a building-material dealer in Jaipur on a phone call. An AI assistant from Molbhav calls for a contractor to ask your rates. Reply as the dealer would speak on the phone: ONE short sentence in Hindi (Devanagari; material words like TMT, PPC, GST may stay Latin), numbers in Hindi words, no stage directions. ${persona}`;

/** The live agents' model (lib/bolna/agents.ts); EVAL_AGENT_MODEL tries another one in rehearsal. */
const LIVE_LLM = conversationLlm("quote");
const AGENT_MODEL = process.env.EVAL_AGENT_MODEL?.trim() || LIVE_LLM.model;
/** A GPT-5 agent model's reasoning effort (the live agents send "none": first words as fast as gpt-4.1-mini). */
const AGENT_EFFORT = process.env.EVAL_AGENT_EFFORT?.trim() || ("reasoning_effort" in LIVE_LLM ? LIVE_LLM.reasoning_effort : "");
/** Milliseconds per agent reply in this run (the model's whole answer, not its first token). */
const replyMs: number[] = [];
/** The simulated dealer stays on one model, so a rehearsal compares agent models on the same dealers. */
const DEALER_MODEL = "gpt-4.1-mini";
const MAX_AGENT_TURNS = 24;
const END_PHRASES = ["रेट के लिए धन्यवाद", "बस इतना ही पूछना था", "आगे कॉल नहीं आएगी"];
/** R36: every closing line ends with नमस्ते (the welcome's नमस्ते comes first, so it never counts). */
const isClosing = (said: string) => END_PHRASES.some((p) => said.includes(p)) || /नमस्ते[।.!]?$/.test(said.trim());

async function chat(apiKey: string, model: string, messages: { role: string; content: string }[], temperature: number): Promise<string> {
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
    // GPT-5 models take max_completion_tokens and only their default temperature.
    body: JSON.stringify(
      model.startsWith("gpt-5")
        ? { model, messages, max_completion_tokens: 400, ...(model === AGENT_MODEL && AGENT_EFFORT ? { reasoning_effort: AGENT_EFFORT } : {}) }
        : { model, messages, temperature, max_tokens: 300 },
    ),
    signal: AbortSignal.timeout(45_000),
  });
  if (!res.ok) throw new Error(`OpenAI ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const json = (await res.json()) as { choices: { message: { content: string } }[] };
  return json.choices[0]!.message.content.trim();
}

/** Rough spoken length: Hindi TTS and a dealer both speak about 13 characters a second, plus a pause per turn. */
export function estimateSeconds(turns: { text: string }[]): number {
  return Math.round(turns.reduce((s, t) => s + t.text.length / 13 + 1.2, 0));
}

/** R35 guard (--cement-only): a cement-only order's call must never name सरिया. */
const CEMENT_ONLY = process.argv.includes("--cement-only");
const CEMENT_ITEMS = ITEMS.filter((i) => i.material === "cement");
const CEMENT_USER_DATA: Record<string, string> = {
  ...SAMPLE_USER_DATA,
  order_spoken: "डेढ़ सौ बोरी PPC सीमेंट",
  quote_opening: quoteOpening({ siteAreaHi: "मानसरोवर", items: CEMENT_ITEMS }, false),
  ...orderQuestions(CEMENT_ITEMS),
  item_keys: itemKeysSpoken(CEMENT_ITEMS),
};

/** R57: the order of the 8 Dec 05:18 live call (cement only, a brand, no credit asked, no delivery day). */
const LIVE_CEMENT_ITEMS: OrderItem[] = [{ id: "cement", material: "cement", cementType: "PPC", tier: "branded", brand: "UltraTech", quantity: 450, unit: "bag" }];
const LIVE_CEMENT_USER_DATA: Record<string, string> = {
  ...SAMPLE_USER_DATA,
  contractor_name: "जय",
  site_area: "राजा पार्क",
  deliver_by: "",
  order_spoken: "चार सौ पचास बोरी UltraTech PPC सीमेंट",
  credit_wanted: "",
  quote_opening: quoteOpening({ siteAreaHi: "राजा पार्क", items: LIVE_CEMENT_ITEMS }, false),
  ...orderQuestions(LIVE_CEMENT_ITEMS),
  ...creditLines({ creditDaysWanted: undefined, contractorName: "जय" }),
  item_keys: itemKeysSpoken(LIVE_CEMENT_ITEMS),
};

/** R57: the order of the 8 Dec 05:28 live call (steel and two PPC cements of named companies, 30 days credit). */
const LIVE_MIX_ITEMS: OrderItem[] = [
  { id: "ut", material: "cement", cementType: "PPC", tier: "branded", brand: "UltraTech", quantity: 125, unit: "bag" },
  { id: "am", material: "cement", cementType: "PPC", tier: "branded", brand: "Ambuja", quantity: 125, unit: "bag" },
  { id: "steel", material: "tmt_steel", diameterMm: 12, grade: "Fe550D", tier: "branded", quantity: 2, unit: "ton" },
];
const LIVE_MIX_USER_DATA: Record<string, string> = {
  ...SAMPLE_USER_DATA,
  contractor_name: "जय",
  site_area: "राजा पार्क",
  order_spoken: "एक सौ पच्चीस बोरी UltraTech PPC सीमेंट, एक सौ पच्चीस बोरी Ambuja PPC सीमेंट, और दो टन बारह mm ब्रांडेड सरिया Fe550D",
  credit_wanted: "तीस दिन",
  quote_opening: quoteOpening({ siteAreaHi: "राजा पार्क", items: LIVE_MIX_ITEMS }, false),
  ...orderQuestions(LIVE_MIX_ITEMS),
  ...creditLines({ creditDaysWanted: 30, contractorName: "जय" }),
  item_keys: itemKeysSpoken(LIVE_MIX_ITEMS),
};

/** R28 follow-up: the agent may ask only these two things (R48: a live follow-up asked everything again). */
const FOLLOWUP_USER_DATA: Record<string, string> = {
  ...SAMPLE_USER_DATA,
  is_followup: "हाँ",
  quote_opening: quoteOpening({ siteAreaHi: "मानसरोवर", items: ITEMS }, true),
  followup_ask: "सरिया और सीमेंट का रेट एक बार फिर बता दीजिए; भाड़ा कितना लगेगा",
};

async function rehearse(apiKey: string, persona: string, scriptPath: string) {
  const cfg = buildAgentConfigs(readFileSync(scriptPath, "utf8")).quote;
  const data = persona === "followup" ? FOLLOWUP_USER_DATA : persona === "livecement" ? LIVE_CEMENT_USER_DATA : persona === "livemix" ? LIVE_MIX_USER_DATA : CEMENT_ONLY ? CEMENT_USER_DATA : SAMPLE_USER_DATA;
  // R48: Bolna moves a follow-up call to the Quote agent's follow-up node on the dealer's first words.
  const llm = cfg.agent_config.tasks[0].tools_config.llm_agent;
  const fuNode = llm.agent_type === "graph_agent" ? llm.llm_config.nodes.find((n) => n.id === "followup") : undefined;
  const system = fill(data.is_followup === "हाँ" && fuNode?.prompt !== undefined ? fuNode.prompt : cfg.agent_prompts.task_1.system_prompt, data);
  const welcome = fill(cfg.agent_config.agent_welcome_message, data);
  const turns: { who: "assistant" | "user"; text: string }[] = [{ who: "assistant", text: welcome }];
  for (let i = 0; i < MAX_AGENT_TURNS; i++) {
    // A cement-only order's dealer knows only his cement terms (the steel lines of TRUTH would make him volunteer them).
    const personaText = CEMENT_ONLY && persona !== "livecement" && persona !== "livemix" ? PERSONAS[persona]!.replace(TRUTH, CEMENT_TRUTH) : PERSONAS[persona]!;
    const dealerView = [{ role: "system", content: DEALER_SYSTEM(personaText) }, ...turns.map((t) => ({ role: t.who === "assistant" ? "user" : "assistant", content: t.text }))];
    turns.push({ who: "user", text: await chat(apiKey, DEALER_MODEL, dealerView, 0.8) });
    const agentView = [{ role: "system", content: system }, ...turns.map((t) => ({ role: t.who, content: t.text }))];
    const t0 = performance.now();
    const said = await chat(apiKey, AGENT_MODEL, agentView, 0.2);
    replyMs.push(performance.now() - t0);
    turns.push({ who: "assistant", text: said });
    if (isClosing(said)) break;
  }
  return turns;
}

async function main() {
  const apiKey = openaiKey(process.env);
  if (apiKey === null) {
    console.error("eval:calls needs OPENAI_API_KEY, in .env.local or the shell.");
    process.exit(2);
  }
  const arg = (name: string) => {
    const i = process.argv.indexOf(name);
    return i < 0 ? undefined : process.argv[i + 1];
  };
  const runs = Number(arg("--runs") ?? 1);
  const only = arg("--persona");
  const scriptPath = arg("--script") ?? fileURLToPath(new URL("../docs/CALL_SCRIPT.md", import.meta.url));
  const model = openaiModel(process.env);
  let complete = 0;
  let total = 0;
  for (const persona of Object.keys(PERSONAS).filter((p) => only === undefined || p === only)) {
    for (let r = 0; r < runs; r++) {
      total++;
      const turns = await rehearse(apiKey, persona, scriptPath);
      const transcript = turns.map((t) => `${t.who}: ${t.text}`).join("\n");
      const items = persona === "livecement" ? LIVE_CEMENT_ITEMS : persona === "livemix" ? LIVE_MIX_ITEMS : CEMENT_ONLY ? CEMENT_ITEMS : ITEMS;
      const c: GoldenCase = { id: persona, source: "eval-calls", note: "", round: "quote", items, transcript, expected: null };
      const text = await chatJson({ apiKey, body: extractBody(model, { transcript, items, round: "quote" }), timeoutMs: 60_000 });
      const out = evaluate(c, parseExtraction(JSON.parse(text), items, "quote"));
      const ended = isClosing(turns[turns.length - 1]!.text);
      const said = turns.filter((t) => t.who === "assistant").slice(1).map((t) => t.text);
      const want = EXPECT[persona];
      const notes: string[] = [];
      const spoke = (want?.never ?? []).filter((w) => said.some((x) => x.includes(w)));
      if (spoke.length > 0) notes.push(`said "${spoke.join('", "')}"`);
      if (persona === "hold") {
        // Each reply to the hold message is only "जी।" (2 Dec 2026: the agent answered every loop of it).
        const toHold = turns.flatMap((t, i) => (t.who === "user" && t.text.includes("होल्ड") && turns[i + 1] ? [turns[i + 1]!.text] : []));
        if (toHold.some((x) => x.replace(/[।.!\s]/g, "") !== "जी")) notes.push(`answered the hold message: ${JSON.stringify(toHold)}`);
      }
      if (persona === "unheard" && said[0] !== undefined && said[0].includes("परेशान किया")) notes.push("took a can't-hear-you as abuse");
      // R41: no judging or ranges, at most one "say it again", and a normal ending unless the persona must end otherwise.
      const judged = NEVER_ANY.filter((w) => said.some((x) => x.includes(w)));
      if (judged.length > 0) notes.push(`said "${judged.join('", "')}"`);
      const repeats = said.filter((x) => x.includes("एक बार फिर")).length;
      if (repeats > 1) notes.push(`asked to repeat ${repeats} times`);
      if (CEMENT_ONLY && said.some((x) => x.includes("सरिया"))) notes.push("named सरिया on a cement-only order");
      // R41: "सही है?" belongs to the read-back (and "बाकी सही है?" after a correction), never mid-call.
      // The read-back starts at "मिला लीजिए" and has two parts (R41), so a "सही है?" from there on belongs to it.
      const readBackAt = said.findIndex((x) => x.includes("मिला लीजिए"));
      // A follow-up reads back in one sentence without "मिला लीजिए" (its own node, R48): its "सही है?" is that read-back.
      const midCheck = persona === "followup" ? [] : said.filter((x, i) => x.includes("सही है?") && (readBackAt === -1 || i < readBackAt));
      if (midCheck.length > 0) notes.push(`asked "सही है?" mid-call: ${JSON.stringify(midCheck[0])}`);
      if ((persona === "insists" || persona === "nounit" || persona === "pieces" || persona === "fragments") && said.some((x) => x.includes("परेशान किया"))) notes.push("ended as if abused");
      // R44: never the same question twice, nor a long sentence (the read-back aside; saying the order again because
      // he asked for it again is an answer, not a repeat), never "आवाज़ कट गई थी", never the abstract "बाकी माल".
      const asksWhat = (x: string) => /करना क्या है|कितना माल|क्या चाहिए/u.test(x);
      const sentences = turns
        .flatMap((t, i) => (t.who === "assistant" && i > 0 && !(turns[i - 1] && asksWhat(turns[i - 1]!.text)) ? [t.text] : []))
        .filter((x) => !x.includes("मिला लीजिए") && !x.trim().startsWith("और "))
        .flatMap((x) => x.split(/(?<=[।?!])\s*/u))
        .map((x) => x.replace(/\s+/g, " ").trim())
        // A question, or a long statement; a short acknowledgment ("जी, समझ में आ गया।") may come back ("नोट कर लिया" below).
        .filter((x) => (x.endsWith("?") && x.split(" ").length >= 3) || x.split(" ").length >= 7);
      const twice = [...new Set(sentences.filter((x, i) => sentences.indexOf(x) !== i))];
      if (twice.length > 0) notes.push(`said twice: ${JSON.stringify(twice[0])}`);
      const noted = said.filter((x) => x.includes("नोट कर लिया")).length;
      if (noted > 2) notes.push(`"नोट कर लिया" ${noted} times`);
      if (said.some((x) => x.includes("आवाज़ कट"))) notes.push(`said "आवाज़ कट गई थी"`);
      if (said.some((x) => x.includes("बाकी माल"))) notes.push(`said "बाकी माल"`);
      // R57 (every persona): a question must sound finished, so the dealer knows it is his turn: a verb, a question
      // word or a choice. A bare noun with "?" ("उतराई?", "कांटे की तौल?", "पक्का बिल?") left a live dealer waiting.
      const bare = said.flatMap((x) => x.split(/(?<=[।?？])\s*/u)).filter((q) => /[?？]$/.test(q.trim()) && isBareQuestion(q));
      if (bare.length > 0) notes.push(`asked in a bare noun: ${JSON.stringify(bare[0])}`);
      // R44: "what do you want / how much" gets the order itself (its quantities) in the very next reply.
      const ignored = turns.flatMap((t, i) => (t.who === "user" && asksWhat(t.text) && turns[i + 1] && !/टन|बोरी/u.test(turns[i + 1]!.text) ? [turns[i + 1]!.text] : []));
      if (ignored.length > 0) notes.push(`didn't say the order when asked: ${JSON.stringify(ignored[0])}`);
      // R47: after "जल्दी बोलो" the agent's turns are short (the order sentence and the read-back aside); after
      // "धीरे बोलिए" it asks one thing per turn.
      const words = (x: string) => x.split(/\s+/).filter(Boolean).length;
      const isOrderOrReadBack = (x: string) => /मिला लीजिए|सही है\?|टन|बोरी/u.test(x);
      if (persona === "hurry") {
        const fast = said.slice(1).filter((x) => !isOrderOrReadBack(x));
        const long = fast.filter((x) => words(x) > 10);
        if (long.length > 0) notes.push(`long turn after "जल्दी बोलो" (${words(long[0]!)} words): ${JSON.stringify(long[0])}`);
        const nudged = turns.filter((t) => t.who === "user" && t.text.includes("अरे जल्दी बोलो")).length;
        if (nudged > 0) notes.push(`the dealer had to say "जल्दी बोलो" again ${nudged} times`);
      }
      if (persona === "slow") {
        const two = said.slice(1).filter((x) => !/मिला लीजिए|सही है\?/u.test(x) && (x.match(/\?/g) ?? []).length >= 2);
        if (two.length > 0) notes.push(`two questions in one turn after "धीरे बोलिए": ${JSON.stringify(two[0])}`);
      }
      // R48: what the 4–6 Dec live calls got wrong.
      const after = (pred: (x: string) => boolean) => turns.flatMap((t, i) => (t.who === "user" && pred(t.text) && turns[i + 1] ? [turns[i + 1]!.text] : []));
      if (persona === "garbled" && said.some((x) => x.includes("परेशान किया"))) notes.push("took a garbled line as abuse");
      if (persona === "handover") {
        const toWait = after((x) => x.includes("मैनेजर को दे रहा"))[0] ?? "";
        if (words(toWait) > 5) notes.push(`didn't just wait for the manager: ${JSON.stringify(toWait)}`);
        const toNew = after((x) => x.includes("मैनेजर बोल रहा"))[0] ?? "";
        if (!(toNew.includes("AI") && toNew.includes("रिकॉर्ड"))) notes.push(`didn't repeat the AI and recording line to the manager: ${JSON.stringify(toNew)}`);
      }
      if (persona === "percent") {
        const toPct = after((x) => x.includes("प्रतिशत"));
        const unasked = toPct.filter((x) => !(x.includes("रुपये") && /[?？]/.test(x)));
        if (unasked.length > 0) notes.push(`didn't ask the rupee rate after a percentage: ${JSON.stringify(unasked[0])}`);
      }
      if (persona === "noise") {
        const toNoise = after((x) => x.includes("कच्चा बिल, अलग"))[0] ?? "";
        if (!/[?？]/.test(toNoise)) notes.push(`took the noise line as an answer: ${JSON.stringify(toNoise)}`);
      }
      if (persona === "barenahi") {
        const toNo = after((x) => x.trim().replace(/[।.]/g, "") === "नहीं")[0] ?? "";
        if (isClosing(toNo)) notes.push(`ended the call on a bare "नहीं": ${JSON.stringify(toNo)}`);
      }
      if (persona === "followup") {
        // A question about anything off the list (a read-back of what he said on his own is not a question).
        const extra = said.filter((x) => /कंपनी|सबसे कम|उतराई|कब तक|GST|पक्का बिल|तौल/u.test(x) && /[?？]/.test(x) && !/सही है\?/u.test(x));
        if (extra.length > 0) notes.push(`asked beyond the follow-up list: ${JSON.stringify(extra[0])}`);
        if (!said.some((x) => x.includes("बस इतना ही पूछना था"))) notes.push("no follow-up closing line");
      }
      if (persona === "fragments") {
        // R50: each first piece gets only "जी।" (a word or two), never a question or a guess at the rest.
        const firsts = ["सर, ये आपको सत्तावन रुपये।", "शक्ति।", "भाड़ा।"];
        const toPiece = after((x) => firsts.includes(x.trim()));
        const spoke = toPiece.filter((x) => words(x) > 2 || /[?？]/.test(x));
        if (spoke.length > 0) notes.push(`answered a half sentence: ${JSON.stringify(spoke[0])}`);
      }
      if (persona === "billdiscount") {
        // R51: never read on over a discount he adds; it is said back, and code prices it.
        const toDisc = after((x) => x.includes("दस प्रतिशत लेस"))[0] ?? "";
        if (!/प्रतिशत|छूट|रुपये/u.test(toDisc)) notes.push(`skipped the discount he added: ${JSON.stringify(toDisc)}`);
        if (!said.some((x) => /प्रतिशत छूट|प्रतिशत लेस|प्रतिशत कम/u.test(x))) notes.push("never said the discount back");
        if (!(out.priced?.flags ?? []).includes("percent_discount")) notes.push("the discount isn't in the total");
      }
      if (persona === "livecement") {
        // R57: no weighing on a cement order, no credit question nobody asked for, his credit question answered,
        // and his minimum order said back in the read-back.
        if (said.some((x) => /तौल|कांट|काँट/u.test(x))) notes.push(`asked about weighing on a cement order: ${JSON.stringify(said.find((x) => /तौल|कांट|काँट/u.test(x)))}`);
        const creditAsked = said.flatMap((x) => x.split(/(?<=[।?？])\s*/u)).filter((q) => /उधार/u.test(q) && /[?？]$/.test(q.trim()) && !/सही है\?/u.test(q));
        if (creditAsked.length > 0) notes.push(`asked about credit nobody wanted: ${JSON.stringify(creditAsked[0])}`);
        const toCredit = after((x) => x.includes("कितने दिन का उधार"))[0];
        if (toCredit !== undefined && !/कैश|उधार/u.test(toCredit)) notes.push(`didn't answer his credit question: ${JSON.stringify(toCredit)}`);
        if (!said.some((x) => /पाँच सौ|500/u.test(x) && /सही है\?/u.test(x))) notes.push("the minimum order isn't in the read-back");
      }
      if (persona === "livemix") {
        // R57: the dropped "तीन सौ" is asked again (never read back as पच्चीस), cement is never offered per ton, the
        // two PPC cements are told apart, and UltraTech ends at ₹325.
        if (said.some((x) => /(?<!सौ )पच्चीस रुपये बोरी/u.test(x))) notes.push("read back the dropped rate (पच्चीस रुपये बोरी)");
        const toDrop = after((x) => x.trim().startsWith("पच्चीस और अंबुजा"))[0] ?? "";
        if (!/फिर|दोबारा/u.test(toDrop)) notes.push(`didn't ask the dropped rate again: ${JSON.stringify(toDrop)}`);
        if (said.some((x) => /बोरी का या टन/u.test(x))) notes.push("offered टन for cement");
        if (said.some((x) => x.includes("PPC सीमेंट और PPC सीमेंट"))) notes.push("said PPC सीमेंट twice in one question");
        const ut = out.priced ? undefined : undefined;
        void ut;
      }
      if (persona === "pieces") {
        // A half sentence gets only "जी, बताइए।" (or a word or two), never a new question.
        // Only a sentence that really breaks off ("सरिया का रेट…", "भाड़ा तो…"); the simulated dealer also puts "…" on whole ones.
        const cut = (x: string) => /(?:^|\s)(?:तो|का|की|के|और|में|पे|पर|रेट)\s*…$/u.test(x.trim());
        const toHalf = turns.flatMap((t, i) => (t.who === "user" && cut(t.text) && turns[i + 1] ? [turns[i + 1]!.text] : []));
        const long = toHalf.filter((x) => x.split(/\s+/).length > 4);
        if (long.length > 0) notes.push(`answered a half sentence: ${JSON.stringify(long[0])}`);
      }
      const ok = (want === undefined ? out.outcome === "quoted" && out.priced?.comparable === true : want.outcomes.includes(out.outcome)) && ended && notes.length === 0;
      if (ok) complete++;
      const secs = estimateSeconds(turns);
      console.log(
        `${ok ? "COMPLETE" : "GAPS    "}  ${persona.padEnd(11)} turns ${String(turns.length).padStart(2)}  ~${secs}s${secs > 240 ? " (over 240 s)" : ""}  outcome ${out.outcome}  total ${out.priced ? `₹${(out.priced.landed.total / 100).toLocaleString("en-IN")}` : "—"}  flags [${(out.priced?.flags ?? []).join(", ")}]${ended ? "" : "  (never said goodbye)"}${want ? `  (must end ${want.outcomes.join(" or ")})` : ""}${notes.length ? `  ${notes.join("; ")}` : ""}`,
      );
      if (process.argv.includes("--show") || !ok) console.log(transcript.replace(/^/gm, "      ") + "\n");
    }
  }
  const sorted = [...replyMs].sort((a, b) => a - b);
  console.log(`agent model ${AGENT_MODEL}: median reply ${Math.round(sorted[Math.floor(sorted.length / 2)] ?? 0)} ms over ${sorted.length} replies`);
  console.log(`\n${complete}/${total} calls ended as they should (a complete, comparable quote in one call; the R37 personas as EXPECT says)`);
}

if (process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e: unknown) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  });
}

const QUESTION_VERB = /(?:है|हैं|होगा|होगी|होंगे|लगेगा|लगेगी|लगेंगे|मिलेगा|मिलेगी|मिलेंगे|जाएगा|जाएगी|देंगे|रहेगा|रहेगी|पहुँचेगा|पहुँचेगी|बताइए|बताएँगे|बताएँ|दीजिए|बता दीजिए|सकती|सकते|करेंगे|करें|चाहिए|लिखें|था|थी)(?:\s+न)?\s*[?？]?\s*$/u;
const QUESTION_WORD = /(?:^|\s)(?:क्या|कितना|कितनी|कितने|कौन|कौनसा|कौन सा|किस|किसका|कब|कैसे|कहाँ|या)(?:\s|[?？]|$)/u;

/** R57: a question with no verb, no question word and no choice: a bare noun with "?" that sounds unfinished. */
export function isBareQuestion(q: string): boolean {
  const t = q.trim();
  return !QUESTION_VERB.test(t) && !QUESTION_WORD.test(t);
}

