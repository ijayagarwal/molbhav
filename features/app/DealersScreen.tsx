"use client";

// Choose dealers (DESIGN §12.4): the regular dealer pinned ("आख़िर में match का मौका", held for the match
// call unless "पहले भी पूछिए", P1), the dealer book on by default (R13), more dealers in the city (same
// area first), the AI-disclosure footer and "कॉल शुरू कीजिए". Sim mode: DEMO dealers only, no real calls.
import { useMutation, useQuery } from "convex/react";
import { ConvexError } from "convex/values";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { PrimaryButton } from "@/components/mb/Buttons";
import { DeskActionBar } from "@/components/mb/DeskActionBar";
import { CheckBold, PhoneBold } from "@/components/mb/icons";
import { ModeBadge } from "@/components/mb/ModeBadge";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { CITY_AREAS } from "@/lib/config";
import type { DictKey } from "@/lib/i18n/getDict";
import { useT } from "@/lib/i18n/useT";
import { initials } from "@/lib/initials";
import { AppFrame } from "./AppFrame";
import { OrderLoading, OrderMissing } from "./OrderStates";
import { useNow } from "./useNow";
import { useOrderScreen } from "./useOrderScreen";

/** Why a live start was refused, in the contractor's words (grouped reasons only, R18). */
const REFUSAL: Record<string, DictKey> = {
  live_off: "dial.liveOff",
  not_verified: "dial.notVerified",
  daily_cap: "dial.dailyCap",
  call_hours: "dial.callHours",
  dealer_unavailable: "dial.dealerUnavailable",
  // Audit, 2 Dec 2026: these used to read "Couldn't connect. Please reopen the page."
  no_dealers: "dealers.needQuoteDealer",
  live_sweep_limit: "dealers.sweepLimit",
  too_many_dealers: "dealers.tooMany",
};

interface DealerView {
  _id: Id<"dealers">;
  name: string;
  nameHi: string | null;
  area: string;
  askFirst: boolean;
  /** Live on Bolna's trial: whether Bolna can dial this number now (on its verified list). */
  reachable?: boolean;
}

function DealerChoice({ d, lang, checked, onToggle, badge, line, blocked }: { d: DealerView; lang: "hi" | "en"; checked: boolean; onToggle?: () => void; badge?: string; line?: string; blocked?: string }) {
  const name = lang === "hi" ? (d.nameHi ?? d.name) : d.name;
  const area = CITY_AREAS.Jaipur.find((a) => a.key === d.area)?.[lang] ?? d.area;
  const body = (
    <>
      <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-full bg-cement font-display text-label">
        {initials(name)}
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate font-display text-title-2">{name}</span>
        <span className="flex flex-wrap items-center gap-2 text-meta text-ink-2">
          {badge ? <span className="rounded-card border border-ink px-2 text-label text-ink">{badge}</span> : null}
          {line ?? area}
        </span>
        {blocked ? <span className="text-meta text-lal">{blocked}</span> : null}
      </span>
    </>
  );
  if (blocked) return <div className="flex min-h-[72px] items-center gap-3 px-4 py-3 opacity-80">{body}</div>;
  if (!onToggle) return <div className="flex min-h-[72px] items-center gap-3 px-4 py-3">{body}</div>;
  return (
    <button type="button" role="checkbox" aria-checked={checked} onClick={onToggle} className="flex min-h-[72px] w-full items-center gap-3 px-4 py-3 text-left">
      {body}
      <span aria-hidden="true" className={`flex size-8 shrink-0 items-center justify-center rounded-parchi border-2 ${checked ? "border-ink bg-ink text-paper" : "border-ink-3 bg-card"}`}>
        {checked ? <CheckBold className="size-5" /> : null}
      </span>
    </button>
  );
}

export function DealersScreen({ orderId }: { orderId: string }) {
  const { t, lang } = useT();
  const router = useRouter();
  const order = useOrderScreen(orderId, "dealers");
  // Live calls are offered only when the server says this contractor may start one right now (settings.liveAvailable;
  // sweep.start and claimDial check everything again). Sim stays the default for every order (hard rule 1).
  const minute = Math.floor(useNow(30_000) / 60_000);
  const liveStatus = useQuery(api.settings.liveAvailable, order ? { at: minute } : "skip");
  const isAdmin = useQuery(api.admin.amIAdmin, liveStatus?.reason === "not_verified" && order?.mode === "live" ? {} : "skip");
  const [chosenMode, setChosenMode] = useState<"sim" | "live">("sim");
  const mode = liveStatus?.available === true ? chosenMode : "sim";
  const view = useQuery(api.dealers.forOrder, order ? { orderId: order._id, mode } : "skip");
  const setAskFirst = useMutation(api.dealers.setAskFirst);
  const start = useMutation(api.sweep.start);
  // null = the default selection (the book); a Set once the contractor changes it.
  const [picked, setPicked] = useState<Set<string> | null>(null);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<DictKey | null>(null);

  // Home, not Confirm: the order is already "confirmed", so /confirm would bounce straight back here.
  const back = { href: "/app", label: t("rail.home") };
  if (order === undefined || (order && view === undefined)) {
    return (
      <AppFrame back={back} title={t("dealers.title")} deskDock={false} phoneDock={null}>
        <OrderLoading />
      </AppFrame>
    );
  }
  if (order === null || !view) {
    return (
      <AppFrame back={back} title={t("dealers.title")} deskDock={false} phoneDock={null}>
        <OrderMissing />
      </AppFrame>
    );
  }

  const canPick = (d: DealerView) => d.reachable !== false;
  const selected = picked ?? new Set(view.saved.filter(canPick).map((d) => d._id as string));
  const blockedNote = (d: DealerView) => (canPick(d) ? undefined : t("dealers.notOnBolna"));
  const toggle = (id: string) => {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setPicked(next);
  };
  // The regular dealer is called only when he can be (on the trial: on Bolna's list); held back for the match
  // round he needs at least one other dealer to compare with, unless he is asked first (P1).
  const regularCallable = view.regular !== undefined && view.regular !== null && canPick(view.regular);
  const quoteCalls = selected.size + (regularCallable && view.regular!.askFirst ? 1 : 0);
  const callCount = selected.size + (regularCallable ? 1 : 0);

  const go = async () => {
    if (quoteCalls === 0) return;
    setStarting(true);
    setError(null);
    try {
      const ids = [...selected, ...(regularCallable ? [view.regular!._id] : [])] as Id<"dealers">[];
      await start({ orderId: order._id, mode, dealerIds: ids });
      router.push(`/app/order/${order._id}/sweep`);
    } catch (e) {
      const data = e instanceof ConvexError ? (e.data as { code?: string; reason?: string }) : {};
      setError(REFUSAL[data.reason ?? data.code ?? ""] ?? "session.error");
      setStarting(false);
    }
  };

  const footer = (
    <div className="flex flex-col gap-2">
      <p className="text-center text-meta text-ink-2">{t("dealers.footer", { n: callCount })}</p>
      {error ? (
        <p role="alert" className="text-center text-label text-lal">
          {t(error)}
        </p>
      ) : null}
      <PrimaryButton icon={<PhoneBold className="size-6" />} onClick={go} disabled={quoteCalls === 0 || starting} aria-busy={starting}>
        {quoteCalls === 0 ? t("dealers.pickOne") : t("dealers.start")}
      </PrimaryButton>
    </div>
  );

  return (
    <AppFrame back={back} title={t("dealers.title")} deskDock={false} phoneDock={footer} hasCommitAction mode={mode}>
      {/* Phone: the top bar carries the title and DEMO; the heading stays for screen readers. */}
      <div className="flex items-center justify-between gap-3 max-lg:sr-only">
        <h1 className="font-display text-title-1">{t("dealers.title")}</h1>
        <ModeBadge mode={mode} label={mode === "live" ? t("badge.live") : t("badge.demo")} />
      </div>
      {liveStatus?.available ? (
        <div role="radiogroup" aria-label={t("dealers.modeLabel")} className="grid grid-cols-2 gap-2">
          {(["sim", "live"] as const).map((m) => (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={mode === m}
              onClick={() => {
                setChosenMode(m);
                setPicked(null);
                setError(null);
              }}
              className={`flex min-h-14 items-center justify-center rounded-card border-2 px-3 text-label ${mode === m ? (m === "live" ? "border-lal bg-lal text-paper" : "border-ink bg-ink text-paper") : "border-ink bg-card text-ink"}`}
            >
              {m === "live" ? t("dealers.modeLive") : t("dealers.modeDemo")}
            </button>
          ))}
        </div>
      ) : null}
      {/* On a live-ready deployment the contractor hears why Live isn't offered where it matters: the daily limit
          or call hours (only someone with real calls switched on reaches those), and "not switched on for your
          account" only on an order that already ran with real calls, not on every demo order (audit, 2 Dec 2026).
          live_off says nothing. */}
      {liveStatus && !liveStatus.available && ((liveStatus.reason === "not_verified" && order.mode === "live") || liveStatus.reason === "daily_cap" || liveStatus.reason === "call_hours") ? (
        <p role="status" className="rounded-card border border-rule bg-card px-4 py-3 text-meta text-ink-2">
          {t(REFUSAL[liveStatus.reason])}
          {liveStatus.reason === "not_verified" && isAdmin === true ? ` ${t("dial.notVerifiedAdmin")}` : ""}
        </p>
      ) : null}
      {mode === "live" ? (
        <p className="rounded-card border-2 border-lal bg-card px-4 py-3 text-label text-lal">{t("dealers.liveNote")}</p>
      ) : (
        <p className="rounded-card bg-cement px-4 py-3 text-meta">{t("dealers.demo")}</p>
      )}
      {mode === "live" && !view.regular && view.saved.length === 0 && view.others.length === 0 ? (
        <p className="text-body text-ink-2">{t("dealers.liveEmpty")}</p>
      ) : null}

      {view.regular ? (
        <section className="overflow-hidden rounded-card border-2 border-ink bg-card" aria-label={t("badge.regular")}>
          <DealerChoice
            d={view.regular}
            lang={lang}
            checked={regularCallable}
            badge={t("badge.regular")}
            line={view.regular.askFirst ? undefined : t("dealers.matchLater")}
            blocked={blockedNote(view.regular)}
          />
          <button
            type="button"
            role="switch"
            aria-checked={view.regular.askFirst}
            onClick={() => setAskFirst({ dealerId: view.regular!._id, askFirst: !view.regular!.askFirst })}
            className="flex min-h-14 w-full items-center justify-between gap-3 border-t border-rule px-4 text-label"
          >
            {t("dealers.askFirst")}
            <span aria-hidden="true" className={`inline-flex h-8 w-14 items-center rounded-full border-[1.5px] px-1 ${view.regular.askFirst ? "border-ink bg-ink" : "border-ink-3 bg-cement"}`}>
              <span className={`size-6 rounded-full bg-card transition-transform ${view.regular.askFirst ? "translate-x-5" : ""}`} />
            </span>
          </button>
        </section>
      ) : null}

      {view.saved.length > 0 ? (
        <section className="flex flex-col gap-2" aria-labelledby="book">
          <h2 id="book" className="font-display text-title-2">
            {t("dealers.book")}
          </h2>
          <div className="divide-y divide-rule overflow-hidden rounded-card border border-rule bg-card">
            {view.saved.map((d) => (
              <DealerChoice key={d._id} d={d} lang={lang} checked={selected.has(d._id)} onToggle={() => toggle(d._id)} blocked={blockedNote(d)} />
            ))}
          </div>
        </section>
      ) : null}

      {view.others.length > 0 ? (
        <section className="flex flex-col gap-2" aria-labelledby="others">
          <h2 id="others" className="font-display text-title-2">
            {t("dealers.others")}
          </h2>
          <div className="divide-y divide-rule overflow-hidden rounded-card border border-rule bg-card">
            {view.others.map((d) => (
              <DealerChoice key={d._id} d={d} lang={lang} checked={selected.has(d._id)} onToggle={() => toggle(d._id)} blocked={blockedNote(d)} />
            ))}
          </div>
        </section>
      ) : null}

      <DeskActionBar>{footer}</DeskActionBar>
    </AppFrame>
  );
}
