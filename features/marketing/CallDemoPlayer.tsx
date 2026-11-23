"use client";

// "Hear a call" on the landing (R30): plays the demo call's clips in order (features/marketing/callDemo.ts,
// public/audio/call-demo/), marks the line being spoken and lets the visitor start from any line. One <audio>
// element, nothing preloaded until Play. The transcript is the call in Hindi; the English page adds a gloss.
// Labelled as a demo recreated with AI voices: it is not a recording of a real call (G1).
import { useEffect, useRef, useState } from "react";
import { SecondaryButton } from "@/components/mb/Buttons";
import { PauseBold, PlayBold } from "@/components/mb/icons";

export interface CallDemoPlayerProps {
  lines: { who: "ai" | "dealer"; hi: string; gloss?: string; src: string }[];
  labels: { play: string; pause: string; ai: string; dealer: string; fromHere: string };
}

const GAP_MS = 250;

export function CallDemoPlayer({ lines, labels }: CallDemoPlayerProps) {
  const audio = useRef<HTMLAudioElement | null>(null);
  const list = useRef<HTMLOListElement | null>(null);
  const timer = useRef<number | null>(null);
  const [current, setCurrent] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);

  const clearTimer = () => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = null;
  };

  const playLine = (i: number) => {
    const el = audio.current ?? (audio.current = new Audio());
    clearTimer();
    el.onended = () => {
      if (i + 1 >= lines.length) {
        setPlaying(false);
        setCurrent(null);
        return;
      }
      timer.current = window.setTimeout(() => playLine(i + 1), GAP_MS);
    };
    el.src = lines[i]!.src;
    setCurrent(i);
    // Keep the spoken line in view inside the transcript box (phones), without moving the page.
    const box = list.current;
    const row = box?.children[i] as HTMLElement | undefined;
    if (box && row && box.scrollHeight > box.clientHeight) {
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      box.scrollTo({ top: row.offsetTop - box.offsetTop - 8, behavior: reduced ? "auto" : "smooth" });
    }
    setPlaying(true);
    el.play().catch(() => setPlaying(false));
  };

  const toggle = () => {
    const el = audio.current;
    if (playing && el) {
      el.pause();
      clearTimer();
      setPlaying(false);
      return;
    }
    if (el && current !== null && el.src) {
      el.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
      return;
    }
    playLine(0);
  };

  useEffect(
    () => () => {
      clearTimer();
      audio.current?.pause();
    },
    [],
  );

  return (
    <div className="flex flex-col gap-3">
      <SecondaryButton onClick={toggle} aria-pressed={playing} icon={playing ? <PauseBold className="size-5" /> : <PlayBold className="size-5" />} className="w-full sm:w-fit">
        {playing ? labels.pause : labels.play}
      </SecondaryButton>
      <ol ref={list} className="relative flex max-h-[520px] flex-col gap-2 overflow-y-auto rounded-card lg:max-h-[640px]" aria-live="off">
        {lines.map((l, i) => {
          const active = i === current;
          return (
            <li key={l.src}>
              <button
                type="button"
                onClick={() => playLine(i)}
                aria-current={active ? "true" : undefined}
                className={`flex w-full min-h-14 flex-col items-start gap-0.5 rounded-card border px-3 py-2 text-left transition-colors ${
                  active ? "border-ink bg-haldi/30" : "border-rule bg-card"
                } ${l.who === "ai" ? "" : "sm:ml-10 sm:w-[calc(100%-2.5rem)]"}`}
              >
                <span className={`text-meta font-semibold ${l.who === "ai" ? "text-neel" : "text-ink-2"}`}>
                  <span className="sr-only">{labels.fromHere}: </span>
                  {l.who === "ai" ? labels.ai : labels.dealer}
                </span>
                <span className="text-body text-ink" lang="hi">
                  {l.hi}
                </span>
                {l.gloss ? <span className="text-meta text-ink-2">{l.gloss}</span> : null}
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
