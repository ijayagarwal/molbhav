import { fetchQuery } from "convex/nextjs";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { Parchi, SavingsParchi } from "@/components/mb/Parchi";
import { Wordmark } from "@/components/mb/Wordmark";
import { api } from "@/convex/_generated/api";
import { BeaconLink } from "@/features/marketing/BeaconLink";
import { trackAfterResponse } from "@/features/marketing/server";
import { sharedParchiText } from "@/features/share/sharedView";
import { DELIVER_BY } from "@/lib/config";
import { getServerDict } from "@/lib/i18n/server";

// /p/[publicId]: the shared parchi (G4, DESIGN §21.3, design/reference/SharedParchi.html). Opened from
// WhatsApp by site owners and family. Server-rendered, no Convex client. noindex. Never shows the site, a
// date, phone numbers, recordings or losing prices: share.get returns only what the mode allows. The preview's
// title and description say what the page says (features/share/sharedView.ts), a demo marked as a demo; an
// unknown or revoked link is a real 404 with the "link no longer works" page (not-found.tsx).
// Analytics (G6): parchi_open is recorded here after the response; the CTA sends parchi_cta and carries
// ref=parchi_<mode> to the landing page's waitlist (G5). Neither event carries the link's id.

/** One share.get per request, shared by the metadata and the page. */
const sharedView = cache(async (publicId: string) => await fetchQuery(api.share.get, { publicId }).catch(() => null));

export async function generateMetadata({ params }: PageProps<"/p/[publicId]">): Promise<Metadata> {
  const { publicId } = await params;
  const { lang, t } = await getServerDict();
  const robots = { index: false, follow: false };
  const view = await sharedView(publicId);
  if (view === null) return { title: `${t["shared.gone"]} · ${t["brand.name"]}`, robots };
  const text = sharedParchiText(view, lang, t);
  return {
    title: text.title,
    description: text.description,
    robots,
    openGraph: {
      title: text.title,
      description: text.description,
      url: `/p/${publicId}`,
      type: "website",
      siteName: t["brand.name"],
      locale: lang === "hi" ? "hi_IN" : "en_IN",
    },
    twitter: { card: "summary_large_image", title: text.title, description: text.description },
  };
}

export default async function SharedParchiPage({ params }: PageProps<"/p/[publicId]">) {
  const { publicId } = await params;
  const { lang, t } = await getServerDict();
  const view = await sharedView(publicId);
  if (view === null) notFound();

  await trackAfterResponse("parchi_open", { mode: view.mode }, "/p/[id]");
  const text = sharedParchiText(view, lang, t);

  return (
    <main className="mx-auto flex min-h-dvh max-w-[480px] flex-col gap-5 px-4 pb-10 pt-6">
      <Wordmark label={t["brand.name"]} height={30} />

      <div className="flex flex-col gap-1">
        <h1 className={`font-display text-title-1 ${text.isSaving ? "text-hara" : ""}`}>{text.headline}</h1>
        {text.sub !== null ? <p className="text-body text-ink-2">{text.sub}</p> : null}
      </div>

      {view.total !== null && text.dealer !== null ? (
        <Parchi
          heading={view.placed ? t["shared.placed"] : t["shared.found"]}
          status={view.deliveryBy ? DELIVER_BY[view.deliveryBy][lang] : ""}
          dealerName={text.dealer}
          totalPaise={view.total}
          allInLabel={t["parchi.allIn"]}
          lines={text.items.map((label) => ({ label, amount: "" }))}
          chips={[]}
          watermark={view.demo ? t["demo.watermark"] : undefined}
        />
      ) : (
        // Savings mode: the same receipt with no dealer and no total, the saving as its bottom line, and the DEMO
        // stamp in its header (audit, 2 Dec 2026: it was a floating stamp over two item lines).
        <SavingsParchi
          heading={view.placed ? t["shared.placed"] : t["shared.found"]}
          items={text.items}
          savedLabel={t["shared.savedRow"]}
          savedPaise={view.saved}
          watermark={view.demo ? t["demo.watermark"] : undefined}
        />
      )}

      <ul className="flex flex-col gap-2 text-body">
        <li>{t["shared.trustCalls"]}</li>
        <li>{t["shared.trustHonest"]}</li>
      </ul>

      <BeaconLink
        href={`/?ref=parchi_${view.mode}`}
        event="parchi_cta"
        eventProps={{ mode: view.mode }}
        className="press-paint inline-flex h-16 items-center justify-center rounded-card border-2 border-ink bg-haldi px-5 font-display text-title-2 shadow-paint"
      >
        {t["shared.cta"]}
      </BeaconLink>
    </main>
  );
}
