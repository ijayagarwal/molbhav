"use client";

// "Hear a call" on the landing (R30): plays the demo call's clips in order (features/marketing/callDemo.ts,
// public/audio/call-demo/), marks the line being spoken and lets the visitor start from any line. One <audio>
// element, nothing preloaded until Play. The transcript is the call in Hindi; the English page adds a gloss.
// Labelled as a demo recreated with AI voices: it is not a recording of a real call (G1).
import { useEffect, useRef, useState } from "react";
import { PauseBold, PhoneBold, PlayBold } from "@/components/mb/icons";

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
    // A call window on a light band (R33): a head with both sides and the play button, then the conversation as
    // bubbles (the AI on the left, the dealer on the right); the line being spoken is ringed in ink.
    <div className="flex flex-col overflow-hidden rounded-sheet border-2 border-ink bg-paper shadow-paint-lg">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-ink bg-card px-4 py-3">
        <span className="flex items-center gap-3">
          <span aria-hidden="true" className="flex size-10 items-center justify-center rounded-full border-[1.5px] border-ink bg-haldi text-ink">
            <PhoneBold className="size-5" />
          </span>
          <span className="flex flex-col">
            <span className="text-label text-ink">{`${labels.ai} · ${labels.dealer}`}</span>
            <span aria-hidden="true" className={`mb-wave inline-flex h-4 items-center gap-[3px] text-ink`} data-still={playing ? undefined : "true"}>
              {[8, 14, 10, 16, 9, 13].map((h, k) => (
                <span key={k} style={{ height: h, animationDelay: `${(k * 0.12).toFixed(2)}s` }} />
              ))}
            </span>
          </span>
        </span>
        <button
          type="button"
          onClick={toggle}
          aria-pressed={playing}
          className="press-paint inline-flex min-h-14 items-center justify-center gap-2 rounded-card border-2 border-ink bg-haldi px-5 text-label text-ink shadow-paint"
        >
          {playing ? <PauseBold aria-hidden="true" className="size-5" /> : <PlayBold aria-hidden="true" className="size-5" />}
          {playing ? labels.pause : labels.play}
        </button>
      </div>
      <ol ref={list} className="relative flex max-h-[460px] flex-col gap-2.5 overflow-y-auto p-4 lg:max-h-[560px]" aria-live="off">
        {lines.map((l, i) => {
          const active = i === current;
          const ai = l.who === "ai";
          return (
            <li key={l.src} className={`flex ${ai ? "justify-start" : "justify-end"}`}>
              <button
                type="button"
                onClick={() => playLine(i)}
                aria-current={active ? "true" : undefined}
                className={`flex min-h-14 max-w-[88%] flex-col items-start gap-0.5 rounded-sheet px-4 py-2.5 text-left transition-colors ${
                  ai ? "rounded-tl-parchi bg-card" : "rounded-tr-parchi bg-haldi/30"
                } ${active ? "ring-2 ring-ink" : ai ? "ring-1 ring-rule" : ""}`}
              >
                <span className={`text-meta font-semibold ${ai ? "text-neel" : "text-ink-2"}`}>
                  <span className="sr-only">{labels.fromHere}: </span>
                  {ai ? labels.ai : labels.dealer}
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
