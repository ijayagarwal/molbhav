import type { Metadata } from "next";
import Link from "next/link";
import { MicBold } from "@/components/mb/icons";
import { Wordmark } from "@/components/mb/Wordmark";
import { getServerDict } from "@/lib/i18n/server";

// The site's 404 (any unknown address, e.g. someone typing /demo during a showcase): the wordmark, plain words in
// the visitor's language, and the two ways on, the landing page and the demo. Next.js sends this file with every
// route under it, so it stays a server component with no client code. Next.js adds the noindex itself.
export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getServerDict();
  return { title: `${t["notFound.title"]} · ${t["brand.name"]}` };
}

export default async function NotFound() {
  const { t } = await getServerDict();
  return (
    <main className="mx-auto flex min-h-dvh max-w-[640px] flex-col gap-6 px-4 py-10 lg:py-16">
      <Link href="/?home" aria-label={t["privacy.home"]} className="flex min-h-14 w-fit items-center">
        <Wordmark label={t["brand.name"]} height={30} />
      </Link>
      <div className="flex flex-col gap-3">
        <h1 className="font-display text-title-1">{t["notFound.title"]}</h1>
        <p className="text-body-lg text-ink-2">{t["notFound.body"]}</p>
      </div>
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
        <Link
          href="/?home"
          className="press-paint inline-flex min-h-16 items-center justify-center rounded-card border-2 border-ink bg-haldi px-6 font-display text-title-2 shadow-paint"
        >
          {t["notFound.home"]}
        </Link>
        <Link href="/try" className="inline-flex min-h-16 items-center justify-center gap-3 rounded-card border-[1.5px] border-ink bg-card px-5 text-label">
          <MicBold aria-hidden="true" className="size-5" />
          {t["landing.tryCta"]}
        </Link>
      </div>
    </main>
  );
}
