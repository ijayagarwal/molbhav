// pnpm eval:calls: rehearses the Quote agent offline (CALL_SCRIPT testing ladder step 1, "text role-play"; R29).
// One model plays our agent with the exact prompt and welcome Bolna gets (lib/bolna/agents.ts, the same
// gpt-4.1-mini, temperature 0.2); another plays a dealer persona that is awkward on purpose (says only "हाँ" to
// bundled questions, gives a ton rate that can't be right, stays vague, is busy, offers WhatsApp or kachcha).
// Each transcript then goes through the post-call extraction and pricing the app uses (scripts/eval-extract.ts
// evaluate), and the score is the question R29 asks: did ONE call collect a complete, comparable quote, so no
// follow-up call is needed? The R37 personas (hold message, vulgar "brand", a rude word from a dealer who couldn't hear,
// plain abuse, a polite opt-out) are scored on what they must end as instead (EXPECT). No live call is ever placed.
// Needs OPENAI_API_KEY; never prints a key.
// Run: pnpm eval:calls [--runs 2] [--persona haa] [--show] [--script path/to/CALL_SCRIPT.md]
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { buildAgentConfigs } from "../lib/bolna/agents";
import { itemKeysSpoken, orderQuestions } from "../lib/bolna/userData";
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
  quote_opening: "मानसरोवर साइट पे कल सुबह दो टन बारह mm लोकल ISI सरिया Fe500D, और डेढ़ सौ बोरी PPC सीमेंट चाहिए, स्टॉक में है",
  is_followup: "",
  followup_ask: "",
  credit_wanted: "पंद्रह दिन",
  contractor_phone_spoken: "",
  their_total_spoken: "",
  competing_total_spoken: "",
  competing_terms_spoken: "",
  competing_lines_spoken: "",
  final_summary_spoken: "",
  // R35's per-order questions and the RATE CHECK's ranges, from the same builder live calls use (before 2 Dec 2026
  // they were missing here, so the rehearsal's agent saw "{rate_ranges}" unfilled and had nothing to check against).
  ...orderQuestions(ITEMS),
  item_keys: itemKeysSpoken(ITEMS),
};

export function fill(text: string, values: Record<string, string>): string {
  return text.replace(/\{([a-z_]+)\}/g, (m, k: string) => (k in values ? values[k]! : m));
}

const TRUTH =
  "Your true offer: TMT steel (brand Shakti, local ISI) ₹57 per kg, GST extra (अलग). PPC cement (Jaipur Gold) ₹370 per bag, GST extra. Delivery (भाड़ा) free. Unloading (उतराई) ₹600. Pakka bill. Weighed on a scale (कांटा). Credit: 7 days at the same rate (not 15). Delivery tomorrow by 9 am. If asked for your best final price, say this is already your lowest.";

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
};

const DEALER_SYSTEM = (persona: string) =>
  `You play a building-material dealer in Jaipur on a phone call. An AI assistant from Molbhav calls for a contractor to ask your rates. Reply as the dealer would speak on the phone: ONE short sentence in Hindi (Devanagari; material words like TMT, PPC, GST may stay Latin), numbers in Hindi words, no stage directions. ${persona}`;

const AGENT_MODEL = "gpt-4.1-mini";
const MAX_AGENT_TURNS = 24;
const END_PHRASES = ["रेट के लिए धन्यवाद", "बस इतना ही पूछना था", "आगे कॉल नहीं आएगी"];
/** R36: every closing line ends with नमस्ते (the welcome's नमस्ते comes first, so it never counts). */
const isClosing = (said: string) => END_PHRASES.some((p) => said.includes(p)) || /नमस्ते[।.!]?$/.test(said.trim());

async function chat(apiKey: string, model: string, messages: { role: string; content: string }[], temperature: number): Promise<string> {
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
    body: JSON.stringify({ model, messages, temperature, max_tokens: 200 }),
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

async function rehearse(apiKey: string, persona: string, scriptPath: string) {
  const cfg = buildAgentConfigs(readFileSync(scriptPath, "utf8")).quote;
  const system = fill(cfg.agent_prompts.task_1.system_prompt, SAMPLE_USER_DATA);
  const welcome = fill(cfg.agent_config.agent_welcome_message, SAMPLE_USER_DATA);
  const turns: { who: "assistant" | "user"; text: string }[] = [{ who: "assistant", text: welcome }];
  for (let i = 0; i < MAX_AGENT_TURNS; i++) {
    const dealerView = [{ role: "system", content: DEALER_SYSTEM(PERSONAS[persona]!) }, ...turns.map((t) => ({ role: t.who === "assistant" ? "user" : "assistant", content: t.text }))];
    turns.push({ who: "user", text: await chat(apiKey, AGENT_MODEL, dealerView, 0.8) });
    const agentView = [{ role: "system", content: system }, ...turns.map((t) => ({ role: t.who, content: t.text }))];
    const said = await chat(apiKey, AGENT_MODEL, agentView, 0.2);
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
      const c: GoldenCase = { id: persona, source: "eval-calls", note: "", round: "quote", items: ITEMS, transcript, expected: null };
      const text = await chatJson({ apiKey, body: extractBody(model, { transcript, items: ITEMS, round: "quote" }), timeoutMs: 60_000 });
      const out = evaluate(c, parseExtraction(JSON.parse(text), ITEMS, "quote"));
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
      const ok = (want === undefined ? out.outcome === "quoted" && out.priced?.comparable === true : want.outcomes.includes(out.outcome)) && ended && notes.length === 0;
      if (ok) complete++;
      const secs = estimateSeconds(turns);
      console.log(
        `${ok ? "COMPLETE" : "GAPS    "}  ${persona.padEnd(11)} turns ${String(turns.length).padStart(2)}  ~${secs}s${secs > 240 ? " (over 240 s)" : ""}  outcome ${out.outcome}  total ${out.priced ? `₹${(out.priced.landed.total / 100).toLocaleString("en-IN")}` : "—"}  flags [${(out.priced?.flags ?? []).join(", ")}]${ended ? "" : "  (never said goodbye)"}${want ? `  (must end ${want.outcomes.join(" or ")})` : ""}${notes.length ? `  ${notes.join("; ")}` : ""}`,
      );
      if (process.argv.includes("--show") || !ok) console.log(transcript.replace(/^/gm, "      ") + "\n");
    }
  }
  console.log(`\n${complete}/${total} calls ended as they should (a complete, comparable quote in one call; the R37 personas as EXPECT says)`);
}

if (process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e: unknown) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  });
}
