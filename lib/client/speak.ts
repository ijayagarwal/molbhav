// The browser's own voice for short lines (no key needed): Home's example, the spoken result, a call note's
// "सुनिए", and the Confirm read-back's fallback when POST /api/tts can't answer (V3).
// Whatever is speaking can always be stopped (V3; user feedback 8 Dec 2026: a note read aloud couldn't be stopped
// half-way, and tapping "सुनिए" again only started it over). `speak` takes an optional key naming what is being
// read, and `speakingKey`/`subscribeSpeech` let a button show "रोकिए" while its own text is playing.

let active: SpeechSynthesisUtterance | null = null;
let activeKey: string | null = null;
const listeners = new Set<() => void>();

function setActive(u: SpeechSynthesisUtterance | null, key: string | null) {
  active = u;
  if (activeKey === key) return;
  activeKey = key;
  listeners.forEach((l) => l());
}

/** Speaks a line with the browser's voice. Returns false when the browser has no speech synthesis. */
export function speak(text: string, lang: "hi" | "en", opts: { onEnd?: () => void; key?: string } = {}): boolean {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return false;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = lang === "hi" ? "hi-IN" : "en-IN";
  u.rate = 0.95;
  // cancel() ends the previous line asynchronously: only this line's own end may clear the state.
  const end = () => {
    if (active === u) setActive(null, null);
    opts.onEnd?.();
  };
  u.onend = end;
  u.onerror = end;
  setActive(u, opts.key ?? null);
  window.speechSynthesis.speak(u);
  return true;
}

/** Stops whatever the browser is saying (V3: the read-back is always interruptible). */
export function stopSpeaking() {
  if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
  // Some browsers fire no end event on cancel(), so the state is cleared here too.
  setActive(null, null);
}

/** The key of the line being spoken now (null when nothing, or a line spoken without a key). */
export function speakingKey(): string | null {
  return activeKey;
}

/** Calls `listener` whenever what is being spoken changes; returns the unsubscribe function. */
export function subscribeSpeech(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
