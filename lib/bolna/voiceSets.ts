// The two complete agent sets per deployment, identical but for the voice (R20), as bolna/voice-sets.json
// records them (agent ids are not secrets). The deployment's env names only its active set
// (BOLNA_*_AGENT_ID); the founders' browser web call (/app/admin/agents) can also try the other voice with the
// same script and test order, without switching what real calls use. Pure: no env, no network.
import sets from "../../bolna/voice-sets.json";
import type { Round } from "../domain";

export const VOICE_NAMES = ["sarvam", "elevenlabs"] as const;
export type VoiceName = (typeof VOICE_NAMES)[number];

type AgentSet = Record<Round, string>;
type Deployment = Partial<Record<VoiceName, AgentSet>>;

const DEPLOYMENTS: Deployment[] = Object.entries(sets as Record<string, unknown>)
  .filter(([key, value]) => key !== "about" && typeof value === "object" && value !== null)
  .map(([, value]) => value as Deployment);

/** The deployment whose sets include this quote agent (the env's active one), or null. */
function deploymentOf(activeQuoteId: string): Deployment | null {
  if (activeQuoteId === "") return null;
  return DEPLOYMENTS.find((d) => VOICE_NAMES.some((v) => d[v]?.quote === activeQuoteId)) ?? null;
}

/** Which voice the active agents speak with, or null when the env's ids match no recorded set. */
export function activeVoice(activeQuoteId: string): VoiceName | null {
  const d = deploymentOf(activeQuoteId);
  return d === null ? null : (VOICE_NAMES.find((v) => d[v]?.quote === activeQuoteId) ?? null);
}

/** The voices this deployment has a full set for (empty when its ids match no recorded set). */
export function voicesAvailable(activeQuoteId: string): VoiceName[] {
  const d = deploymentOf(activeQuoteId);
  return d === null ? [] : VOICE_NAMES.filter((v) => d[v] !== undefined);
}

/** The `round` agent of `voice` in the same deployment as the active set, or null if there is none. */
export function voiceAgentId(activeQuoteId: string, voice: VoiceName, round: Round): string | null {
  return deploymentOf(activeQuoteId)?.[voice]?.[round] ?? null;
}
