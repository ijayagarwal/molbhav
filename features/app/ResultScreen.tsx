"use client";

// Result (DESIGN §12.7, design/reference/Result.html): the winner's Parchi, the saving tally ("₹X कम ·
// आपके dealer के पहले रेट से", or "बीच वाले रेट से"), the regular dealer's card with "उन्हीं से लीजिए",
// "सभी dealers के रेट": every dealer's offer in one table (R50: the ranked ones, then those that still need a check,
// then any set aside after a confirm call), each row opening that dealer's whole offer, and "{dealer} को confirm कीजिए".
// Special states: "आपके dealer ही सबसे सस्ते" (no tally) and "सिर्फ 1 रेट मिला". The result is spoken once
// (V7) unless the contractor turned that off. Every number comes from lib/result.ts → lib/pricing.ts.
import { useMutation, useQuery } from "convex/react";
import { ConvexError } from "convex/values";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "motion/react";
import { PrimaryButton, SecondaryButton } from "@/components/mb/Buttons";
import { DeskActionBar } from "@/components/mb/DeskActionBar";
import { ComparisonTable } from "@/components/mb/ComparisonTable";
import { CheckBold, PhoneBold } from "@/components/mb/icons";
import { ModeBadge } from "@/components/mb/ModeBadge";
import { Parchi } from "@/components/mb/Parchi";
import { Tally } from "@/components/mb/Tally";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { earcons } from "@/lib/client/earcons";
import { haptics } from "@/lib/client/haptics";
import { usePrefs } from "@/lib/client/prefs";
import { DELIVER_BY } from "@/lib/config";
import type { OrderItem } from "@/lib/domain";
import type { DictKey } from "@/lib/i18n/getDict";
import { useT } from "@/lib/i18n/useT";
import { formatPaise } from "@/lib/numbers";
import { resultSummaryText } from "@/lib/readback";
import { buildResult, type ResultQuote } from "@/lib/result";
import { ShareSheet } from "@/features/share/ShareSheet";
import { AppFrame } from "./AppFrame";
import { CallNotesSection } from "./CallNotesSection";
import { DecisionSection } from "./DecisionSection";
import { FollowUpSection } from "./FollowUpSection";
import { OfferDetail } from "./OfferDetail";
import { parchiChips, parchiLines, rateLines } from "./offerText";
import { speak } from "@/lib/client/speak";
import { OrderLoading, OrderMissing } from "./OrderStates";
import { useOrderScreen } from "./useOrderScreen";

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
  // R50: the dealer whose whole offer is open under the table.
  const [openOffer, setOpenOffer] = useState<string | null>(null);
  const reduced = useReducedMotion();
  const spoken = useRef(false);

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

  // Opening an offer brings it into view (and focus, for a screen reader) under the table.
  useEffect(() => {
    if (openOffer === null) return;
    const el = document.getElementById("offer-detail");
    el?.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
    el?.focus({ preventScroll: true });
  }, [openOffer, reduced]);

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

  const go = async (quoteId: string, withCheck = false) => {
    setPlacing(quoteId);
    setPlaceFailed(false);
    try {
      await place({ orderId: order._id, expectedQuoteId: quoteId as Id<"quotes">, ...(withCheck ? { withCheck: true } : {}) });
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
  const items = data.order.items as OrderItem[];
  const noteOf = (call: (typeof data.calls)[number] | undefined) => (call?.summary ? (lang === "hi" ? call.summary.hi : call.summary.en) : undefined);
  /** The last confirm call made for an offer (what the dealer said when it was set aside). */
  const confirmCallFor = (quoteId: string) => data.calls.filter((c) => c.round === "confirm" && c.confirmQuoteId === quoteId).sort((a, b) => a._creationTime - b._creationTime).at(-1);
  // The offer set aside last after its confirm call (terms changed, a no, not reached): said plainly at the top.
  const lastSetAsideId = data.order.termsChangedQuoteIds.at(-1);
  const lastSetAside = lastSetAsideId ? data.quotes.find((q) => q._id === lastSetAsideId) : undefined;
  const openedOffer = openOffer ? view.offers.find((o) => o.quote._id === openOffer) : undefined;
  const openedQuote = openedOffer ? data.quotes.find((q) => q._id === openedOffer.quote._id) : undefined;

  const s = view.savings;
  /** A result that isn't simply "the cheapest of several": only one quote, or the regular dealer is cheapest. */
  const special = Boolean(s?.regularIsCheapest) || view.onlyOne;
  const regular = view.regular;
  const regularStanding = regular ? view.ranked.find((q) => q.dealerId === regular.dealerId) : undefined;

  const confirmButton = winner ? (
    <PrimaryButton icon={<CheckBold className="size-6" />} onClick={() => go(winner._id)} disabled={placing !== null} aria-busy={placing === winner._id}>
      {placing === winner._id ? t("result.placing") : t("result.confirm", { dealer: nameOf(winner.dealerId) })}
    </PrimaryButton>
  ) : null;

  return (
    <AppFrame back={back} title={special || !winner ? t("result.barTitle") : t("result.title")} deskDock={false} hasCommitAction phoneDock={confirmButton} mode={data.order.mode}>
      {lastSetAside ? (
        <section role="alert" className="flex flex-col gap-1 rounded-card border-[1.5px] border-lal bg-card px-4 py-3">
          <p className="text-label text-lal">{t("result.setAsideTitle", { dealer: nameOf(lastSetAside.dealerId) })}</p>
          {noteOf(confirmCallFor(lastSetAside._id)) ? <p className="text-body">{noteOf(confirmCallFor(lastSetAside._id))}</p> : null}
          {winner ? <p className="text-meta text-ink-2">{t(SET_ASIDE_NOTICE[data.order.setAsideReason ?? "terms_changed"])}</p> : null}
        </section>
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
            lines={parchiLines(wq, items, wantsCredit, t)}
            chips={parchiChips(wq, t, lang)}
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
          <p className="font-display text-title-2">{view.offers.length > 0 ? t("result.noneLeft") : t("result.empty")}</p>
          <p className="text-body text-ink-2">{view.offers.length > 0 ? t("result.noneLeftHint") : t("result.emptyHint")}</p>
        </section>
      )}

      {/* R50: every dealer's offer, not only the comparable ones; a row opens that dealer's whole offer below. */}
      {view.offers.length > 1 || (!winner && view.offers.length > 0) ? (
        <section className="flex flex-col gap-2" aria-labelledby="all-offers">
          <h2 id="all-offers" className="font-display text-title-2">
            {t("result.allOffers")}
          </h2>
          <p className="text-meta text-ink-2">{t("result.allOffersSub")}</p>
          <ComparisonTable
            labels={{ caption: t("table.caption"), best: t("status.best"), dealer: t("ledger.dealer"), total: t("ledger.landed"), rate: t("table.rate"), gst: t("slot.gst"), delivery: t("ledger.delivery"), credit: t("ledger.credit"), eta: t("table.eta"), select: t("offer.see") }}
            rows={view.offers.map((o) => {
              const q = o.quote;
              const full = data.quotes.find((x) => x._id === q._id);
              // GST as the first item's line says it (steel when there is steel; audit, 2 Dec 2026).
              const first = full?.lines.find((l) => l.orderItemId === items[0]?.id) ?? full?.lines[0];
              return {
                id: q._id,
                name: nameOf(q.dealerId),
                badge: q.dealerId === regular?.dealerId ? t("badge.regular") : undefined,
                totalPaise: q.total,
                // Every item's rate, one unit each as the dealer said it, with the brand he named.
                rate: rateLines(full, items, t),
                gst: first ? (first.gstMode === "included" ? t("table.gstIncluded") : first.gstMode === "extra" ? t("table.gstExtra") : "?") : "—",
                delivery: full ? (full.landed.delivery + full.landed.unloading === 0 ? t("parchi.free") : formatPaise(full.landed.delivery + full.landed.unloading)) : "—",
                credit: q.creditDays ? t("confirm.creditDays", { n: q.creditDays }) : t("parchi.cash"),
                eta: q.deliveryBy ? DELIVER_BY[q.deliveryBy][lang] : "—",
                winner: o.winner,
                tag: o.kind === "check" ? { label: t("offer.tagCheck"), tone: "bad" as const } : o.kind === "setAside" ? { label: t("offer.tagSetAside"), tone: "muted" as const } : undefined,
                dim: o.kind === "setAside",
                selected: openOffer === q._id,
                onSelect: () => setOpenOffer((cur) => (cur === q._id ? null : q._id)),
              };
            })}
          />
        </section>
      ) : null}

      {openedOffer && openedQuote ? (
        <OfferDetail
          offer={openedOffer}
          quote={openedQuote}
          dealerName={nameOf(openedQuote.dealerId)}
          items={items}
          wantsCredit={wantsCredit}
          sim={data.order.mode === "sim"}
          note={openedOffer.kind === "setAside" ? noteOf(confirmCallFor(openedQuote._id)) : undefined}
          placing={placing === openedQuote._id}
          onConfirm={() => go(openedQuote._id, openedOffer.kind === "check")}
          onClose={() => setOpenOffer(null)}
        />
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

      {/* §12.7 item 5, R34: every finished call, whatever came of it, with its note, its recording and the
          conversation; ranked dealers first, in the table's order, then everyone else (CallNotesSection). */}
      <CallNotesSection
        id="result-notes"
        heading={t("notes.title")}
        sub={t(data.order.mode === "sim" ? "notes.subDemo" : "notes.sub")}
        calls={data.calls}
        dealers={data.dealers}
        contacts={contacts}
        dealerOrder={view.ranked.map((q) => q.dealerId)}
      />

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
