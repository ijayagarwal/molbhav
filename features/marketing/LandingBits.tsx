// Small presentational pieces of the landing (DESIGN §21.1, R31–R33): the numbered eyebrow over a section title,
// the section head, the decorative voice waveform and the live dot. Server components; decoration is aria-hidden.
import type { ReactNode } from "react";

export function Eyebrow({ children, tone = "day", index }: { children: ReactNode; tone?: "day" | "night"; index?: number }) {
  // Numbered like a receipt (R33): "§ 01 — HOW IT WORKS". The number is mono; the words stay in Mukta (Hindi too).
  return (
    <span className={`inline-flex w-fit items-center gap-2.5 text-meta font-semibold uppercase tracking-[0.14em] ${tone === "night" ? "text-haldi" : "text-ink-2"}`}>
      {index !== undefined ? (
        <>
          <span className={`font-mono ${tone === "night" ? "text-haldi" : "text-neel"}`}>{`§ ${String(index).padStart(2, "0")}`}</span>
          <span aria-hidden="true" className="h-px w-6 bg-current opacity-40" />
        </>
      ) : null}
      {children}
    </span>
  );
}

export function SectionHead({ eyebrow, title, body, id, tone = "day", index }: { eyebrow: string; title: string; body?: string; id?: string; tone?: "day" | "night"; index?: number }) {
  return (
    <div className="flex max-w-[64ch] flex-col gap-3">
      <Eyebrow tone={tone} index={index}>
        {eyebrow}
      </Eyebrow>
      <h2 id={id} className="font-display text-[clamp(1.75rem,3.6vw,2.6rem)] leading-[1.2] tracking-tight">
        {title}
      </h2>
      {body ? <p className={`text-body-lg ${tone === "night" ? "text-paper/75" : "text-ink-2"}`}>{body}</p> : null}
    </div>
  );
}

/** A voice waveform: thin bars that move while `live` (and never with reduced motion). */
export function Waveform({ live = true, bars = 5, className }: { live?: boolean; bars?: number; className?: string }) {
  const heights = [10, 18, 14, 22, 12, 20, 9, 16];
  return (
    <span aria-hidden="true" data-still={live ? undefined : "true"} className={`mb-wave inline-flex h-6 items-center gap-[3px] ${className ?? ""}`}>
      {Array.from({ length: bars }, (_, i) => (
        <span key={i} style={{ height: heights[i % heights.length], animationDelay: `${(i * 0.13).toFixed(2)}s` }} />
      ))}
    </span>
  );
}

export function LiveDot({ className }: { className?: string }) {
  return <span aria-hidden="true" className={`mb-pulse inline-block size-2.5 shrink-0 rounded-full bg-hara text-hara ${className ?? ""}`} />;
}
