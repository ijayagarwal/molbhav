"use client";

// One dealer's whole offer on Result (R50), opened from its row in "सभी dealers के रेट": the parchi with every
// item, GST and charges (lib/pricing.ts math), what is still unsettled when it can't win yet, why a set-aside
// offer didn't go through, and the way to confirm this dealer: plainly when it is ranked, "जाँच के साथ" when it
// still needs a check (the confirm call says the full total and needs a clear हाँ, C5), never when part of the
// order has no rate or he is short of stock.
import { SecondaryButton } from "@/components/mb/Buttons";
import { CheckBold, XBold } from "@/components/mb/icons";
import { Parchi } from "@/components/mb/Parchi";
import type { OrderItem } from "@/lib/domain";
import type { DictKey } from "@/lib/i18n/getDict";
import { useT } from "@/lib/i18n/useT";
import type { Offer } from "@/lib/result";
import { parchiChips, parchiLines, type BoardQuote } from "./offerText";

interface Props {
  offer: Offer;
  quote: BoardQuote;
  dealerName: string;
  items: OrderItem[];
  wantsCredit: boolean;
  sim: boolean;
  /** A set-aside offer: what the confirm call's note says happened. */
  note?: string;
  placing: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

export function OfferDetail({ offer, quote, dealerName, items, wantsCredit, sim, note, placing, onConfirm, onClose }: Props) {
  const { t, lang } = useT();
  const status = offer.kind === "check" ? t("offer.tagCheck") : offer.kind === "setAside" ? t("offer.tagSetAside") : offer.winner ? t("status.best") : t("status.final");
  return (
    <section id="offer-detail" aria-labelledby="offer-detail-title" tabIndex={-1} className="flex scroll-mt-20 flex-col gap-3 outline-none">
      <div className="flex items-center justify-between gap-3">
        <h2 id="offer-detail-title" className="font-display text-title-2">
          {t("offer.detailTitle", { dealer: dealerName })}
        </h2>
        <button
          type="button"
          onClick={onClose}
          className="inline-flex min-h-14 shrink-0 items-center gap-1 px-2 text-label text-neel touch-manipulation"
        >
          <XBold aria-hidden="true" className="size-5" />
          {t("offer.close")}
        </button>
      </div>
      <Parchi
        heading={t("parchi.title")}
        status={status}
        statusTone={offer.kind === "check" ? "lal" : offer.kind === "setAside" ? "muted" : "hara"}
        dealerName={dealerName}
        totalPaise={quote.total}
        allInLabel={quote.totalSource === "stated" ? t("result.statedTotal") : t("parchi.allIn")}
        lines={parchiLines(quote, items, wantsCredit, t)}
        chips={parchiChips(quote, t, lang)}
        watermark={sim ? t("demo.watermark") : undefined}
      />
      {offer.kind === "check" ? (
        <div className="flex flex-col gap-2 rounded-card border-[1.5px] border-lal bg-card p-4">
          <p className="text-label text-lal">{t("offer.whyCheck")}</p>
          <ul className="flex flex-col gap-1">
            {quote.flags.map((f) => (
              <li key={f} className="flex gap-2 text-body">
                <span aria-hidden="true" className="mt-2.5 size-1.5 shrink-0 rounded-full bg-lal" />
                {t(`offer.flag.${f}` as DictKey)}
              </li>
            ))}
          </ul>
          <p className="text-meta text-ink-2">{t(offer.placeable ? "offer.checkNote" : "offer.cantPlace")}</p>
        </div>
      ) : null}
      {offer.kind === "setAside" ? (
        <div className="flex flex-col gap-1 rounded-card border border-rule bg-card p-4">
          <p className="text-label">{t("offer.setAsideWhy")}</p>
          {note ? <p className="text-body text-ink-2">{note}</p> : null}
        </div>
      ) : null}
      {offer.placeable && !offer.winner ? (
        <SecondaryButton icon={<CheckBold className="size-6" />} onClick={onConfirm} disabled={placing} aria-busy={placing}>
          {placing ? t("result.placing") : offer.kind === "check" ? t("offer.confirmWithCheck") : t("result.confirm", { dealer: dealerName })}
        </SecondaryButton>
      ) : null}
    </section>
  );
}
