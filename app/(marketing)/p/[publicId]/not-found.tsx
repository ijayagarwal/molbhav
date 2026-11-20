import { Wordmark } from "@/components/mb/Wordmark";
import { getServerDict } from "@/lib/i18n/server";

// An unknown or revoked shared parchi (G4): the page answers 404 (notFound() in page.tsx), with the same friendly
// words it always had and a way on to the landing page. Server component with no client code: plain links, like
// app/not-found.tsx (next/link would ship its client chunk with the page for nothing).
export default async function SharedParchiGone() {
  const { t } = await getServerDict();
  return (
    <main className="mx-auto flex min-h-dvh max-w-[480px] flex-col gap-4 px-4 py-10">
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- a 404 needs no client navigation (see above) */}
      <a href="/?home" aria-label={t["privacy.home"]} className="flex min-h-14 w-fit items-center">
        <Wordmark label={t["brand.name"]} height={30} />
      </a>
      <h1 className="font-display text-title-1">{t["shared.gone"]}</h1>
      <p className="text-body text-ink-2">{t["shared.goneHint"]}</p>
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- a 404 needs no client navigation (see above) */}
      <a href="/?home" className="inline-flex min-h-14 w-fit items-center rounded-card border-[1.5px] border-ink bg-card px-5 text-label">
        {t["notFound.home"]}
      </a>
    </main>
  );
}
