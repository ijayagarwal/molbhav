import Link from "next/link";
import { Wordmark } from "@/components/mb/Wordmark";
import { getServerDict } from "@/lib/i18n/server";

const MISSING = "NEXT_PUBLIC_CONVEX_URL";

// Shown on the product surfaces (/app, /try, …) when NEXT_PUBLIC_CONVEX_URL is not set, e.g. a copy started with
// `docker compose up` and no .env (hackathon rule: the app starts without keys and says when a key is missing).
// The landing, /dealer and /privacy need no backend to render. Server component, no Convex.
export async function BackendNotSet() {
  const { t } = await getServerDict();
  return (
    <main className="flex min-h-dvh items-center justify-center bg-paper px-4 py-12 text-ink">
      <div className="flex w-full max-w-[560px] flex-col gap-5 rounded-sheet border-2 border-ink bg-card p-6 shadow-paint-lg sm:p-8">
        <Wordmark label={t["brand.name"]} height={30} />
        <h1 className="font-display text-title-1">{t["setup.title"]}</h1>
        <p className="text-body-lg text-ink-2">{t["setup.body"]}</p>
        <p className="w-fit rounded-card bg-paper px-3 py-2 font-mono text-label">{MISSING}</p>
        <div className="flex flex-col gap-3 sm:flex-row">
          <a
            href="https://www.callagent.dev/try"
            className="press-paint inline-flex min-h-14 items-center justify-center rounded-card border-2 border-ink bg-haldi px-5 text-label text-ink shadow-paint"
          >
            {t["setup.live"]}
          </a>
          <Link href="/?home" className="inline-flex min-h-14 items-center justify-center rounded-card border-[1.5px] border-ink bg-card px-5 text-label text-ink">
            {t["setup.home"]}
          </Link>
        </div>
      </div>
    </main>
  );
}
