import type { ReactNode } from "react";
import type { CallLine } from "./CallDetail";
import { NextBold, SpeakerHighBold, WarningBold } from "./icons";
import type { NoteTone } from "@/lib/callSummary";

// CallNote (R34). Props only. One call, as the contractor reads it afterwards: who, which call, how it ended
// (a code-made status line), the dealer's mood when it matters, a short note of what was said (never a
// price), useful points, the recording when there is one, and the full conversation behind a disclosure.
// Used by the result screen's "what happened on each call" list; CallNoteBody also sits in the sweep panel.

const TONE: Record<NoteTone, string> = {
  good: "bg-hara/10 text-hara ring-1 ring-hara/40",
  warn: "bg-haldi/25 text-ink ring-1 ring-haldi",
  bad: "bg-lal/10 text-lal ring-1 ring-lal/40",
  muted: "bg-cement text-ink-2",
};

export function NoteTag({ label, tone }: { label: string; tone: NoteTone }) {
  return (
    <span className={`inline-flex min-h-8 items-center gap-1 rounded-full px-3 text-meta font-ui-semibold ${TONE[tone]}`}>
      {tone === "bad" ? <WarningBold aria-hidden="true" className="size-3.5 shrink-0" /> : null}
      {label}
    </span>
  );
}

export interface CallNoteBodyProps {
  status?: { label: string; tone: NoteTone };
  mood?: { label: string; tone: NoteTone };
  /** The note in the reader's language. */
  summary?: string;
  points?: string[];
  /** Shown instead of the note while it is being written, or when it could not be. */
  placeholder?: string;
  /** Reads the note aloud (the caller speaks it, e.g. with the phone's own voice). */
  listen?: { label: string; onListen: () => void };
}

/** The status line, the mood, the note and its points. */
export function CallNoteBody({ status, mood, summary, points, placeholder, listen }: CallNoteBodyProps) {
  return (
    <div className="flex flex-col gap-2">
      {status || mood ? (
        <div className="flex flex-wrap gap-2">
          {status ? <NoteTag label={status.label} tone={status.tone} /> : null}
          {mood ? <NoteTag label={mood.label} tone={mood.tone} /> : null}
        </div>
      ) : null}
      {summary ? <p className="text-body">{summary}</p> : placeholder ? <p className="text-meta text-ink-2">{placeholder}</p> : null}
      {summary && listen ? (
        <button
          type="button"
          onClick={listen.onListen}
          className="inline-flex min-h-14 w-fit items-center gap-2 rounded-card border-[1.5px] border-ink bg-card px-4 text-label text-ink touch-manipulation"
        >
          <SpeakerHighBold aria-hidden="true" className="size-5" />
          {listen.label}
        </button>
      ) : null}
      {points && points.length > 0 ? (
        <ul className="flex flex-col gap-1">
          {points.map((p) => (
            <li key={p} className="flex gap-2 text-meta text-ink-2">
              <span aria-hidden="true" className="mt-2 size-1.5 shrink-0 rounded-full bg-ink-3" />
              {p}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

export interface CallNoteProps extends CallNoteBodyProps {
  title: string;
  meta: string;
  /** A live call's stored recording (the lazily loaded player), or a short "no recording" line. */
  recording?: ReactNode;
  transcript?: CallLine[];
  labels: { showTalk: string; agent: string; dealer: string };
}

export function CallNote({ title, meta, recording, transcript, labels, ...body }: CallNoteProps) {
  return (
    <li className="flex flex-col gap-3 rounded-card bg-card p-4 ring-1 ring-rule">
      <header className="flex flex-col gap-0.5">
        <span className="text-label">{title}</span>
        <span className="text-meta text-ink-2">{meta}</span>
      </header>
      <CallNoteBody {...body} />
      {recording ?? null}
      {transcript && transcript.length > 0 ? (
        <details className="group border-t border-rule pt-1">
          <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 text-label text-neel [&::-webkit-details-marker]:hidden">
            <span>
              {labels.showTalk}
              {/* Several cards carry the same disclosure: name the dealer for screen readers (audit, 2 Dec 2026). */}
              <span className="sr-only">{` · ${title}`}</span>
            </span>
            <NextBold aria-hidden="true" className="size-5 shrink-0 transition-transform group-open:rotate-90 motion-reduce:transition-none" />
          </summary>
          <ol className="flex flex-col gap-3 pb-2">
            {transcript.map((l, i) => (
              <li key={i} className="flex flex-col gap-0.5">
                <span className={`text-meta font-ui-semibold ${l.speaker === "agent" ? "text-neel" : "text-ink-2"}`}>{l.speaker === "agent" ? labels.agent : labels.dealer}</span>
                <p className="text-body">{l.text}</p>
              </li>
            ))}
          </ol>
        </details>
      ) : null}
    </li>
  );
}
