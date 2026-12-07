"use client";

// Every finished call of an order, one card per dealer (R34; DESIGN §12.7 item 5, §12.8, §12.10). Result shows it
// under the comparison; Placed shows it once the order is placed, with the dealer the order went to first (his
// confirm call included), so the contractor can play a dealer his own words later (R43); a closed order's calls
// screen shows only this. Each call: how it ended, the note (no prices), the recording (live calls only, loaded on
// demand) and the whole conversation; next to each dealer's name the one-tap call link (R38).
import type { FunctionReturnType } from "convex/server";
import dynamic from "next/dynamic";
import { useState, type ReactNode } from "react";
import { CallNote, CallNoteGroup, DealerCallLink, NoteTag } from "@/components/mb/CallNote";
import { mmss } from "@/components/mb/PlayerBar";
import type { api } from "@/convex/_generated/api";
import { noteMood } from "@/lib/callSummary";
import { groupCallNotes } from "@/lib/callNotes";
import { RETENTION } from "@/lib/config";
import type { DictKey } from "@/lib/i18n/getDict";
import { useT } from "@/lib/i18n/useT";
import { spacedPhone } from "@/lib/profile";
import { parseTurns } from "@/lib/transcript";
import { useSpeech } from "./useSpeech";

// The recordings of live calls (Phase 8C, B6), loaded only when there are some (DESIGN §20).
const CallRecording = dynamic(() => import("./CallRecording").then((m) => m.CallRecording));

type Board = FunctionReturnType<typeof api.board.get>;
type Contacts = FunctionReturnType<typeof api.contacts.dealerContacts>;

interface Props {
  id: string;
  heading: string;
  sub: string;
  calls: Board["calls"];
  dealers: Board["dealers"];
  /** R38: undefined while loading (no call links yet). */
  contacts: Contacts | undefined;
  /** Dealers shown first, in this order (the ranking; on Placed the chosen dealer leads). */
  dealerOrder: readonly string[];
  /** Placed: the dealer the order went to, tagged on his card. */
  chosenDealerId?: string;
  /** Shown instead of the list when no call finished (a closed order's calls screen). */
  empty?: ReactNode;
}

export function CallNotesSection({ id, heading, sub, calls, dealers, contacts, dealerOrder, chosenDealerId, empty }: Props) {
  const { t, lang } = useT();
  const speech = useSpeech();
  // Once, at mount: only to tell a recording deleted after 30 days from one still on its way.
  const [now] = useState(() => Date.now());
  const groups = groupCallNotes(calls, dealerOrder);
  if (groups.length === 0 && empty === undefined) return null;

  const nameOf = (dealerId: string) => {
    const d = dealers.find((x) => x._id === dealerId);
    return d ? (lang === "hi" ? (d.nameHi ?? d.name) : d.name) : "";
  };
  // R38: next to each dealer's name, the one-tap call link, or why there is no number.
  const contactLine = (dealerId: string): ReactNode => {
    const c = contacts?.find((x) => x.dealerId === dealerId);
    if (c === undefined) return undefined;
    if (c.kind === "number") {
      const display = spacedPhone(c.phone);
      return <DealerCallLink phone={c.phone} display={display} label={t("notes.call")} ariaLabel={t("notes.callAria", { name: nameOf(dealerId), number: display })} />;
    }
    return <p className="text-meta text-ink-2">{t(c.kind === "demo" ? "notes.noNumberDemo" : "notes.noNumberOptedOut")}</p>;
  };

  return (
    <section className="flex flex-col gap-2" aria-labelledby={id}>
      {/* The heading carries the id Placed's jump link targets; scroll-mt keeps it below the phone's sticky top bar. */}
      <h2 id={id} className="scroll-mt-20 font-display text-title-2">
        {heading}
      </h2>
      <p className="text-meta text-ink-2">{sub}</p>
      {groups.length === 0 ? (
        empty
      ) : (
        <ul className="flex flex-col gap-3">
          {groups.map((group) => (
            <CallNoteGroup
              key={group.dealerId}
              dealer={nameOf(group.dealerId)}
              contact={contactLine(group.dealerId)}
              badge={group.dealerId === chosenDealerId ? <NoteTag label={t("notes.chosen")} tone="good" /> : undefined}
              status={(() => {
                // R55: the folded card still says how his last call ended.
                const latest = group.notes[group.notes.length - 1]?.status;
                return latest ? <NoteTag label={t(`notes.st.${latest.key}` as DictKey)} tone={latest.tone} /> : undefined;
              })()}
              toggle={t(group.notes.length === 1 ? "notes.showCall" : "notes.showCalls", { n: group.notes.length })}
            >
              {group.notes.map(({ call, status }) => {
                const mood = call.summary ? noteMood(call.summary.mood) : null;
                const live = call.mode === "live";
                return (
                  <CallNote
                    key={call._id}
                    dealer={nameOf(call.dealerId)}
                    meta={[t(`round.${call.round}` as DictKey), call.durationSec ? mmss(call.durationSec) : null].filter(Boolean).join(" · ")}
                    status={{ label: t(`notes.st.${status.key}` as DictKey), tone: status.tone }}
                    mood={mood ? { label: t(`notes.mood.${mood.key}` as DictKey), tone: mood.tone } : undefined}
                    summary={call.summary ? (lang === "hi" ? call.summary.hi : call.summary.en) : undefined}
                    points={call.summary?.points.map((p) => (lang === "hi" ? p.hi : p.en))}
                    placeholder={call.summaryState === "pending" ? t("notes.pending") : call.summaryState === "failed" ? t("notes.failed") : undefined}
                    listen={
                      call.summary
                        ? {
                            label: t("notes.listen"),
                            stopLabel: t("notes.stopListen"),
                            playing: speech.playing(`note:${call._id}`),
                            onListen: () => {
                              const sum = call.summary!;
                              const text = [lang === "hi" ? sum.hi : sum.en, ...sum.points.map((p) => (lang === "hi" ? p.hi : p.en))].join(" । ");
                              speech.toggle(`note:${call._id}`, text);
                            },
                          }
                        : undefined
                    }
                    recording={
                      live && call.hasRecording ? (
                        <CallRecording callId={call._id} variant="row" durationS={call.durationSec} title={nameOf(call.dealerId)} meta={t(`round.${call.round}` as DictKey)} />
                      ) : live && call.transcript ? (
                        // Say why there is no player: an opt-out deletes the dealer's recordings (R15), the words stay (R36).
                        // Demo calls have none at all; the section's sub-line says so once.
                        <p className="text-meta text-ink-2">{t(call.outcome === "opted_out" ? "notes.recOptedOut" : "notes.recPending")}</p>
                      ) : live && call.endedAt !== undefined && now - call.endedAt >= RETENTION.recordingMs ? (
                        // 30 days after the call the recording, the conversation and the note are deleted together (B6, §6.11).
                        <p className="text-meta text-ink-2">{t("notes.purged")}</p>
                      ) : undefined
                    }
                    transcript={call.transcript ? parseTurns(call.transcript).map((x) => ({ speaker: x.speaker, text: x.text })) : undefined}
                    labels={{ showTalk: t("notes.showTalk"), agent: t("call.agent"), dealer: t("call.dealer") }}
                  />
                );
              })}
            </CallNoteGroup>
          ))}
        </ul>
      )}
    </section>
  );
}
