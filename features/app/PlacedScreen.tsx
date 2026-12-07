"use client";

// Placing and placed (DESIGN §12.8). The confirm call starts the moment the contractor confirms (R50; an undo
// window with a countdown and "रद्द करना है?" only when UNDO_WINDOW_SEC is set). The call runs as a single
// DealerRow with a line saying what it does (relays approved terms only, C5), above the whole parchi. Placed: a
// hara check, "ऑर्डर पक्का", "आगे क्या" (delivery, payment, the dealer's one-tap call, what he said on the
// confirm call), the whole parchi and share. A confirm call that doesn't connect: "dealer से बात नहीं हो
// पाई" with one retry (R15) and "अगला सबसे सस्ता देखिए". If the dealer changes terms or says no, the order goes
// back to Result with the runner-up (the engine sets that offer aside).
// Once placed (R43): "रिकॉर्डिंग और बातचीत", every call of the order, one card per dealer, the dealer the order
// went to first with his confirm call, so the contractor can play a dealer his own words later; a link under the
// hero jumps there. Before R43 a placed order had no way back to its calls (Result redirects here).
import { useMutation, useQuery } from "convex/react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { PrimaryButton, SecondaryButton } from "@/components/mb/Buttons";
import { DealerCallLink } from "@/components/mb/CallNote";
import { DealerRow } from "@/components/mb/DealerRow";
import { CheckBold, ReplayBold, SpeakerHighBold, XBold } from "@/components/mb/icons";
import { Parchi } from "@/components/mb/Parchi";
import { api } from "@/convex/_generated/api";
import { ShareSheet } from "@/features/share/ShareSheet";
import { statusAt, type BoardEvent } from "@/lib/board";
import { CALLS, DELIVER_BY } from "@/lib/config";
import type { DeliverBy, OrderItem } from "@/lib/domain";
import { useT } from "@/lib/i18n/useT";
import { initials } from "@/lib/initials";
import { spacedPhone } from "@/lib/profile";
import { AppFrame } from "./AppFrame";
import { CallNotesSection } from "./CallNotesSection";
import { deliveryChecks, parchiChips, parchiLines } from "./offerText";
import { OrderLoading, OrderMissing } from "./OrderStates";
import { useNow } from "./useNow";
import { useOrderScreen } from "./useOrderScreen";

export function PlacedScreen({ orderId }: { orderId: string }) {
  const { t, lang } = useT();
  const router = useRouter();
  const order = useOrderScreen(orderId, "placed");
  const data = useQuery(api.board.get, order ? { orderId: order._id } : "skip");
  // R38: each real dealer this order's calls reached, with his number (owner only), for the calls section.
  const contacts = useQuery(api.contacts.dealerContacts, order?.status === "placed" ? { orderId: order._id } : "skip");
  const undo = useMutation(api.placing.undoPlace);
  const retry = useMutation(api.placing.retryConfirm);
  const chooseAnother = useMutation(api.placing.chooseAnother);
  const now = useNow();
  const [sharing, setSharing] = useState(false);
  const [busy, setBusy] = useState(false);

  const back = { href: "/app", label: t("rail.home") };
  if (order === undefined || (order && data === undefined)) {
    return (
      <AppFrame back={back} title={t("order.placing")} phoneDock={null}>
        <OrderLoading />
      </AppFrame>
    );
  }
  if (order === null || !data) {
    return (
      <AppFrame back={back} title={t("order.placing")} phoneDock={null}>
        <OrderMissing />
      </AppFrame>
    );
  }

  const confirms = data.calls.filter((c) => c.round === "confirm").sort((a, b) => a._creationTime - b._creationTime);
  const call = confirms.at(-1);
  // The offer being placed (it may be the contractor's own dealer rather than the cheapest).
  const quoteId = data.order.placedQuoteId ?? call?.confirmQuoteId ?? data.order.winningQuoteId;
  const quote = data.quotes.find((q) => q._id === quoteId);
  const dealer = data.dealers.find((d) => d._id === quote?.dealerId);
  const dealerName = dealer ? (lang === "hi" ? (dealer.nameHi ?? dealer.name) : dealer.name) : "";
  const undoLeft = data.order.undoUntil ? Math.max(0, Math.ceil((data.order.undoUntil - now) / 1000)) : 0;
  const inUndo = order.status === "placing" && data.order.undoUntil !== undefined && undoLeft > 0;
  const events = call ? (data.events.filter((e) => e.callId === call._id) as BoardEvent[]) : [];
  const callStatus = call ? statusAt({ ...call, round: "confirm" }, events, now) : null;
  const unreached = order.status === "placing" && !inUndo && call !== undefined && callStatus !== null && ["no_answer", "busy", "failed", "cancelled"].includes(callStatus);
  // The call connected but settled nothing (no clear yes, a callback, an unreadable answer): the contractor can
  // call again or take the next cheapest, exactly as when the dealer wasn't reached (§6.7, audit 2 Dec 2026).
  const unclear =
    order.status === "placing" &&
    !inUndo &&
    call !== undefined &&
    callStatus === "completed" &&
    (call.extractState === "done" || call.extractState === "failed") &&
    !["confirmed", "terms_changed", "declined", "opted_out"].includes(call.outcome ?? "");
  const notReached = unreached || unclear;
  // Waiting for a free line, dialling, or Bolna finishing up: say so instead of "Final price".
  const waitingLabel =
    callStatus === "queued" ? t("placed.waitingLine") : callStatus === "dialing" ? t("placed.dialing") : callStatus === "disconnected" || (callStatus === "completed" && !notReached && order.status === "placing") ? t("placed.wrapping") : null;
  const placed = order.status === "placed";
  const canRetry = notReached && call !== undefined && call.cancelReason !== "opted_out" && confirms.filter((c) => c.dealerId === call.dealerId && !(c.status === "cancelled" && c.startedAt === undefined)).length < CALLS.maxConfirmCallsPerOrderPerDealer;
  const when = quote?.deliveryBy ? DELIVER_BY[quote.deliveryBy as DeliverBy][lang] : null;

  const title = placed ? t("placed.title") : t("order.placing");

  const wantsCredit = (data.order.creditDaysWanted ?? 0) > 0;
  const parchi = quote ? (
    <Parchi
      heading={t("parchi.title")}
      status={placed ? t("placed.title") : t("status.final")}
      dealerName={dealerName}
      totalPaise={quote.total}
      allInLabel={quote.totalSource === "stated" ? t("result.statedTotal") : t("parchi.allIn")}
      lines={parchiLines(quote, data.order.items as OrderItem[], wantsCredit, t)}
      chips={parchiChips(quote, t, lang)}
      watermark={data.order.mode === "sim" ? t("demo.watermark") : undefined}
    />
  ) : null;
  // What the dealer said on the confirm call that placed it (its note; never a price).
  const confirmNote = placed && call?.summary ? (lang === "hi" ? call.summary.hi : call.summary.en) : undefined;
  const contact = dealer ? contacts?.find((c) => c.dealerId === dealer._id) : undefined;
  const checks = placed && quote ? deliveryChecks(quote, data.order.items as OrderItem[], t) : [];

  return (
    <AppFrame back={back} title={title} deskDock={false} hasCommitAction phoneDock={null} mode={data.order.mode}>
      {placed ? (
        <>
          <section className="flex items-center gap-4 py-2" role="status">
            <span className="flex size-16 shrink-0 items-center justify-center rounded-full bg-hara text-paper">
              <CheckBold className="size-10" />
            </span>
            <div className="flex min-w-0 flex-col gap-1">
              <h1 className="font-display text-title-1 text-hara">{t("placed.title")}</h1>
              <p className="text-body-lg">{dealerName}</p>
            </div>
          </section>

          {/* "आगे क्या": what happens now, and the dealer one tap away. */}
          <section aria-labelledby="placed-next" className="flex flex-col gap-3 rounded-card border-[1.5px] border-ink bg-card p-4">
            <h2 id="placed-next" className="font-display text-title-2">
              {t("placed.nextTitle")}
            </h2>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2">
              {when ? (
                <>
                  <dt className="text-label text-ink-2">{t("placed.nextDelivery")}</dt>
                  <dd className="text-body">{when}</dd>
                </>
              ) : null}
              <dt className="text-label text-ink-2">{t("placed.nextPay")}</dt>
              <dd className="text-body">{quote?.creditDays ? t("parchi.credit", { n: quote.creditDays }) : t("parchi.cash")}</dd>
            </dl>
            {confirmNote ? (
              <div className="flex flex-col gap-1 border-t border-rule pt-3">
                <p className="text-label text-ink-2">{t("placed.dealerSaid")}</p>
                <p className="text-body">{confirmNote}</p>
              </div>
            ) : null}
            <div className="flex flex-wrap items-center gap-3">
              {contact?.kind === "number" ? (
                <DealerCallLink
                  phone={contact.phone}
                  display={spacedPhone(contact.phone)}
                  label={t("placed.nextCall", { dealer: dealerName })}
                  ariaLabel={t("notes.callAria", { name: dealerName, number: spacedPhone(contact.phone) })}
                />
              ) : null}
              <a href="#placed-calls" className="inline-flex min-h-14 items-center gap-2 px-2 text-label text-neel touch-manipulation">
                <SpeakerHighBold aria-hidden="true" className="size-5" />
                {t("placed.callsLink")}
              </a>
            </div>
          </section>

          {checks.length > 0 ? (
            // R55: what to check at delivery, from what the dealer confirmed (offerText.ts deliveryChecks).
            <section aria-labelledby="placed-check" className="flex flex-col gap-3 rounded-card border border-rule bg-card p-4">
              <h2 id="placed-check" className="font-display text-title-2">
                {t("placed.checkTitle")}
              </h2>
              <ul className="flex flex-col gap-2">
                {checks.map((line) => (
                  <li key={line} className="flex items-start gap-2 text-body">
                    <CheckBold aria-hidden="true" className="mt-1 size-4 shrink-0 text-hara" />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
              <p className="text-meta text-ink-2">{t("placed.checkNote")}</p>
            </section>
          ) : null}
        </>
      ) : (
        <section className="flex flex-col gap-3" aria-live="polite">
          <h1 className="font-display text-title-1">{t("placed.confirming")}</h1>
          {!inUndo && dealerName ? <p className="text-body text-ink-2">{t("placed.confirmingSub", { dealer: dealerName })}</p> : null}
          {inUndo ? (
            <>
              <p className="text-body-lg">{t("placed.undoIn", { s: undoLeft })}</p>
              <SecondaryButton
                tone="lal"
                className="min-h-16 text-title-2"
                icon={<XBold className="size-6" />}
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  await undo({ orderId: order._id }).catch(() => false);
                  router.replace(`/app/order/${order._id}/result`);
                }}
              >
                {t("placed.undo")}
              </SecondaryButton>
            </>
          ) : call && dealer ? (
            <div className="overflow-hidden rounded-card border border-rule bg-card">
              <DealerRow
                layout="phone"
                name={dealerName}
                initials={initials(dealerName)}
                area=""
                state={callStatus === "ringing" ? "ringing" : callStatus === "in_progress" ? "talking" : notReached ? "noAnswer" : "final"}
                statusLabel={
                  callStatus === "ringing"
                    ? t("status.ringing")
                    : callStatus === "in_progress"
                      ? t("placed.callRunning")
                      : unclear
                        ? t("placed.unclear")
                        : notReached
                          ? t("placed.notReached")
                          : (waitingLabel ?? t("status.final"))
                }
                slotLabels={{ rate: t("slot.rate"), gst: t("slot.gst"), delivery: t("slot.delivery"), credit: t("slot.credit"), known: t("slot.known"), pending: t("slot.pending") }}
                demoLabel={t("badge.demo")}
                sim={data.order.mode === "sim"}
                totalPaise={quote?.total}
              />
            </div>
          ) : (
            <p className="text-body text-ink-2">{t("placed.callRunning")}</p>
          )}
          {canRetry ? (
            <PrimaryButton
              icon={<ReplayBold className="size-6" />}
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                await retry({ orderId: order._id }).catch(() => false);
                setBusy(false);
              }}
            >
              {t("placed.retry")}
            </PrimaryButton>
          ) : null}
          {notReached ? (
            <SecondaryButton
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                const moved = await chooseAnother({ orderId: order._id }).catch(() => false);
                if (moved) router.replace(`/app/order/${order._id}/result`);
                else setBusy(false);
              }}
            >
              {t("placed.chooseAnother")}
            </SecondaryButton>
          ) : null}
        </section>
      )}

      {parchi}

      {placed ? (
        <div className="flex flex-col gap-3">
          <PrimaryButton onClick={() => setSharing(true)}>{t("placed.share")}</PrimaryButton>
          <SecondaryButton onClick={() => router.push("/app")}>{t("order.home")}</SecondaryButton>
          <ShareSheet orderId={order._id} open={sharing} onClose={() => setSharing(false)} />
        </div>
      ) : null}

      {placed ? (
        <CallNotesSection
          id="placed-calls"
          heading={t("placed.callsTitle")}
          sub={t(data.order.mode === "sim" ? "placed.callsSubDemo" : "placed.callsSub")}
          calls={data.calls}
          dealers={data.dealers}
          contacts={contacts}
          dealerOrder={[...(dealer ? [dealer._id] : []), ...(data.order.ranking ?? []).flatMap((qid) => data.quotes.filter((q) => q._id === qid).map((q) => q.dealerId as string))]}
          chosenDealerId={dealer?._id}
        />
      ) : null}
    </AppFrame>
  );
}
