// Records the landing's demo call (features/marketing/callDemo.ts, R30) line by line as static MP3s in
// public/audio/call-demo/: our agent's voice (Sarvam Bulbul, the same male persona as the phone agents, R20) and
// a second persona for the fictional dealer. Re-run after changing CALL_DEMO. Needs SARVAM_API_KEY (.env.local).
// Usage: pnpm tsx --env-file=.env.local scripts/call-demo-audio.ts
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { CALL_DEMO, callDemoSrc } from "../features/marketing/callDemo";

const VOICE = { ai: "ashutosh_hi_conversational", dealer: "aditya_hi_conversational" } as const;
const MODEL = "bulbul:v4-flash";

async function main() {
  const key = process.env.SARVAM_API_KEY?.trim();
  if (!key) throw new Error("SARVAM_API_KEY is not set (.env.local)");
  mkdirSync(path.join(process.cwd(), "public/audio/call-demo"), { recursive: true });
  for (const [i, line] of CALL_DEMO.entries()) {
    const res = await fetch("https://api.sarvam.ai/text-to-speech", {
      method: "POST",
      headers: { "api-subscription-key": key, "content-type": "application/json" },
      body: JSON.stringify({ text: line.hi, language_code: "hi-IN", model: MODEL, speaker: VOICE[line.who], output_audio_codec: "mp3", speech_sample_rate: 24000 }),
    });
    if (!res.ok) throw new Error(`sarvam line ${i + 1}: HTTP ${res.status} ${(await res.text()).slice(0, 200)}`);
    const body = (await res.json()) as { audios?: string[] };
    const audio = Buffer.concat((body.audios ?? []).map((b) => Buffer.from(b, "base64")));
    if (audio.length === 0) throw new Error(`sarvam line ${i + 1}: no audio`);
    const out = path.join(process.cwd(), "public", callDemoSrc(i));
    writeFileSync(out, audio);
    console.log(`wrote ${path.relative(process.cwd(), out)} (${Math.round(audio.length / 1024)} KB)`);
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
