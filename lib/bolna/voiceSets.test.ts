import { describe, expect, test } from "vitest";
import sets from "../../bolna/voice-sets.json";
import { activeVoice, voiceAgentId, voicesAvailable } from "./voiceSets";

describe("voice sets (R20)", () => {
  test("finds the deployment from its active quote agent and returns the other voice's agents there", () => {
    expect(activeVoice(sets.dev.sarvam.quote)).toBe("sarvam");
    expect(activeVoice(sets.prod.elevenlabs.quote)).toBe("elevenlabs");
    expect(voicesAvailable(sets.prod.sarvam.quote)).toEqual(["sarvam", "elevenlabs"]);
    // Dev's active set never reaches production's agents, and the reverse.
    expect(voiceAgentId(sets.dev.sarvam.quote, "elevenlabs", "match")).toBe(sets.dev.elevenlabs.match);
    expect(voiceAgentId(sets.prod.sarvam.quote, "elevenlabs", "quote")).toBe(sets.prod.elevenlabs.quote);
    expect(voiceAgentId(sets.prod.elevenlabs.quote, "sarvam", "confirm")).toBe(sets.prod.sarvam.confirm);
  });

  test("an unknown or empty active id matches nothing", () => {
    expect(activeVoice("")).toBeNull();
    expect(activeVoice("not-an-agent")).toBeNull();
    expect(voicesAvailable("not-an-agent")).toEqual([]);
    expect(voiceAgentId("not-an-agent", "sarvam", "quote")).toBeNull();
  });
});
