"use client";

// Result (DESIGN §12.7, design/reference/Result.html): the winner's Parchi, the saving tally ("₹X कम ·
// आपके dealer के पहले रेट से", or "बीच वाले रेट से"), the regular dealer's card with "उन्हीं से लीजिए",
// the comparison table (comparable only), then the not-comparable list, and "{dealer} को confirm कीजिए".
// Special states: "आपके dealer ही सबसे सस्ते" (no tally) and "सिर्फ 1 रेट मिला". The result is spoken once
// (V7) unless the contractor turned that off. Every number comes from lib/result.ts → lib/pricing.ts.
import { useMutation, useQuery } from "convex/react";
import { ConvexError } from "convex/values";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { PrimaryButton, SecondaryButton } from "@/components/mb/Buttons";
import { DeskActionBar } from "@/components/mb/DeskActionBar";
import { ComparisonTable } from "@/components/mb/ComparisonTable";
import { CallNote, CallNoteGroup, DealerCallLink } from "@/components/mb/CallNote";
import { CheckBold, PhoneBold } from "@/components/mb/icons";
import { ModeBadge } from "@/components/mb/ModeBadge";
import { Parchi, type ParchiLine } from "@/components/mb/Parchi";
import { mmss } from "@/components/mb/PlayerBar";
import { Tally } from "@/components/mb/Tally";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { earcons } from "@/lib/client/earcons";
import { haptics } from "@/lib/client/haptics";
import { usePrefs } from "@/lib/client/prefs";
import { noteMood, noteStatus } from "@/lib/callSummary";
import { DELIVER_BY } from "@/lib/config";
import type { DeliverBy, OrderItem, QuoteLine, Unit } from "@/lib/domain";
import type { DictKey } from "@/lib/i18n/getDict";
import { useT } from "@/lib/i18n/useT";
import { spacedPhone } from "@/lib/profile";
import { formatPaise, formatRate } from "@/lib/numbers";
import { displayRatePerBase, lineBreakdown } from "@/lib/pricing";
import { resultSummaryText } from "@/lib/readback";
import { buildResult, type ResultQuote } from "@/lib/result";
import { parseTurns } from "@/lib/transcript";
import { ShareSheet } from "@/features/share/ShareSheet";
import { AppFrame } from "./AppFrame";
import { DecisionSection } from "./DecisionSection";
import { FollowUpSection } from "./FollowUpSection";
import { speak } from "@/lib/client/speak";
import { OrderLoading, OrderMissing } from "./OrderStates";
import { useOrderScreen } from "./useOrderScreen";

// The recordings of live calls (Phase 8C, B6; DESIGN §12.7 item 5), loaded only when there are some (§20).
const CallRecording = dynamic(() => import("./CallRecording").then((m) => m.CallRecording));

const SET_ASIDE_NOTICE: Record<"terms_changed" | "declined" | "not_reached", DictKey> = {
  terms_changed: "placed.termsChanged",
  declined: "result.setAsideDeclined",
  not_reached: "result.setAsideNotReached",
};

/** 10 → "सुबह 10 बजे" / "10 am"; 19 → "शाम 7 बजे" / "7 pm" (IST call hours). */
function hourLabel(h: number, lang: "hi" | "en"): string {
  const h12 = h % 12 === 0 ? 12 : h % 12;
  if (lang === "en") return `${h12} ${h < 12 ? "am" : "pm"}`;
  const part = h < 12 ? "सुबह" : h < 16 ? "दोपहर" : h < 20 ? "शाम" : "रात";
  return `${part} ${h12} बजे`;
}

export function ResultScreen({ orderId }: { orderId: string }) {
  const { t, lang } = useT();
  const router = useRouter();
  const order = useOrderScreen(orderId, "result");
  const data = useQuery(api.board.get, order ? { orderId: order._id } : "skip");
  // R38: each real dealer this order's calls reached, with his number (owner only, convex/contacts.ts).
  const contacts = useQuery(api.contacts.dealerContacts, order ? { orderId: order._id } : "skip");
  const place = useMutation(api.placing.place);
  const reopen = useMutation(api.sweep.reopen);
  const cancelOrder = useMutation(api.orders.cancel);
  const [reopening, setReopening] = useState(false);
  const prefs = usePrefs();
  const [placing, setPlacing] = useState<string | null>(null);
  const [sharing, setSharing] = useState(false);
  const [placeFailed, setPlaceFailed] = useState<false | "failed" | { start: number; end: number }>(false);
  const spoken = useRef(false);
  const unitWord = (u: Unit) => t(`unit.${u}` as DictKey);
  const rateUnit = (u: Unit) => t(`rateUnit.${u}` as DictKey);

  const back = { href: "/app", label: t("rail.home") };
  const quotes = data?.quotes ?? [];
  const regularDealer = data?.dealers.find((d) => d.isRegular);
  const view = data
    ? buildResult({
        quotes: quotes as unknown as ResultQuote[],
        regularDealerId: regularDealer?._id ?? null,
        wantsCredit: (data.order.creditDaysWanted ?? 0) > 0,
        winningQuoteId: data.order.winningQuoteId,
        ranking: data.order.ranking,
        setAside: data.order.termsChangedQuoteIds,
      })
    : null;
  const nameOf = (dealerId: string) => {
    const d = data?.dealers.find((x) => x._id === dealerId);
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

  // The winner's ching, haptic and spoken summary, once (DESIGN §9 motion 7, V7).
  const winnerId = view?.winner?._id;
  useEffect(() => {
    if (!view?.winner || spoken.current) return;
    spoken.current = true;
    if (prefs.sound) earcons.ching();
    haptics.winner();
    if (prefs.spokenResult && view.savings) {
      speak(
        resultSummaryText({ winnerName: nameOf(view.winner.dealerId), totalPaise: view.winner.total, saved: view.savings.saved, basis: view.savings.basis, regularIsCheapest: view.savings.regularIsCheapest }, lang),
        lang,
      );
    }
    // Runs once per winner; the summary uses the values of that moment.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [winnerId]);

  if (order === undefined || (order && data === undefined)) {
    return (
      <AppFrame back={back} title={t("result.barTitle")} phoneDock={null}>
        <OrderLoading />
      </AppFrame>
    );
  }
  if (order === null || !data || !view) {
    return (
      <AppFrame back={back} title={t("result.barTitle")} phoneDock={null}>
        <OrderMissing />
      </AppFrame>
    );
  }

  const go = async (quoteId: string) => {
    setPlacing(quoteId);
    setPlaceFailed(false);
    try {
      await place({ orderId: order._id, expectedQuoteId: quoteId as Id<"quotes"> });
      router.push(`/app/order/${order._id}/placed`);
    } catch (e) {
      setPlacing(null);
      // Outside call hours the order stays ready: say when the dealer can be called (audit, 2 Dec 2026).
      const data = e instanceof ConvexError ? (e.data as { code?: string; start?: number; end?: number }) : undefined;
      setPlaceFailed(data?.code === "call_hours" && typeof data.start === "number" && typeof data.end === "number" ? { start: data.start, end: data.end } : "failed");
    }
  };

  const winner = view.winner;
  const wq = winner ? data.quotes.find((q) => q._id === winner._id) : undefined;
  const wantsCredit = (data.order.creditDaysWanted ?? 0) > 0;

  // Parchi lines from the same math as the total (lib/pricing.ts lineBreakdown); a stated all-in total
  // shows no per-item lines (R1).
  const parchiLines: ParchiLine[] = [];
  if (wq && wq.totalSource === "computed") {
    const items = data.order.items as OrderItem[];
    for (const l of lineBreakdown(items, wq.lines as QuoteLine[], wantsCredit)) {
      const item = items.find((i) => i.id === l.itemId)!;
      const what = item.material === "tmt_steel" ? `TMT ${item.diameterMm ?? ""}mm ${item.grade ?? ""}`.trim() : `${item.cementType ?? ""}`;
      parchiLines.push({ label: `${what} · ${item.quantity} ${unitWord(item.unit!)} × ${formatRate(l.rate)}/${rateUnit(l.rateUnit)}`, amount: l.subtotal });
    }
    if (wq.landed.gst > 0) parchiLines.push({ label: t("parchi.gst", { rate: 18 }), amount: wq.landed.gst });
    const charges = wq.landed.delivery + wq.landed.unloading;
    parchiLines.push({ label: t("parchi.deliveryUnloading"), amount: charges === 0 ? t("parchi.free") : charges, tone: charges === 0 ? "hara" : undefined });
  }
  const chips = wq
    ? [
        wq.deliveryBy ? DELIVER_BY[wq.deliveryBy as DeliverBy][lang] : null,
        wq.creditDays ? t("parchi.credit", { n: wq.creditDays }) : t("parchi.cash"),
        wq.billType === "pakka" ? (wq.weightBasis === "kanta" ? `${t("parchi.pakka")} · ${t("parchi.kanta")}` : t("parchi.pakka")) : null,
      ].filter((c): c is string => c !== null)
    : [];

  const s = view.savings;
  /** A result that isn't simply "the cheapest of several": only one quote, or the regular dealer is cheapest. */
  const special = Boolean(s?.regularIsCheapest) || view.onlyOne;
  const regular = view.regular;
  const regularStanding = regular ? view.ranked.find((q) => q.dealerId === regular.dealerId) : undefined;

  // §12.7 item 5: every call of a comparable dealer that has a stored recording (live only: sim has none),
  // in the table's order, each dealer's calls oldest first. Confirm calls belong to Placed.
  // R34: every finished call, whatever came of it (a decline, a rude dealer, a dropped line), with its note,
  // its recording and the conversation. Ranked dealers first, in their order; then everyone else.
  const rankOf = (dealerId: string) => {
    const i = view.ranked.findIndex((q) => q.dealerId === dealerId);
    return i === -1 ? view.ranked.length : i;
  };
  const notes = data.calls
    .map((c) => ({ call: c, status: noteStatus(c) }))
    .filter((x) => x.status !== null)
    .sort((a, b) => rankOf(a.call.dealerId) - rankOf(b.call.dealerId) || a.call._creationTime - b.call._creationTime);
  // One card per dealer with that dealer's calls inside, oldest first (audit, 2 Dec 2026: the name once, not on
  // every call). The sort above already puts each dealer's calls together, in the table's order.
  const noteGroups: { dealerId: string; notes: typeof notes }[] = [];
  for (const n of notes) {
    const g = noteGroups.find((x) => x.dealerId === n.call.dealerId);
    if (g) g.notes.push(n);
    else noteGroups.push({ dealerId: n.call.dealerId, notes: [n] });
  }

  const confirmButton = winner ? (
    <PrimaryButton icon={<CheckBold className="size-6" />} onClick={() => go(winner._id)} disabled={placing !== null} aria-busy={placing === winner._id}>
      {placing === winner._id ? t("result.placing") : t("result.confirm", { dealer: nameOf(winner.dealerId) })}
    </PrimaryButton>
  ) : null;

  return (
    <AppFrame back={back} title={special || !winner ? t("result.barTitle") : t("result.title")} deskDock={false} hasCommitAction phoneDock={confirmButton} mode={data.order.mode}>
      {data.order.termsChangedQuoteIds.length > 0 ? (
        <p role="alert" className="rounded-card border-[1.5px] border-lal bg-card px-4 py-3 text-label text-lal">
          {t(SET_ASIDE_NOTICE[data.order.setAsideReason ?? "terms_changed"])}
        </p>
      ) : null}
      {placeFailed ? (
        <p role="alert" className="rounded-card border-[1.5px] border-lal bg-card px-4 py-3 text-label text-lal">
          {typeof placeFailed === "object" ? t("result.callHours", { start: hourLabel(placeFailed.start, lang), end: hourLabel(placeFailed.end, lang) }) : t("result.placeFailed")}
        </p>
      ) : null}
      {/* Phone: the top bar carries the title and DEMO. It says "सबसे सस्ता" only when that is the whole story;
          the special states show their own heading here, and the badge stays in the top bar (audit, 2 Dec 2026). */}
      <div className={`flex items-center justify-between gap-3 ${special && winner ? "" : "max-lg:sr-only"}`}>
        <h1 className="font-display text-title-1">{!winner ? t("result.barTitle") : s?.regularIsCheapest ? t("result.regularCheapest") : view.onlyOne ? t("result.onlyOne") : t("result.title")}</h1>
        <span className="max-lg:hidden">
          <ModeBadge mode={data.order.mode} label={data.order.mode === "sim" ? t("badge.demo") : t("badge.live")} />
        </span>
      </div>

      {winner && wq ? (
        <>
          <Parchi
            heading={t("parchi.title")}
            status={t("status.final")}
            dealerName={nameOf(winner.dealerId)}
            totalPaise={winner.total}
            allInLabel={wq.totalSource === "stated" ? t("result.statedTotal") : t("parchi.allIn")}
            lines={parchiLines}
            chips={chips}
            watermark={data.order.mode === "sim" ? t("demo.watermark") : undefined}
          />

          {s && s.saved > 0 && !s.regularIsCheapest && s.basis !== "none" ? (
            <div className="flex flex-col gap-1">
              <span className="flex items-baseline gap-2 text-hara">
                <Tally paise={s.saved} run className="text-price-hero" />
                <span className="font-display text-title-2">{t("result.tallyLess")}</span>
              </span>
              <span className="text-meta text-ink-2">
                {s.basis === "first_rate" && s.basisTotal !== null ? t("result.vsFirst", { y: formatPaise(s.basisTotal).replace("₹", "") }) : t("result.vsMedian")}
              </span>
            </div>
          ) : null}

          {/* Share sits with the winner (audit, 2 Dec 2026): the page runs long on a phone, and at the very bottom
              the button was the last thing anyone reached. Once on the page. */}
          <SecondaryButton onClick={() => setSharing(true)}>{t("result.share")}</SecondaryButton>

          {regular && !regular.won && regularStanding && s?.regularDrop ? (
            <section className="flex items-center justify-between gap-3 rounded-card border-[1.5px] border-ink bg-card p-4">
              <div className="flex min-w-0 flex-col gap-1">
                <span className="text-label">{t("result.regularDropped", { dealer: nameOf(regular.dealerId), z: formatPaise(s.regularDrop).replace("₹", "") })}</span>
                <span className="text-meta text-ink-2">
                  {[
                    formatPaise(regularStanding.total),
                    regularStanding.creditDays ? t("parchi.credit", { n: regularStanding.creditDays }) : t("parchi.cash"),
                    s.regularGap ? t("result.moreBy", { x: formatPaise(s.regularGap).replace("₹", "") }) : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </div>
              <SecondaryButton onClick={() => go(regularStanding._id)} disabled={placing !== null} className="shrink-0">
                {t("result.chooseRegular")}
              </SecondaryButton>
            </section>
          ) : null}

          {/* R39: why this offer, and what the confirm call settles; no call back for it. */}
          <DecisionSection
            orderId={order._id}
            items={data.order.items as OrderItem[]}
            creditDaysWanted={data.order.creditDaysWanted}
            winner={winner}
            ranked={view.ranked}
            nameOf={nameOf}
          />
        </>
      ) : (
        <section className="flex flex-col gap-2 rounded-card border border-rule bg-card p-4">
          <p className="font-display text-title-2">{t("result.empty")}</p>
          <p className="text-body text-ink-2">{t("result.emptyHint")}</p>
        </section>
      )}

      {view.ranked.length > 1 ? (
        <ComparisonTable
          labels={{ caption: t("table.caption"), best: t("status.best"), dealer: t("ledger.dealer"), total: t("ledger.landed"), rate: t("table.rate"), gst: t("slot.gst"), delivery: t("ledger.delivery"), credit: t("ledger.credit"), eta: t("table.eta") }}
          rows={view.ranked.map((q) => {
            const full = data.quotes.find((x) => x._id === q._id);
            // The headline rate: the order's first item (steel when there is steel), not a fixed "steel" id, so a
            // cement-only order shows its cement rate (audit, 2 Dec 2026).
            const firstItem = (data.order.items as OrderItem[])[0];
            const steel = full?.lines.find((l) => l.orderItemId === firstItem?.id) ?? full?.lines[0];
            return {
              id: q._id,
              name: nameOf(q.dealerId),
              badge: q.dealerId === regular?.dealerId ? t("badge.regular") : undefined,
              totalPaise: q.total,
              // One unit per column (audit, 2 Dec 2026): steel per kg, cement per bag, whatever unit the dealer used.
              rate: steel ? ((b) => `${formatRate(b.rate)}/${rateUnit(b.unit)}`)(displayRatePerBase(steel as QuoteLine)) : "—",
              gst: steel ? (steel.gstMode === "included" ? t("table.gstIncluded") : steel.gstMode === "extra" ? t("table.gstExtra") : "?") : "—",
              delivery: full ? (full.landed.delivery + full.landed.unloading === 0 ? t("parchi.free") : formatPaise(full.landed.delivery + full.landed.unloading)) : "—",
              credit: q.creditDays ? t("confirm.creditDays", { n: q.creditDays }) : t("parchi.cash"),
              eta: q.deliveryBy ? DELIVER_BY[q.deliveryBy][lang] : "—",
              winner: q._id === winner?._id,
            };
          })}
        />
      ) : null}

      {view.notComparable.length > 0 ? (
        <section className="flex flex-col gap-1">
          <h2 className="text-label text-lal">{t("result.notComparable")}</h2>
          <p className="text-meta text-ink-2">{view.notComparable.map((q) => `${nameOf(q.dealerId)} (${formatPaise(q.total)})`).join(" · ")}</p>
        </section>
      ) : null}

      <FollowUpSection
        orderId={order._id}
        items={data.order.items as OrderItem[]}
        creditDaysWanted={data.order.creditDaysWanted}
        // R39: a call back only where it is needed: an offer that can't be compared. What a comparable offer's
        // dealer left unsaid is settled on the confirm call (the decision lines above).
        quotes={view.notComparable.map((q) => ({
          _id: q._id,
          dealerId: q.dealerId,
          total: q.total,
          followUpOf: data.quotes.find((x) => x._id === q._id)?.followUpOf,
        }))}
        nameOf={nameOf}
      />

      {notes.length > 0 ? (
        <section className="flex flex-col gap-2" aria-labelledby="result-notes">
          <h2 id="result-notes" className="font-display text-title-2">
            {t("notes.title")}
          </h2>
          <p className="text-meta text-ink-2">{t(data.order.mode === "sim" ? "notes.subDemo" : "notes.sub")}</p>
          <ul className="flex flex-col gap-3">
            {noteGroups.map((group) => (
              <CallNoteGroup key={group.dealerId} dealer={nameOf(group.dealerId)} contact={contactLine(group.dealerId)}>
                {group.notes.map(({ call, status }) => {
                  const mood = call.summary ? noteMood(call.summary.mood) : null;
                  const live = call.mode === "live";
                  return (
                    <CallNote
                      key={call._id}
                      dealer={nameOf(call.dealerId)}
                      meta={[t(`round.${call.round}` as DictKey), call.durationSec ? mmss(call.durationSec) : null].filter(Boolean).join(" · ")}
                      status={status ? { label: t(`notes.st.${status.key}` as DictKey), tone: status.tone } : undefined}
                      mood={mood ? { label: t(`notes.mood.${mood.key}` as DictKey), tone: mood.tone } : undefined}
                      summary={call.summary ? (lang === "hi" ? call.summary.hi : call.summary.en) : undefined}
                      points={call.summary?.points.map((p) => (lang === "hi" ? p.hi : p.en))}
                      placeholder={call.summaryState === "pending" ? t("notes.pending") : call.summaryState === "failed" ? t("notes.failed") : undefined}
                      listen={
                        call.summary
                          ? {
                              label: t("notes.listen"),
                              onListen: () => {
                                const sum = call.summary!;
                                const text = [lang === "hi" ? sum.hi : sum.en, ...sum.points.map((p) => (lang === "hi" ? p.hi : p.en))].join(" । ");
                                speak(text, lang);
                              },
                            }
                          : undefined
                      }
                      recording={
                        live && call.hasRecording ? (
                          <CallRecording callId={call._id} variant="row" durationS={call.durationSec} title={nameOf(call.dealerId)} meta={t(`round.${call.round}` as DictKey)} />
                        ) : live && call.transcript ? (
                          // Say why there is no player: an opt-out deletes the dealer's recordings (R15), the words stay (R36).
                          // Demo calls have none at all; the section's sub-line says so once (notes.subDemo).
                          <p className="text-meta text-ink-2">{t(call.outcome === "opted_out" ? "notes.recOptedOut" : "notes.recPending")}</p>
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
        </section>
      ) : null}

      {confirmButton ? <DeskActionBar>{confirmButton}</DeskActionBar> : null}
      <ShareSheet orderId={order._id} open={sharing} onClose={() => setSharing(false)} />
      {!winner ? (
        // No deal (audit, 2 Dec 2026): call other dealers for this same order, or close it; or start afresh.
        <div className="flex flex-col gap-3">
          {data.order.kind === "app" ? (
            <PrimaryButton
              icon={<PhoneBold className="size-6" />}
              disabled={reopening}
              aria-busy={reopening}
              onClick={async () => {
                setReopening(true);
                const ok = await reopen({ orderId: order._id }).catch(() => false);
                if (!ok) setReopening(false);
              }}
            >
              {t("result.callOthers")}
            </PrimaryButton>
          ) : null}
          <SecondaryButton onClick={() => router.push("/app")}>{t("result.newOrder")}</SecondaryButton>
          {data.order.kind === "app" ? (
            <SecondaryButton
              tone="lal"
              disabled={reopening}
              onClick={async () => {
                setReopening(true);
                await cancelOrder({ orderId: order._id }).catch(() => undefined);
                router.push("/app");
              }}
            >
              {t("result.closeOrder")}
            </SecondaryButton>
          ) : null}
        </div>
      ) : null}
    </AppFrame>
  );
}
