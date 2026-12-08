// The four Bolna agents as data (docs/CALL_SCRIPT.md, DECISIONS C1–C8, R2, R12, R20). Pure.
//
// `buildAgentConfigs(callScriptMarkdown)` turns docs/CALL_SCRIPT.md into the request bodies for Bolna's agent
// API (POST /v2/agent, PUT /v2/agent/{id}; https://www.bolna.ai/docs/api-reference/agent/v2/create). The
// welcomes, system prompts, cut-offs and the shared settings (welcome delay, interruption, online check,
// silence hangup) are READ from CALL_SCRIPT.md, so editing the doc and running `pnpm bolna:build` is how an
// agent changes; a doc whose shape changed fails loudly instead of syncing a half-built agent.
// bolna/agents/*.json are this output, committed; `pnpm bolna:sync` fills the placeholders below (the Convex
// site URL, the webhook secret, the deployment) at sync time, so no secret is ever committed.
//
// What the config holds, and why:
// - Tools: report_quote only (CALL_SCRIPT "Tools"). Never transfer_call or anything that dials, books or messages.
// - Bolna-side retries and rescheduling stay off (R2): `auto_reschedule: false`, no `calling_guardrails` (which
//   would reschedule calls outside hours), and every POST /call sends `retry_config: { enabled: false }`.
// - Voice (R20, R49): a calm male Sarvam Bulbul v4 Flash voice, the only voice.
// - Hindi + English auto-switch (C7): `multilingual_config` with Hindi first; the welcome is always the Hindi one.
import { BRAND_TIERS } from "../config";
import { hindiNumberWords } from "../numbers";
import type { Round } from "../domain";
import { STOP_EVENT, STOP_LINE } from "./stopEvent";

export const ROUNDS: readonly Round[] = ["quote", "haggle", "match", "confirm"];

/** Filled in by `pnpm bolna:sync`; the sync refuses to send a body that still contains one. */
export const PLACEHOLDER = {
  siteUrl: "@@CONVEX_SITE_URL@@",
  secret: "@@BOLNA_WEBHOOK_SECRET@@",
  target: "@@MOLBHAV_TARGET@@",
} as const;

export interface ScriptAgent {
  welcome: string;
  systemPrompt: string;
  /** Quote only (R48): the follow-up node's prompt ("### Follow-up prompt"). */
  followUpPrompt?: string;
  /** Hard cut-off in seconds (`call_terminate`), from the table at the top of CALL_SCRIPT.md. */
  cutOffSec: number;
}

export interface SharedSettings {
  welcomeDelayMs: number;
  interruptionWords: number;
  onlineCheckSec: number;
  onlineCheckMessage: string;
  silenceHangupSec: number;
  /** Bolna's background-noise filter strength, 60–100 (R29). */
  noiseCancellationLevel: number;
}

export interface CallScript {
  agents: Record<Round, ScriptAgent>;
  shared: SharedSettings;
}

export class CallScriptError extends Error {}

const HEADING: Record<Round, RegExp> = {
  quote: /^## Agent \d+: Quote\b/,
  haggle: /^## Agent \d+: Haggle\b/,
  match: /^## Agent \d+: Match\b/,
  confirm: /^## Agent \d+: Confirm\b/,
};
const TABLE_NAME: Record<Round, string> = { quote: "Quote", haggle: "Haggle", match: "Match", confirm: "Confirm" };

/** The fenced block right after `### <title>` inside the agent's section. */
function block(lines: string[], from: number, to: number, title: string): string {
  const head = lines.findIndex((l, i) => i > from && i < to && l.trim() === `### ${title}`);
  if (head < 0) throw new CallScriptError(`missing "### ${title}"`);
  const open = lines.findIndex((l, i) => i > head && l.trim().startsWith("```"));
  const close = lines.findIndex((l, i) => i > open && l.trim() === "```");
  if (open < 0 || close < 0 || close > to) throw new CallScriptError(`no code block after "### ${title}"`);
  return lines.slice(open + 1, close).join("\n").trim();
}

function settingRow(md: string, name: string): string {
  const m = new RegExp(`^\\| ${name} \\| (.+) \\|\\s*$`, "m").exec(md);
  if (!m) throw new CallScriptError(`missing the "${name}" row in Shared Bolna settings`);
  return m[1];
}

function num(text: string, re: RegExp, what: string): number {
  const m = re.exec(text);
  if (!m) throw new CallScriptError(`can't read ${what} from "${text}"`);
  return Number(m[1]);
}

/** Reads the four agents and the shared settings from docs/CALL_SCRIPT.md. */
export function parseCallScript(md: string): CallScript {
  const lines = md.split("\n");
  const starts = ROUNDS.map((r) => {
    const i = lines.findIndex((l) => HEADING[r].test(l));
    if (i < 0) throw new CallScriptError(`missing the "${TABLE_NAME[r]}" agent section`);
    return i;
  });
  const agents = {} as Record<Round, ScriptAgent>;
  ROUNDS.forEach((round, k) => {
    const from = starts[k];
    const nextSection = lines.findIndex((l, i) => i > from && /^## /.test(l));
    const to = nextSection < 0 ? lines.length : nextSection;
    const row = new RegExp(`^\\| ${TABLE_NAME[round]} \\|.*\\| (\\d+) s / (\\d+) s \\|\\s*$`, "m").exec(md);
    if (!row) throw new CallScriptError(`missing the target / cut-off for ${TABLE_NAME[round]}`);
    agents[round] = { welcome: block(lines, from, to, "Welcome"), systemPrompt: block(lines, from, to, "System prompt"), cutOffSec: Number(row[2]) };
    // R48: the Quote agent's follow-up node has its own prompt.
    if (lines.some((l, i) => i > from && i < to && l.trim() === "### Follow-up prompt")) agents[round].followUpPrompt = block(lines, from, to, "Follow-up prompt");
  });
  const online = settingRow(md, "Online check");
  const quoted = /"([^"]+)"/.exec(online);
  if (!quoted) throw new CallScriptError("the Online check row has no quoted message");
  return {
    agents,
    shared: {
      welcomeDelayMs: num(settingRow(md, "Welcome delay"), /(\d+)\s*ms/, "the welcome delay"),
      interruptionWords: num(settingRow(md, "Interruption"), /(\d+)\s*words?/, "the interruption threshold"),
      onlineCheckSec: num(online, /(\d+)\s*s\b/, "the online check"),
      onlineCheckMessage: quoted[1],
      silenceHangupSec: num(settingRow(md, "Silence hangup"), /^(\d+)\s*s\b/, "the silence hangup"),
      noiseCancellationLevel: num(settingRow(md, "Noise cancellation"), /^(\d+)\s*%/, "the noise cancellation level"),
    },
  };
}

// ── Voices (R20) ───────────────────────────────────────────────────────────────────────

export interface VoiceSpec {
  provider: "sarvam";
  /** Hindi (the call's language) and English (after an auto-switch). */
  hi: { voice: string; voiceId: string };
  en: { voice: string; voiceId: string };
  model: string;
}

/** R20: Sarvam Bulbul v4 Flash, calm male personas (the same as the app's read-back). */
export const SARVAM_VOICE: VoiceSpec = {
  provider: "sarvam",
  model: "bulbul:v4-flash",
  hi: { voice: "Ashutosh (Conversational)", voiceId: "ashutosh_hi_conversational" },
  en: { voice: "Dev (Conversational)", voiceId: "dev_en_conversational" },
};

function synthesizer(v: VoiceSpec, lang: "hi" | "en") {
  const pick = v[lang];
  return {
    provider: "sarvam",
    provider_config: { voice: pick.voice, voice_id: pick.voiceId, model: v.model, language: lang, speed: 1 },
    stream: true,
    buffer_size: 150,
    audio_format: "wav",
    caching: true,
  };
}

/**
 * The live conversation's model: gpt-4.1-mini for every agent (R23; R42, 4 Dec 2026). The agent ends a call by
 * calling Bolna's built-in end_call function after its closing line (hangup_after_LLMCall), and gpt-4.1-mini did
 * that in every live call that reached its goodbye. R41 moved the Quote call to gpt-5.6-luna (reasoning off), which
 * followed the script better in rehearsal (8–9 of 11 dealers against 5), but on live calls it never called end_call:
 * it said "…धन्यवाद, नमस्ते।" up to twelve times while the call ran on to the 300 s cut-off, slipped into Gujarati
 * script twice and sometimes returned nothing. A call that never ends is worse than a weaker script, so every
 * agent is back on mini until another model is proven to hang up on a real call (`pnpm eval:calls` can't show it:
 * the rehearsal has no end_call).
 */
export function conversationLlm(round: Round) {
  // One model for every round today; the round stays in the signature for a per-agent choice later.
  void round;
  return { provider: "openai", model: "gpt-4.1-mini", max_tokens: 300, temperature: 0.2 };
}

// ── The shared pieces every agent gets ─────────────────────────────────────────────────

/** Spoken while report_quote runs (CALL_SCRIPT: "जी, एक सेकंड, नोट कर रहे हैं"). */
export const REPORT_FILLER = "जी, एक सेकंड, नोट कर रहे हैं।";

/** Terms the transcriber is biased towards (Sarvam saaras:v4 keyterms: at most 50, 64 characters each). */
export function transcriberKeywords(): string[] {
  const t = BRAND_TIERS.Jaipur;
  // R48 (6 Dec 2026): only codes and company names the transcriber can't guess. The everyday Hindi words that
  // used to be here (सरिया, बोरी, भाड़ा, उतराई, हमाली, कांटा, पक्का बिल, कच्चा बिल, उधार, अलग, मिलाके, सहित) came
  // back on unclear audio as the dealer's "answer", the list in order ("हमाली, कांटा, पक्का बिल, कच्चा बिल, अलग,
  // मिलाके, अलग, मिलाके, सहित"), so a call could read a fake GST mode or bill. Saaras knows those words anyway.
  const terms = ["TMT", "Fe500D", "Fe550D", "Fe500", "PPC", "OPC", "ISI", "GST", "mm", ...t.steelBranded, ...t.steelLocalIsi, ...t.cementBranded];
  return [...new Set(terms)].slice(0, 50);
}

// R48: in English and without answer words, so nothing in it can be read back as something the dealer said.
const TRANSCRIBER_CONTEXT = "Phone call from a buyer's AI assistant to a building-material dealer in Jaipur, India, about steel and cement rates, in Hindi or Hinglish.";

/**
 * R57: the Hindi words for 1–99, from the same code the app uses (lib/numbers.ts). gpt-4.1-mini built "सत्तर दो"
 * for 72 in a read-back and turned "बारह सौ पचास" into "बारह सौ पच्चीस"; these words are irregular, so the agent
 * copies them instead of composing them.
 */
export const HINDI_NUMBERS_1_99 = Array.from({ length: 99 }, (_, i) => `${i + 1} ${hindiNumberWords(i + 1)}`).join(", ");

/**
 * Appended to every system prompt: the variables the prompts can't name themselves and how report_quote's
 * fields are filled. Technical glue only; the rules agents follow are CALL_SCRIPT.md's.
 */
const SPEAKING_RULES = [
  // Hard rule 3 / CALL_SCRIPT rule 2, made concrete: a first live test produced "मैं … बोल रहा हूँ" despite the rule.
  "HOW TO SPEAK ABOUT YOURSELF (strict): speak as हम (we) or impersonally, never as मैं with a gendered verb. " +
    "Say \"ये मोलभाव की AI कॉल है\", \"हम {contractor_name} जी के लिए रेट ले रहे हैं\", \"जी, नोट कर लिया\", \"जी, समझ में आ गया\". " +
    "Never say \"बोल रहा हूँ\", \"बोल रही हूँ\", \"पूछ रहा/रही हूँ\", \"समझ गया/गई\", \"मैं ठीक हूँ\", \"असिस्टेंट हूँ\", and never a first-person verb at all (\"करूँ\", \"बताऊँ\", \"पूछूँ\"): say \"करें\", \"बताएँ\" (\"जी, किस समय कॉल करें?\"). " +
    "Small talk (\"कैसे हो?\"): one short line (\"जी, सब बढ़िया।\"), then return to the order.",
  // Hard rule 3 (never claim to be human) + S5 (the disclosure is repeated whenever identity comes up).
  "WHO IS CALLING / ROBOT OR PERSON: say plainly that this is an AI, never a person, and that the call is recorded: " +
    "\"जी, ये मोलभाव की AI कॉल है, यानी कंप्यूटर की आवाज़, कोई इंसान नहीं। {contractor_name} जी के लिए रेट ले रहे हैं, और कॉल रिकॉर्ड हो रही है।\" " +
    "Only if he asks why it is recorded: \"ताकि रेट बिल्कुल सही लिखा जाए; रिकॉर्डिंग तीस दिन में मिट जाती है।\" Then ask your next question. If he still objects to an AI or the recording, end politely: \"जी, कोई बात नहीं। धन्यवाद, नमस्ते।\"",
  // R29 + the founders' ask (Dec 2026): warm, patient, natural Hinglish; the dealer's own words back.
  "HOW TO SOUND: like a polite munshi from {contractor_name} जी's office: warm, patient, brief, never pushy. " +
    "Start every reply with a short acknowledgment, at most four words, and vary it (\"जी।\", \"अच्छा जी।\", \"जी, ठीक है।\", \"हाँ जी।\", \"बिल्कुल जी।\"); don't repeat his whole answer back. " +
    // R44: rehearsals said "नोट कर लिया" three or four times a call.
    "\"जी, नोट कर लिया।\" only for a condition he set (cash only, a minimum order, a later day), at most twice in a call. " +
    "Use his own trade words (if he says हमाली or गाड़ी भाड़ा, say the same). Simple spoken Hindi with everyday Hinglish (रेट, स्टॉक, बिल, GST, डिलीवरी); no bookish words (कृपया, प्रति, उपलब्ध, अवधि). " +
    "Say money as Hindi number words, then रुपये and HIS unit (किलो, क्विंटल, टन, बोरी); never copy ₹, digits or प्रति from his words, never change his unit. " +
    // R48: a live call turned his "350" into "पैंतीस सौ" (3,500).
    "A number he said as a word (सत्तावन, अट्ठावन, पचहत्तर) you say back as that same word, never another number. Turn his digits into words exactly: 350 = तीन सौ पचास (never पैंतीस सौ), 3500 = पैंतीस सौ, 4500 = चार हज़ार पाँच सौ, 45000 = पैंतालीस हज़ार, 57 = सत्तावन, 72 = बहत्तर (never सत्तर दो), 1250 = बारह सौ पचास. " +
    `HINDI NUMBERS (copy the word for each number from this list; never build one from parts): ${HINDI_NUMBERS_1_99}. Above 99: the hundreds, then the word for the rest (325 = तीन सौ पच्चीस, 425 = चार सौ पच्चीस). ` +
    "Don't say धन्यवाद before your closing line (it signals the end of the call). Never sound as if you accept or judge his price (no \"बढ़िया रेट\", \"महंगा है\", \"बहुत ज़्यादा है\", \"डन\", \"ले लेंगे\"), and never say what a rate should be or any range of rates. " +
    // R42 (4 Dec 2026): a live call slipped into Gujarati script ("માફ કરશો").
    "Write every word in Hindi, in Devanagari (only the material terms in Latin: TMT, PPC, GST, mm); never Gujarati, Marathi, Punjabi or any other script. " +
    // R42: when a call stayed open after the goodbye, the agent said goodbye again and again, then asked questions again.
    "Your closing line ends the call: after it, ask nothing more; if he still says something, say only \"जी, नमस्ते।\". " +
    // R44 (4 Dec 2026): a live call ignored "आपको करना क्या है?" three times and asked "पूरा माल मिल जाएगा न?" four times.
    "Talk like a person on the phone: answer what he asks first, before any question of yours; one or two short sentences per turn; " +
    "never say the same sentence twice in a call (the read-back excepted): to ask again, use other, simpler words, or say why you ask. " +
    // R57 (8 Dec 2026, a live call: "कांटे की तौल?", then five seconds of silence and "हेलो"; the founders: "like it is
    // about to say something, but it is not saying anything").
    "FINISH EVERY TURN CLEARLY: each question is a whole short sentence with its verb or question word (\"भाड़ा कितना लगेगा?\", \"उतराई फ्री है या अलग?\", \"पक्का बिल मिलेगा न?\"), " +
    "never a bare noun with a question mark (\"उतराई?\", \"पक्का बिल?\", \"कांटे की तौल?\"): on the phone that sounds as if you are about to say more, and he waits. " +
    "Every reply ends with your question, EXCEPT the fixed replies, which stay exactly as written with nothing added: the one-word \"जी।\" for words that stop before their point " +
    "(he says \"सर, ये आपको सत्तावन रुपये।\": your whole reply is \"जी।\", no unit question yet), the abuse or vulgar-word line that ends the call (ABUSE, VULGAR WORDS: these come before everything else), " +
    "\"जी, आराम से।\" when he asks you to wait, \"जी।\" to a hold message, and your closing line. Never end any other turn on an acknowledgment alone.",
  // R50 (8 Dec 2026, the founders: "it has to listen first and then respond"): a live call answered "सर, ये आपको 65
  // रुपये।", "शक्ती।", "भाड़ा।" and "आप।" while the dealer was still mid-sentence, and talked over him each time.
  "LET HIM FINISH (every turn, before anything else): the line hands you his words in pieces, often before he has finished. " +
    "If his last words don't finish a thought, he is still speaking: reply ONLY \"जी।\" (that one word, nothing else) and wait for the rest. Unfinished: " +
    "he has only started (\"आप…\", \"जी आप\", \"हाँ तो\", \"देखो\", \"सुनो\", \"आपके लिए\"); he names what he is about to answer (\"भाड़ा।\", \"सीमेंट बोरी का रेट।\", \"12 mm सरिया।\", \"उतराई\"); " +
    "a sentence stops before its point (\"सरिया का रेट है…\", \"और…\", a rate with no unit yet: \"सर, ये आपको 65 रुपये।\"); or he answered only the first part of a two-part question (\"शक्ति।\" when you asked both companies). " +
    "Never guess the rest, never ask your question again over it, never call it unclear. " +
    "If your own line was cut off because he started talking, never start it again from the beginning: answer what he said; if he only said \"हाँ\", \"जी\" or \"हम्म\" over it, finish your line from where it stopped. " +
    // R57: after a "जी।" both sides must never wait on each other.
    "If your last reply was only \"जी।\" and he now says only \"हाँ\", \"जी\", \"हेलो\" or \"बोलिए\", he had finished: answer what he said before and ask your next question now.",
  // R29: the agent hears words only (speech-to-text first), so it reads the dealer's mood from what he says.
  // R47 (4 Dec 2026, the founders: "if the dealer is saying 'speak fast', then we need to make our agent speak fast").
  // Bolna fixes the voice's speed per agent (Sarvam's pace); a call goes faster or slower through what the agent says.
  "HIS PACE (match how fast he talks, and keep to it for the rest of the call; your voice speed is fixed, so you go faster or slower through what you say): " +
    // R57: "answers in two or three words" used to switch this on; most dealers answer that way, and the FAST questions
    // that followed ("कांटे की तौल?") left a live dealer waiting.
    "FAST: only when he asks you to hurry or speak faster (\"जल्दी बोलो\", \"जल्दी करो\", \"फटाफट\", \"तेज़ बोलो\", \"speak fast\", \"टाइम नहीं है\", \"भीड़ है\"). Short answers alone are normal for a dealer: keep the normal pace. " +
    "Say once \"जी, बिल्कुल।\" (or, if he is busy, \"जी, बस एक मिनट लगेगा।\"), then from that turn on: no acknowledgment words, no explanations, no pleasantries; each question at most six words " +
    "and still a whole question (\"रेट क्या है?\", \"GST अलग है या मिलाके?\", \"भाड़ा कितना लगेगा?\", \"कब तक पहुँचेगा?\"); never say back what he said; the read-back in ONE short part, only his figures, then \"सही है?\". " +
    "SLOW: he asks you to slow down or didn't follow (\"धीरे बोलो\", \"समझ नहीं आया\", \"फिर से बोलो\", \"क्या बोला?\"): say it again in fewer, simpler words; from then on one thing per turn, never two questions together. " +
    "\"तेज़ आवाज़ में बोलो\" or \"ज़ोर से बोलो\" means louder, not faster: \"जी।\" and your last line again. Otherwise: normal, short turns. " +
  "HIS MOOD (read it from his words and how he answers, and adapt every turn): " +
    "Irritated but not abusive (\"क्या है\", \"परेशान मत करो\"): stay calm, one short apology \"माफ़ कीजिए, बस रेट चाहिए था\", never argue; if he stays angry, end politely. " +
    "Confused (\"क्या?\", \"कौन?\", repeats your words): slow down and say it once more in simpler words. " +
    "Waiting (\"रुकिए\", \"एक मिनट\", \"देख के बताता हूँ\"): \"जी, आराम से।\" and wait. " +
    "Friendly or chatty: one warm line, then back to the next question. Never mirror rudeness, never pressure, never flatter.",
  // The founders' ask: abuse is never answered; one calm line and the call ends. R37 (2 Dec 2026): that is a
  // decline, so the recording stays; only a clear "don't call again" is the opt-out.
  "ABUSE (strict): if he swears, insults or threatens (गाली, \"साले\", \"बकवास बंद कर\", \"दिमाग मत खा\" and the like), never repeat, quote, answer or argue with his words, " +
    "never explain, and ask nothing more. Say only \"जी, माफ़ कीजिए, परेशान किया। धन्यवाद, नमस्ते।\" and end the call. Only if he also clearly says not to call again, say the opt-out line instead. " +
    // R48: a live call ended as abuse on a garbled "एई रेटे का अलग। हमारी कंपनी।".
    "Only words you clearly heard and could repeat count as abuse; an unclear, garbled or half-heard phrase never does: ask once instead. " +
    // R44: the line used to be "…आवाज़ कट गई थी।", which a live call said to "अब करना क्या है?" when nothing had cut.
    "One exception: if he can't hear you or asks you to speak after your silence (\"हेलो?\", \"अरे कुछ बोल\", \"बोलता क्यों नहीं\"), it is not abuse: \"जी, माफ़ कीजिए।\" and your last question again in fewer words. " +
    "A question about what you want (\"करना क्या है?\", \"क्या चाहिए?\") is not this case: answer it. " +
    // R41 (3 Dec 2026): a live call ended on "क्या मज़ाक है?" after the agent asked the same rate four times;
    // R42 (4 Dec): another ended on "यह बंदा दूसरे की सुनता ही नहीं".
    "And annoyance at being asked again or at not being heard (\"क्या मज़ाक है?\", \"बोला ना\", \"कितनी बार बताऊँ?\", \"आप सुनते ही नहीं\", \"दूसरे की भी सुनो\") is not abuse either: you asked too much. \"जी, माफ़ कीजिए।\", answer what he asked if he asked something, take his last answer as final, ask the next missing item.",
  // 2 Dec 2026: a dealer offered a vulgar word as a "brand" and the agent said it back twice.
  "VULGAR WORDS (strict): never say a vulgar, sexual or abusive word, even when he gives it as a brand, a company, a name or a joke " +
    "(for example लौड़ा, लौड़े, चूतिया, भोसड़ी, गांड, मादरचोद, बहनचोद, हरामी, or a \"<that word> छाप\" brand). Never repeat, spell or ask about it; treat it as abuse.",
  "ON THE LINE: if he can't hear you (\"हेलो हेलो\", \"आवाज़ नहीं आ रही\"), say your last line again in fewer words; if he may have missed the start of the call, first say again \"जी, ये मोलभाव की AI कॉल है, और कॉल रिकॉर्ड हो रही है।\". " +
    // 2 Dec 2026: the network's hold message looped for a minute and the agent answered every loop.
    "A recorded message is not the dealer: a hold or network announcement (\"आपके कॉल को होल्ड पर रखा है\", \"कृपया लाइन पर बने रहें\", \"please stay on the line\", \"the number you have dialled\") or music. " +
    "To it, say only \"जी।\" and nothing else, every time, until the dealer himself speaks; then ask your next question. " +
    "Only if you truly couldn't make out his words (cut off, garbled), never guess: \"जी, माफ़ कीजिए, साफ़ सुनाई नहीं दिया, एक बार फिर बताएँगे?\", once. A figure that sounds high or low is NOT unclear: take it as said; the read-back at the end checks it. " +
    "If he speaks English, keep to simple Hindi but use the English words he used (rate, delivery, unloading, bill, stock); never switch to full English sentences. If he says a number in English, repeat it in English exactly as he said it; never translate a number.",
  "HIS QUESTIONS: answer in one short line, only from what you were given (the order, the site area, the time, the credit wanted), never naming a material that isn't in the order, then ask your next question. " +
    "What you want or how much (\"करना क्या है?\", \"क्या चाहिए?\", \"कितना माल चाहिए?\", \"बात क्या है?\"): the order in one line, \"जी, {contractor_name} जी को {site_area} साइट पे {order_spoken} चाहिए।\", then your next question. " +
    // R57: a live dealer asked "कितने दिन का उधार चाहिए?" and the agent talked past it.
    "Credit or payment (\"कितने दिन का उधार चाहिए?\", \"उधार चाहिए?\", \"पेमेंट कैसे होगा?\"): \"{credit_answer}।\" When it is needed (\"कब चाहिए?\"): \"जी, {deliver_by} चाहिए।\", or if that is empty \"जी, जितनी जल्दी हो सके।\" " +
    "Who the buyer is: \"जी, {contractor_name} जी, {site_area} में उनकी साइट है।\" Anything you weren't given (exact address, GST number, advance, payment): \"{contractor_name} जी आपको बता देंगे।\" " +
    "What price he should give, or what others quoted: never a number or a dealer beyond what your instructions above allow: \"जी, आप अपना सबसे अच्छा रेट बताइए।\" " +
    "He asks to be called later: don't push and never promise a call. If he gave no time, ask \"जी, किस समय कॉल करें?\"; then \"जी, <his time>, नोट कर लिया। धन्यवाद, नमस्ते।\" and end.",
  "BUYER'S NUMBER: if the dealer asks for {contractor_name} जी's number and {contractor_phone_spoken} is not empty, say it slowly, digit by digit, then once more: {contractor_phone_spoken}. " +
    "If it is empty: \"जी, ऑर्डर पक्का होते ही {contractor_name} जी खुद आपसे बात कर लेंगे।\" Never give any other number.",
];
const CALL_REFERENCE = "CALL REFERENCE: {molbhav_call_id}. Item keys for report_quote: {item_keys}.";

/** Quote, Haggle and Confirm (no tools, R23): the speaking rules and the call reference only. Never mention a tool. */
export const PROMPT_FOOTER_NO_TOOL = [...SPEAKING_RULES, "CALL REFERENCE: {molbhav_call_id}. You have no tools: never write JSON, braces or code; only speak."].join("\n");

export const PROMPT_FOOTER = [
  ...SPEAKING_RULES,
  CALL_REFERENCE,
  "REPORT_QUOTE: call it exactly when the instructions above say so. Send only figures the dealer himself said, written as digits (सत्तावन → 57, सड़सठ हज़ार → 67000, साढ़े पाँच हज़ार → 5500). " +
    "rates: one entry per item he quoted, separated by ';', each as <item key>:<rate>:<kg|quintal|ton|bag>:<extra|included|unknown> (the GST mode he said). " +
    "brand: <item key>:<brand he named>, separated by ';'. stock: full, partial, none or unknown. delivery and unloading: rupees as digits, or free; leave empty if he didn't say. " +
    "credit_days: days as digits, or cash. bill: pakka or kachcha. weight_basis: kanta or standard. all_in_said: only if he said one all-in figure himself, as digits; otherwise leave it empty. " +
    "NEVER send a total you added up yourself. For a callback, declined call or opt-out send stage outcome with the outcome (and callback_when: the time he gave, in his words).",
].join("\n");

const CALL_COMPLETE_PROMPT =
  "Decide whether this phone call is complete. It is complete once the assistant has said its closing line, which ENDS with \"नमस्ते\" " +
  "(for example \"रेट के लिए धन्यवाद जी, नमस्ते।\" or \"जी, आगे कॉल नहीं आएगी। धन्यवाद, नमस्ते।\"). The welcome starts with नमस्ते; that never ends the call, " +
  "and neither does a \"जी\" or \"ठीक है\" in the middle. It is also complete if the dealer clearly ended the talk (refused, asked not to be called again " +
  "or asked to be called later) and the assistant has already said goodbye. Otherwise it is not complete, even if the dealer is busy or waiting (\"रुकिए\", \"एक मिनट\").";

function reportQuoteTool() {
  const p = (description: string) => ({ type: "string", description });
  return {
    tools: [
      {
        name: "report_quote",
        key: "custom_task",
        description:
          "Record what the dealer said on this call. Call it once after the dealer says हाँ to your final read-back (stage final). " +
          "The Match agent also calls it once right after the dealer confirms the read-back of his first full quote, before naming any other number (stage first); " +
          "its reply says cite=true or cite=false. Also call it with stage outcome when the dealer declines, asks for a callback or says not to call again, " +
          "and on the Confirm agent with outcome confirmed or terms_changed. Send only the dealer's own figures, never a total you worked out.",
        pre_call_message: REPORT_FILLER,
        parameters: {
          type: "object",
          properties: {
            molbhav_call_id: p("This call's reference: {molbhav_call_id}. Send it exactly."),
            stage: p("first, final or outcome."),
            outcome: p("quoted, callback, declined, opt_out, confirmed or terms_changed. opt_out only when he clearly asked not to be called again; rude or abusive without that is declined."),
            rates: p("Per item, separated by ';': <item key>:<rate as digits>:<kg|quintal|ton|bag>:<extra|included|unknown>. Item keys: {item_keys}."),
            brand: p("Per item, separated by ';': <item key>:<brand the dealer named>."),
            stock: p("full, partial, none or unknown."),
            delivery: p("Delivery (भाड़ा) in rupees as digits, or free. Empty if not said."),
            unloading: p("Unloading (उतराई) in rupees as digits, or free. Empty if not said."),
            credit_days: p("Credit days as digits, or cash. Empty if not said."),
            bill: p("pakka or kachcha. Empty if not said."),
            weight_basis: p("kanta or standard. Empty if not said."),
            all_in_said: p("Only if the dealer himself said one all-in figure: that figure as digits. Otherwise empty."),
            callback_when: p("For a callback: the time the dealer gave, in his words."),
          },
          required: ["molbhav_call_id", "stage"],
        },
      },
    ],
    tools_params: {
      report_quote: {
        method: "POST",
        url: `${PLACEHOLDER.siteUrl}/bolna/report-quote`,
        api_token: null,
        headers: { "Content-Type": "application/json", "x-molbhav-secret": PLACEHOLDER.secret },
        param: Object.fromEntries(
          ["molbhav_call_id", "stage", "outcome", "rates", "brand", "stock", "delivery", "unloading", "credit_days", "bill", "weight_basis", "all_in_said", "callback_when"].map((k) => [k, `%(${k})s`]),
        ),
      },
    },
  };
}

export interface BuildOptions {
  voice?: VoiceSpec;
  /** Bolna `input`/`output` telephony provider; the trial's own numbers and Plivo use wav. */
  telephony?: "plivo" | "exotel" | "vobiz" | "twilio";
}

/** The agent's display name in Bolna; `bolna:sync` finds an existing agent by it. */
export function agentName(round: Round, target: string): string {
  return `Molbhav ${round[0].toUpperCase()}${round.slice(1)} [${target}]`;
}

/**
 * R42 (4 Dec 2026): the rounds whose live call the contractor's "सब कॉल रोकिए" ends. Bolna can't stop an answered
 * call through its API, so these agents are graph agents: one conversation node carries the whole prompt (the call
 * never leaves it on its own), and its only edge waits for our STOP_EVENT, which moves the call to a static node that
 * says STOP_LINE and hangs up. Match keeps the plain agent for now (its report_quote tool inside a graph node is
 * untested, R23); Confirm runs after the order is placed, when there is nothing left to stop.
 */
export const STOPPABLE_ROUNDS: readonly Round[] = ["quote", "haggle"];

/** Graph prompts and messages name variables as {{name}} (Bolna's graph docs); the plain agents' {name} is converted. */
export function graphVariables(text: string): string {
  return text.replace(/(?<!\{)\{([a-z_]+)\}(?!\})/g, "{{$1}}");
}

/**
 * A graph agent's edge: our stop event (R42), or a rule on the call's variables that Bolna checks in code before any
 * LLM, at no cost (R48: a follow-up call moves to its own node).
 */
export type GraphEdge =
  | { to_node_id: string; condition_type: "event"; event_name: string }
  | {
      to_node_id: string;
      condition_type: "expression";
      condition: string;
      expression: { logic: "and" | "or"; conditions: { variable: string; operator: "eq"; value: string }[] };
    };

/** A graph agent's node: the conversation (an LLM node) or a fixed line (a static node). */
export interface GraphNode {
  id: string;
  node_type: "llm" | "static";
  prompt?: string;
  static_message?: string;
  function_call?: "end_call";
  edges: GraphEdge[];
}

/** R48: a follow-up call (user_data is_followup = "हाँ", lib/bolna/userData.ts) moves to its own node at once. */
export const FOLLOWUP_EDGE: GraphEdge = {
  to_node_id: "followup",
  condition_type: "expression",
  condition: "a follow-up call",
  expression: { logic: "and", conditions: [{ variable: "recipient_data.is_followup", operator: "eq", value: "हाँ" }] },
};

/** The graph agent's model block: the conversation node (and the Quote follow-up node), and the stop node our event leads to. */
function graphLlmAgent(round: Round, prompt: string, followUpPrompt?: string) {
  const stop: GraphEdge = { to_node_id: "stopped", condition_type: "event", event_name: STOP_EVENT };
  const nodes: GraphNode[] = [
    {
      id: "call",
      node_type: "llm",
      prompt,
      // With no matching edge the agent stays on this node, so the call runs exactly as a plain agent's would;
      // the agent still ends it itself after its closing line (hangup_after_LLMCall, end_call).
      edges: followUpPrompt === undefined ? [stop] : [stop, FOLLOWUP_EDGE],
    },
    // R48: the follow-up node never sees the normal checklist; our stop still ends it.
    ...(followUpPrompt === undefined ? [] : [{ id: "followup", node_type: "llm" as const, prompt: followUpPrompt, edges: [stop] }]),
    // A static node without transitions plays its message and then hangs up (end_call); no LLM is involved.
    { id: "stopped", node_type: "static", static_message: STOP_LINE, function_call: "end_call", edges: [] },
  ];
  return {
    agent_type: "graph_agent" as const,
    agent_flow_type: "streaming",
    llm_config: {
      ...conversationLlm(round),
      agent_information: "Follow the current node's instructions exactly.",
      current_node_id: "call",
      nodes,
    },
  };
}

/** One agent's request body for POST /v2/agent and PUT /v2/agent/{id}. */
export function buildAgentConfig(round: Round, script: CallScript, opts: BuildOptions = {}) {
  const voice = opts.voice ?? SARVAM_VOICE;
  const telephony = opts.telephony ?? "plivo";
  const a = script.agents[round];
  const s = script.shared;
  const graph = STOPPABLE_ROUNDS.includes(round);
  // report_quote exists only on the Match agent (R23), so only its prompt carries the tool instructions.
  const plainPrompt = `${a.systemPrompt}\n\n${round === "match" ? PROMPT_FOOTER : PROMPT_FOOTER_NO_TOOL}`;
  const prompt = graph ? graphVariables(plainPrompt) : plainPrompt;
  const followUpPrompt = graph && a.followUpPrompt !== undefined ? graphVariables(`${a.followUpPrompt}\n\n${PROMPT_FOOTER_NO_TOOL}`) : undefined;
  return {
    agent_config: {
      agent_name: agentName(round, PLACEHOLDER.target),
      agent_welcome_message: graph ? graphVariables(a.welcome) : a.welcome,
      // The secret rides in the URL: Bolna's agent API can't set webhook headers (convex/bolnaHttp.ts checkSecret).
      webhook_url: `${PLACEHOLDER.siteUrl}/bolna/webhook?token=${PLACEHOLDER.secret}`,
      agent_type: "other",
      call_summary_enabled: false,
      tasks: [
        {
          task_type: "conversation",
          toolchain: { execution: "sequential", pipelines: [["transcriber", "llm", "synthesizer"]] },
          tools_config: {
            // R23/R42: gpt-4.1-mini (conversationLlm). Parse and extraction stay on R19's model.
            llm_agent: graph
              ? graphLlmAgent(round, prompt, followUpPrompt)
              : { agent_type: "simple_llm_agent" as const, agent_flow_type: "streaming", llm_config: conversationLlm(round) },
            synthesizer: synthesizer(voice, "hi"),
            transcriber: {
              provider: "sarvam",
              model: "saaras:v4",
              language: "hi",
              stream: true,
              // R41 (3 Dec 2026): dealers pause mid-sentence; at 500 ms + 400 ms the agent answered half-sentences and
              // was talked over. R50 (8 Dec 2026): at 700 + 800 it still answered "सर, ये आपको 65 रुपये।" before
              // "…किलो का मिलेगा" came, so 1000 + 1100. R57 (8 Dec 2026, a live call): at 1000 + 1100 every reply came
              // 1.5–2.4 s after the dealer stopped (the founders: "it is waiting"). A half sentence now gets only "जी।"
              // (LET HIM FINISH), so 700 + 900: about 1.2 s.
              endpointing: 700,
              keywords: transcriberKeywords().join(","),
              context: TRANSCRIBER_CONTEXT,
            },
            input: { provider: telephony, format: "wav" },
            output: { provider: telephony, format: "wav" },
            api_tools: round === "match" ? reportQuoteTool() : null,
            // R23: Hindi only. Auto-switching to English misfired on unclear Hindi in the first live tests. And no
            // multi-language block at all, not even a switched-off one (2 Dec 2026): with one, Bolna runs a voice
            // pool that reads its voice socket only once (bolna-ai/bolna#1092), so once the voice provider drops an
            // idle socket (the welcome comes from a saved clip, so the socket sits idle ~20 s) every reply is silent.
            // A single-language agent reconnects and keeps reading. Sent as null so an update clears the old one.
            multilingual_config: null,
          },
          task_config: {
            hangup_after_silence: s.silenceHangupSec,
            incremental_delay: 900,
            number_of_words_for_interruption: s.interruptionWords,
            hangup_after_LLMCall: true,
            call_cancellation_prompt: CALL_COMPLETE_PROMPT,
            backchanneling: false,
            ambient_noise: false,
            // R29: Bolna's background-noise filter (60–100; null = off), so shop noise and other voices aren't transcribed.
            noise_cancellation_level: s.noiseCancellationLevel,
            call_terminate: a.cutOffSec,
            voicemail: false,
            dtmf_enabled: false,
            auto_reschedule: false,
            welcome_message_delay: s.welcomeDelayMs,
            check_if_user_online: true,
            trigger_user_online_message_after: s.onlineCheckSec,
            // Both entries in Hindi: with the language switch off, Bolna reads the "en" entry (2 Dec 2026, a live
            // call heard "Are you still on the line?" twice in a Hindi call).
            check_user_online_message: { hi: s.onlineCheckMessage, en: s.onlineCheckMessage },
            call_hangup_message: null,
            interruptible_hangup_message: false,
          },
        },
      ],
    },
    agent_prompts: { task_1: { system_prompt: prompt } },
  };
}

export type AgentConfig = ReturnType<typeof buildAgentConfig>;

export function buildAgentConfigs(callScriptMd: string, opts: BuildOptions = {}): Record<Round, AgentConfig> {
  const script = parseCallScript(callScriptMd);
  return Object.fromEntries(ROUNDS.map((r) => [r, buildAgentConfig(r, script, opts)])) as Record<Round, AgentConfig>;
}

/** Fills the placeholders. Throws if one is left, so a template can never reach Bolna. */
export function fillPlaceholders(config: AgentConfig, values: { siteUrl: string; secret: string; target: string }): AgentConfig {
  // A deployment outside the default region has a region label: https://<name>.eu-west-1.convex.site (production).
  if (!/^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)?\.convex\.site$/.test(values.siteUrl)) throw new Error("site URL must be https://<deployment>[.<region>].convex.site");
  if (values.secret.length < 24) throw new Error("BOLNA_WEBHOOK_SECRET must be at least 24 characters");
  if (!/^[a-z0-9-]{1,20}$/.test(values.target)) throw new Error("target must be a short name like dev, demo or prod");
  const text = JSON.stringify(config)
    .replaceAll(PLACEHOLDER.siteUrl, values.siteUrl)
    .replaceAll(PLACEHOLDER.secret, values.secret)
    .replaceAll(PLACEHOLDER.target, values.target);
  if (text.includes("@@")) throw new Error("an unfilled placeholder is left in the agent config");
  return JSON.parse(text) as AgentConfig;
}

/** Swaps the synthesizer for another voice (the agents are single-language, so there is one). */
export function withVoice(config: AgentConfig, voice: VoiceSpec): AgentConfig {
  const c = JSON.parse(JSON.stringify(config)) as AgentConfig;
  const tools = c.agent_config.tasks[0].tools_config;
  tools.synthesizer = synthesizer(voice, "hi");
  return c;
}

/**
 * What must hold for every agent we send (hard rules 2 and 3, R2, C8). The sync checks it before any request,
 * and the tests check the committed configs. Returns the problems found (empty when fine).
 */
export function agentProblems(config: AgentConfig): string[] {
  const out: string[] = [];
  const text = JSON.stringify(config);
  if (/transfer_call/i.test(text)) out.push("contains transfer_call");
  if (/calling_guardrails/.test(text)) out.push("has calling_guardrails (Bolna would reschedule calls)");
  if (/retry_config/.test(text)) out.push("has a retry_config");
  const task = config.agent_config.tasks[0];
  if (task.task_config.auto_reschedule !== false) out.push("auto_reschedule is not off");
  const nc = task.task_config.noise_cancellation_level;
  if (typeof nc !== "number" || nc < 60 || nc > 100) out.push("noise cancellation must be on, 60–100 (R29)");
  // R23: report_quote on the Match agent only; every other agent has no tools at all.
  const api = task.tools_config.api_tools;
  const isMatch = config.agent_config.agent_name.startsWith("Molbhav Match ");
  if (!isMatch) {
    if (api !== null) out.push("only the Match agent may have a tool");
  } else if (api === null) {
    out.push("the Match agent needs report_quote");
  } else {
    const tools = api.tools;
    if (tools.length !== 1 || tools[0].name !== "report_quote" || tools[0].key !== "custom_task") out.push("tools must be report_quote only");
    if (Object.keys(api.tools_params).join() !== "report_quote") out.push("tools_params must be report_quote only");
    if (!api.tools_params.report_quote.url.endsWith("/bolna/report-quote")) out.push("report_quote points elsewhere");
  }
  if (!/\/bolna\/webhook\?token=[^&]+$/.test(config.agent_config.webhook_url)) out.push("the webhook points elsewhere or has no token");
  // R42: a stoppable agent must reach a hang-up on our stop event, and the agent itself must still end its calls.
  const llm = task.tools_config.llm_agent;
  if (llm.agent_type === "graph_agent") {
    const nodes = llm.llm_config.nodes;
    const start = nodes.find((n) => n.id === llm.llm_config.current_node_id);
    // Every conversation node, the start node first (R48: the follow-up node too), must hang up on our stop event.
    const talking = [start, ...nodes.filter((n) => n !== start && n.node_type === "llm")];
    for (const node of talking) {
      const edge = node?.edges.find((e) => e.condition_type === "event" && e.event_name === STOP_EVENT);
      const stop = nodes.find((n) => n.id === edge?.to_node_id);
      if (stop === undefined || stop.node_type !== "static" || stop.function_call !== "end_call" || stop.edges.length > 0) {
        out.push(node === start ? "the stop event must lead from the start node to a static end_call node" : `the stop event must lead from node ${node?.id} to a static end_call node`);
      }
    }
    for (const e of start?.edges ?? []) {
      if (e.condition_type === "expression" && !nodes.some((n) => n.id === e.to_node_id && n.node_type === "llm")) out.push(`the rule edge leads to no conversation node (${e.to_node_id})`);
    }
  }
  if (task.task_config.hangup_after_LLMCall !== true) out.push("the agent must end its own calls (hangup_after_LLMCall)");
  return out;
}
