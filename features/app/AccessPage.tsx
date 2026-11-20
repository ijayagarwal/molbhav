"use client";

import type { ReactNode } from "react";
import { Wordmark } from "@/components/mb/Wordmark";
import { LangSwitch } from "@/features/i18n/LangSwitch";
import { useT } from "@/lib/i18n/useT";

export function Page({ children }: { children: ReactNode }) {
  const { t } = useT();
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[560px] flex-col gap-6 px-4 pb-[max(24px,env(safe-area-inset-bottom))] pt-6">
      <header className="flex items-center justify-between gap-3">
        <Wordmark label={t("brand.name")} height={30} />
        <LangSwitch label={t("home.langSwitch")} />
      </header>
      {children}
    </main>
  );
}
