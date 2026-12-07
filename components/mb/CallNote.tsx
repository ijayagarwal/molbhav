import type { ReactNode } from "react";
import type { CallLine } from "./CallDetail";
import { DownBold, NextBold, PhoneBold, SpeakerHighBold, StopBold, WarningBold } from "./icons";
import type { NoteTone } from "@/lib/callSummary";

// CallNote (R34). Props only. One call, as the contractor reads it afterwards: which call, how it ended
// (a code-made status line), the dealer's mood when it matters, a short note of what was said (never a
// price), useful points, the recording when there is one, and the full conversation behind a disclosure.
// Used by the result screen's "what happened on each call" list, one CallNoteGroup per dealer with that
// dealer's calls inside (audit, 2 Dec 2026: the name once, not on every call); CallNoteBody also sits in the
// sweep panel.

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
  /**
   * Reads the note aloud (the caller speaks it, e.g. with the phone's own voice). While it plays the same button
   * stops it (`playing`, `stopLabel`; user feedback 8 Dec 2026: it couldn't be stopped half-way).
   */
  listen?: { label: string; stopLabel: string; playing: boolean; onListen: () => void };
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
          aria-pressed={listen.playing}
          className={`inline-flex min-h-14 w-fit items-center gap-2 rounded-card border-[1.5px] border-ink px-4 text-label touch-manipulation ${listen.playing ? "bg-ink text-paper" : "bg-card text-ink"}`}
        >
          {listen.playing ? <StopBold aria-hidden="true" className="size-5" /> : <SpeakerHighBold aria-hidden="true" className="size-5" />}
          {listen.playing ? listen.stopLabel : listen.label}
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

/**
 * One dealer's calls under the dealer's name, as one card; the calls inside are CallNotes. `contact` sits next to
 * the name: the one-tap call link (DealerCallLink) or a line saying why there is no number (R38). `badge` sits
 * under the name: on Placed, the NoteTag saying the order went to this dealer (R43).
 */
export function CallNoteGroup({
  dealer,
  contact,
  badge,
  status,
  toggle,
  children,
}: {
  dealer: string;
  contact?: ReactNode;
  badge?: ReactNode;
  /** R55: how this dealer's last call ended, next to the name, so the folded card still says it. */
  status?: ReactNode;
  /** R55: the calls fold behind this (e.g. "क्या बात हुई · 2 कॉल"); without it they show open. */
  toggle?: string;
  children: ReactNode;
}) {
  const calls = <ol className="flex flex-col">{children}</ol>;
  return (
    <li className="flex flex-col gap-3 rounded-card bg-card p-4 ring-1 ring-rule">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="flex min-w-0 flex-col items-start gap-1">
          <h3 className="min-w-0 break-words font-display text-title-2">{dealer}</h3>
          {badge || status ? (
            <div className="flex flex-wrap gap-2">
              {badge ?? null}
              {status ?? null}
            </div>
          ) : null}
        </div>
        {contact ?? null}
      </div>
      {toggle ? (
        // R55: folded by default, so Result and Placed stay a few screens long on a phone; one tap opens the calls.
        <details className="group">
          <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 rounded-card border border-rule px-4 text-label text-neel touch-manipulation [&::-webkit-details-marker]:hidden">
            <span>{toggle}</span>
            <DownBold aria-hidden="true" className="size-5 shrink-0 transition-transform group-open:rotate-180 motion-reduce:transition-none" />
          </summary>
          <div className="pt-3">{calls}</div>
        </details>
      ) : (
        calls
      )}
    </li>
  );
}

/** R38: the dealer's number as a one-tap call link (tel:), 56 px tall; the number never wraps. */
export function DealerCallLink({ phone, display, label, ariaLabel }: { phone: string; display: string; label: string; ariaLabel: string }) {
  return (
    <a
      href={`tel:${phone}`}
      aria-label={ariaLabel}
      className="inline-flex min-h-14 touch-manipulation items-center gap-2 rounded-card border-[1.5px] border-ink bg-card px-4 py-2 text-label text-ink transition-transform duration-100 active:scale-[0.97] motion-reduce:transition-none"
    >
      <PhoneBold aria-hidden="true" className="size-5 shrink-0" />
      <span>{label}</span>
      <span className="whitespace-nowrap font-mono">{display}</span>
    </a>
  );
}

export interface CallNoteProps extends CallNoteBodyProps {
  /** The dealer's name: the group shows it once; the disclosure's screen-reader name repeats it. */
  dealer: string;
  /** Which call: "रेट कॉल · 0:21". */
  meta: string;
  /** A live call's stored recording (the lazily loaded player), or a short "no recording" line. */
  recording?: ReactNode;
  transcript?: CallLine[];
  labels: { showTalk: string; agent: string; dealer: string };
}

/** One call inside its dealer's CallNoteGroup. */
export function CallNote({ dealer, meta, recording, transcript, labels, ...body }: CallNoteProps) {
  return (
    <li className="flex flex-col gap-3 border-t border-rule py-3 first:border-t-0 first:pt-0 last:pb-0">
      <h4 className="text-label text-ink-2">{meta}</h4>
      <CallNoteBody {...body} />
      {recording ?? null}
      {transcript && transcript.length > 0 ? (
        <details className="group">
          <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 text-label text-neel [&::-webkit-details-marker]:hidden">
            <span>
              {labels.showTalk}
              {/* Every call carries the same disclosure: screen readers hear whose call and which one, so each
                  name is unique on the page ("पूरी बातचीत पढ़िए · ओम साई ट्रेडर्स · मोलभाव कॉल · 0:10";
                  audit, 2 Dec 2026). */}
              <span className="sr-only">{` · ${dealer} · ${meta}`}</span>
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
