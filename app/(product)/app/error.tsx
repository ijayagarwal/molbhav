"use client";

import { useEffect } from "react";
import { PrimaryButton } from "@/components/mb/Buttons";
import { useT } from "@/lib/i18n/useT";

// /app error state: anything that throws while an app screen renders lands here, in the reader's language,
// instead of the framework's English page. Never blames the user (V5); "try again" re-renders the segment.
// Kept light (no wordmark): Next loads an error boundary's code with every /app page.
// One icon inlined (the icons module is ~6 KB gzipped and this boundary loads with every /app page).
function ReplayIcon({ className }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true" focusable="false" className={className}>
      <path d="M228,128a100,100,0,0,1-98.66,100H128a99.39,99.39,0,0,1-68.62-27.29,12,12,0,0,1,16.48-17.45,76,76,0,1,0-1.57-109c-.13.13-.25.25-.39.37L54.89,92H72a12,12,0,0,1,0,24H24a12,12,0,0,1-12-12V56a12,12,0,0,1,24,0V76.72L57.48,57.06A100,100,0,0,1,228,128Z" />
    </svg>
  );
}

export default function AppError({ error, retry }: { error: unknown; retry: () => void }) {
  const { t } = useT();
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[560px] flex-col gap-6 px-4 pb-[max(24px,env(safe-area-inset-bottom))] pt-6">
      <section className="flex flex-col gap-2" aria-labelledby="app-error">
        <h1 id="app-error" className="font-display text-title-1">
          {t("error.pageTitle")}
        </h1>
        <p role="alert" className="text-body text-ink-2">
          {t("error.pageHint")}
        </p>
      </section>
      <div className="mt-auto flex flex-col gap-3 lg:mt-0">
        <PrimaryButton icon={<ReplayIcon className="size-6" />} onClick={() => retry()}>
          {t("error.retry")}
        </PrimaryButton>
        <a href="/app" className="inline-flex min-h-14 items-center justify-center rounded-card border-[1.5px] border-ink bg-card px-4 text-label">
          {t("order.home")}
        </a>
      </div>
    </main>
  );
}
