"use client";

// A "सुनिए" button that is also its own "रोकिए" (user feedback, 8 Dec 2026: a call note read aloud couldn't be
// stopped half-way). `toggle(key, text)` speaks the text, or stops it when that key is already playing;
// `playing(key)` says which one is. Leaving the screen stops whatever this screen started.
import { useCallback, useEffect, useRef, useSyncExternalStore } from "react";
import { speak, speakingKey, stopSpeaking, subscribeSpeech } from "@/lib/client/speak";
import { useT } from "@/lib/i18n/useT";

export function useSpeech() {
  const { lang } = useT();
  const current = useSyncExternalStore(subscribeSpeech, speakingKey, () => null);
  const mine = useRef(new Set<string>());

  useEffect(() => {
    const started = mine.current;
    return () => {
      const key = speakingKey();
      if (key !== null && started.has(key)) stopSpeaking();
    };
  }, []);

  const toggle = useCallback(
    (key: string, text: string) => {
      if (speakingKey() === key) {
        stopSpeaking();
        return;
      }
      mine.current.add(key);
      speak(text, lang, { key });
    },
    [lang],
  );

  return { toggle, playing: (key: string) => current === key };
}
