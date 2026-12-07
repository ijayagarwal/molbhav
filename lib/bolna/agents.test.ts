import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";
import { USER_DATA_KEYS } from "./userData";
import { CALL_TERMINATE_SEC } from "./status";
import {
  agentProblems,
  buildAgentConfigs,
  CallScriptError,
  fillPlaceholders,
  FOLLOWUP_EDGE,
  graphVariables,
  parseCallScript,
  PLACEHOLDER,
  ROUNDS,
  SARVAM_VOICE,
  STOPPABLE_ROUNDS,
  transcriberKeywords,
  withVoice,
} from "./agents";
import { STOP_EVENT, STOP_LINE } from "./stopEvent";

const CALL_SCRIPT = readFileSync(fileURLToPath(new URL("../../docs/CALL_SCRIPT.md", import.meta.url)), "utf8");
const committed = (r: string) => JSON.parse(readFileSync(fileURLToPath(new URL(`../../bolna/agents/${r}.json`, import.meta.url)), "utf8"));

describe("the agents are built from docs/CALL_SCRIPT.md (R12)", () => {
  const built = buildAgentConfigs(CALL_SCRIPT);

  test("bolna/agents/*.json are exactly what `pnpm bolna:build` makes from the current CALL_SCRIPT.md", () => {
    for (const r of ROUNDS) expect(committed(r)).toEqual(JSON.parse(JSON.stringify(built[r])));
  });

  test("shared settings come from the doc (C6)", () => {
    expect(parseCallScript(CALL_SCRIPT).shared).toEqual({
      welcomeDelayMs: 700,
      interruptionWords: 2,
      onlineCheckSec: 12,
      onlineCheckMessage: "जी, आप लाइन पे हैं?",
      silenceHangupSec: 20,
      noiseCancellationLevel: 85,
    });
    const task = built.quote.agent_config.tasks[0];
    expect(task.task_config).toMatchObject({ welcome_message_delay: 700, number_of_words_for_interruption: 2, trigger_user_online_message_after: 12, hangup_after_silence: 20, noise_cancellation_level: 85 });
    // R41, R50: the dealer's pauses mid-sentence are not the end of his turn.
    expect(task.task_config.incremental_delay).toBe(1100);
    expect(task.tools_config.transcriber.endpointing).toBe(1000);
  });

  test("each agent's cut-off is the doc's, and the watchdog uses the same numbers", () => {
    const script = parseCallScript(CALL_SCRIPT);
    for (const r of ROUNDS) {
      expect(script.agents[r].cutOffSec).toBe(CALL_TERMINATE_SEC[r]);
      expect(built[r].agent_config.tasks[0].task_config.call_terminate).toBe(CALL_TERMINATE_SEC[r]);
    }
  });

  test("the welcome and prompt are the doc's, word for word, plus the shared footer", () => {
    const script = parseCallScript(CALL_SCRIPT);
    for (const r of ROUNDS) {
      // Graph agents (R42) name variables {{name}}; nothing else changes.
      const as = (t: string) => (STOPPABLE_ROUNDS.includes(r) ? graphVariables(t) : t);
      expect(built[r].agent_config.agent_welcome_message).toBe(as(script.agents[r].welcome));
      expect(built[r].agent_prompts.task_1.system_prompt.startsWith(as(script.agents[r].systemPrompt))).toBe(true);
    }
  });

  test("R42: 'सब कॉल रोकिए' can end a live Quote or Haggle call: our stop event leads to a static goodbye that hangs up", () => {
    expect([...STOPPABLE_ROUNDS]).toEqual(["quote", "haggle"]);
    for (const r of ROUNDS) {
      const llm = built[r].agent_config.tasks[0].tools_config.llm_agent;
      if (!STOPPABLE_ROUNDS.includes(r)) {
        expect(llm.agent_type).toBe("simple_llm_agent");
        continue;
      }
      if (llm.agent_type !== "graph_agent") throw new Error(`${r} must be a graph agent`);
      const { nodes, current_node_id } = llm.llm_config;
      const call = nodes.find((n) => n.id === current_node_id)!;
      // The conversation node is the whole prompt; its ways out are our event and, on the Quote agent, the follow-up rule (R48).
      expect(call).toMatchObject({ node_type: "llm", prompt: built[r].agent_prompts.task_1.system_prompt });
      const stopEdge = { to_node_id: "stopped", condition_type: "event", event_name: STOP_EVENT };
      expect(call.edges).toEqual(r === "quote" ? [stopEdge, FOLLOWUP_EDGE] : [stopEdge]);
      if (r === "quote") {
        const fu = nodes.find((n) => n.id === "followup")!;
        expect(fu).toMatchObject({ node_type: "llm", edges: [stopEdge] });
        expect(fu.prompt).toMatch(/ASK ONLY THESE/);
        expect(fu.prompt).toMatch(/\{\{followup_ask\}\}/);
        expect(fu.prompt).toMatch(/बस इतना ही पूछना था/);
        expect(fu.prompt).not.toMatch(/CHECKLIST|BEST PRICE/);
        expect(fu.prompt).not.toMatch(/(?<!\{)\{[a-z_]+\}(?!\})/);
      }
      expect(nodes.find((n) => n.id === "stopped")).toEqual({ id: "stopped", node_type: "static", static_message: STOP_LINE, function_call: "end_call", edges: [] });
      // Graph prompts and the welcome use {{name}} only: a single-brace variable would be read out literally.
      for (const t of [call.prompt!, built[r].agent_config.agent_welcome_message]) {
        expect(t).not.toMatch(/(?<!\{)\{[a-z_]+\}(?!\})/);
        expect(t).toMatch(/\{\{contractor_name\}\}/);
      }
      expect(agentProblems(built[r])).toEqual([]);
    }
    // A graph agent whose event leads nowhere is refused before it reaches Bolna.
    const broken = JSON.parse(JSON.stringify(built.quote));
    broken.agent_config.tasks[0].tools_config.llm_agent.llm_config.nodes[0].edges = [];
    expect(agentProblems(broken).join()).toMatch(/stop event/);
    // R48: the follow-up node must hang up on our stop event too.
    const noStopFu = JSON.parse(JSON.stringify(built.quote));
    noStopFu.agent_config.tasks[0].tools_config.llm_agent.llm_config.nodes.find((n: { id: string }) => n.id === "followup").edges = [];
    expect(agentProblems(noStopFu).join()).toMatch(/node followup/);
  });

  test("R42: the stop line is polite, says why, ends with नमस्ते (the end of a call) and has no gendered first-person verb", () => {
    expect(STOP_LINE).toMatch(/^जी, माफ़ कीजिए/);
    expect(STOP_LINE).toMatch(/ऑर्डर अभी रुक गया है/);
    expect(STOP_LINE).toMatch(/नमस्ते।$/);
    expect(STOP_LINE).not.toMatch(/रहा हूँ|रही हूँ|गया हूँ|गई हूँ|मैं /);
    expect(STOP_LINE).not.toMatch(/\{/);
    // CALL_SCRIPT.md documents the same words.
    expect(CALL_SCRIPT).toContain(STOP_LINE);
  });

  test("every {variable} the agents use is one we fill in user_data (or a Bolna system variable)", () => {
    const known = new Set<string>([...USER_DATA_KEYS, "execution_id"]);
    for (const r of ROUNDS) {
      const text = `${built[r].agent_config.agent_welcome_message}\n${built[r].agent_prompts.task_1.system_prompt}`;
      for (const m of text.matchAll(/\{([a-z_]+)\}/g)) expect(known.has(m[1]), `${r}: {${m[1]}}`).toBe(true);
    }
  });

  test("hard rules hold for every agent: report_quote on Match only (R23), no transfer, Bolna retries and rescheduling off (R2, C8)", () => {
    for (const r of ROUNDS) {
      expect(agentProblems(built[r])).toEqual([]);
      const task = built[r].agent_config.tasks[0];
      expect(task.task_config.auto_reschedule).toBe(false);
      const api = task.tools_config.api_tools;
      if (r !== "match") {
        expect(api).toBeNull();
        // No tool means no tool instructions: the prompt must never invite JSON (a tool call was once spoken aloud).
        expect(built[r].agent_prompts.task_1.system_prompt).not.toMatch(/REPORT_QUOTE|report_quote/);
        continue;
      }
      expect(api!.tools_params.report_quote).toMatchObject({ method: "POST", url: `${PLACEHOLDER.siteUrl}/bolna/report-quote` });
      expect(api!.tools_params.report_quote.headers["x-molbhav-secret"]).toBe(PLACEHOLDER.secret);
    }
    const bad = JSON.parse(JSON.stringify(built.match));
    bad.agent_config.tasks[0].tools_config.api_tools.tools.push({ name: "transfer_call", key: "transfer_call" });
    expect(agentProblems(bad).join()).toMatch(/transfer_call/);
    const toolOnQuote = JSON.parse(JSON.stringify(built.quote));
    toolOnQuote.agent_config.tasks[0].tools_config.api_tools = built.match.agent_config.tasks[0].tools_config.api_tools;
    expect(agentProblems(toolOnQuote).join()).toMatch(/only the Match agent/);
  });

  test("R23: Hindi only (no auto-switch to English) on a non-reasoning conversation model", () => {
    for (const r of ROUNDS) {
      const tools = built[r].agent_config.tasks[0].tools_config;
      // No multi-language block at all (Bolna #1092: a voice pool goes mute after its socket reconnects).
      expect(tools.multilingual_config).toBeNull();
      // R42: every agent on gpt-4.1-mini, the model that ends calls through Bolna's end_call (luna never did, live).
      expect(tools.llm_agent.llm_config).toMatchObject({ model: "gpt-4.1-mini", temperature: 0.2 });
      expect(tools.llm_agent.llm_config).not.toHaveProperty("reasoning_effort");
      // The agent itself ends the call after its closing line (Bolna's end_call), so this must stay on.
      expect(built[r].agent_config.tasks[0].task_config.hangup_after_LLMCall).toBe(true);
    }
  });

  test("R20, R49: a calm male Sarvam voice, the only voice", () => {
    const synth = built.quote.agent_config.tasks[0].tools_config.synthesizer;
    expect(synth).toMatchObject({ provider: "sarvam", provider_config: { voice_id: "ashutosh_hi_conversational", model: "bulbul:v4-flash", language: "hi", speed: 1 } });
    for (const r of ROUNDS) expect(built[r].agent_config.tasks[0].tools_config.synthesizer.provider).toBe("sarvam");
    // The sync swaps in the catalogue's exact display name (resolveVoice); nothing else about the agent changes.
    const named = withVoice(built.quote, { ...SARVAM_VOICE, hi: { voice: "Ashutosh", voiceId: "ashutosh_hi_conversational" } }).agent_config.tasks[0].tools_config;
    expect(named.synthesizer.provider_config).toMatchObject({ voice: "Ashutosh", voice_id: "ashutosh_hi_conversational" });
    expect(named.multilingual_config).toBeNull();
    expect(built.quote.agent_config.tasks[0].tools_config.transcriber).toMatchObject({ provider: "sarvam", model: "saaras:v4", language: "hi" });
  });

  test("the online check speaks Hindi whichever language entry Bolna reads", () => {
    const task = built.quote.agent_config.tasks[0].task_config;
    expect(task.check_user_online_message.hi).toBe("जी, आप लाइन पे हैं?");
    expect(task.check_user_online_message.en).toBe(task.check_user_online_message.hi);
  });

  test("Sarvam keyterms stay inside its limits (50 terms, 64 characters)", () => {
    const k = transcriberKeywords();
    expect(k.length).toBeLessThanOrEqual(50);
    expect(k.every((t) => t.length <= 64)).toBe(true);
  });

  test("placeholders are filled at sync time, and a bad value or a leftover placeholder is refused", () => {
    const filled = fillPlaceholders(built.quote, { siteUrl: "https://happy-otter-123.convex.site", secret: "x".repeat(32), target: "dev" });
    const text = JSON.stringify(filled);
    expect(text).not.toContain("@@");
    expect(filled.agent_config.agent_name).toBe("Molbhav Quote [dev]");
    expect(filled.agent_config.webhook_url).toBe(`https://happy-otter-123.convex.site/bolna/webhook?token=${"x".repeat(32)}`);
    expect(() => fillPlaceholders(built.quote, { siteUrl: "http://evil.example", secret: "x".repeat(32), target: "dev" })).toThrow();
    // Production lives in a region: its site URL has a region label.
    expect(fillPlaceholders(built.quote, { siteUrl: "https://cheery-tortoise-144.eu-west-1.convex.site", secret: "x".repeat(32), target: "prod" }).agent_config.webhook_url).toMatch(/^https:\/\/cheery-tortoise-144\.eu-west-1\.convex\.site\/bolna\/webhook\?token=/);
    expect(() => fillPlaceholders(built.quote, { siteUrl: "https://a.b.c.convex.site", secret: "x".repeat(32), target: "prod" })).toThrow();
    expect(() => fillPlaceholders(built.quote, { siteUrl: "https://a.convex.site", secret: "short", target: "dev" })).toThrow();
  });

  test("a CALL_SCRIPT.md that lost a section fails loudly", () => {
    expect(() => parseCallScript(CALL_SCRIPT.replace("### System prompt", "### Prompt"))).toThrow(CallScriptError);
    expect(() => parseCallScript(CALL_SCRIPT.replace("## Agent 3: Match", "## Agent 3: Matching"))).toThrow(CallScriptError);
    expect(() => parseCallScript(CALL_SCRIPT.replace("| Welcome delay | 700 ms", "| Welcome delay | short"))).toThrow(CallScriptError);
  });
});
