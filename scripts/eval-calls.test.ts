// The rehearsal's sample order (no OpenAI call): it fills every variable a live call gets, so the rehearsed
// agent never sees a "{name}" left in its prompt (before 2 Dec 2026 R35's variables were missing here).
import { describe, expect, test } from "vitest";
import { buildAgentConfigs } from "../lib/bolna/agents";
import { USER_DATA_KEYS } from "../lib/bolna/userData";
import { readCallScript } from "./bolnaEnv";
import { fill, PERSONAS, SAMPLE_USER_DATA } from "./eval-calls";

describe("eval:calls sample order", () => {
  test("has every user_data key and leaves no variable unfilled in the Quote prompt or welcome", () => {
    expect(Object.keys(SAMPLE_USER_DATA).sort()).toEqual([...USER_DATA_KEYS].sort());
    const quote = buildAgentConfigs(readCallScript()).quote;
    expect(fill(quote.agent_prompts.task_1.system_prompt, SAMPLE_USER_DATA)).not.toMatch(/\{[a-z_]+\}/);
    expect(fill(quote.agent_config.agent_welcome_message, SAMPLE_USER_DATA)).not.toMatch(/\{[a-z_]+\}/);
  });

  test("the R37 personas are part of the rehearsal", () => {
    expect(Object.keys(PERSONAS)).toEqual(expect.arrayContaining(["hold", "unheard", "vulgar", "abusive", "optout", "insists", "nounit", "pieces"]));
  });
});
