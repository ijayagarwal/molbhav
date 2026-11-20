"use client";

import { useAuthActions } from "@convex-dev/auth/react";
import Link from "next/link";
import { useState } from "react";
import { PrimaryButton } from "@/components/mb/Buttons";
import { GoogleMark } from "@/components/mb/GoogleMark";
import { useT } from "@/lib/i18n/useT";
import { Page } from "./AccessPage";

/** Signed out, or an old anonymous session (before R26): continue with Google. */
export function SignInScreen({ oldSession = false }: { oldSession?: boolean }) {
  const { t } = useT();
  const { signIn } = useAuthActions();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const start = async () => {
    setBusy(true);
    setFailed(false);
    try {
      // Navigates to Google; the page comes back to /app signed in.
      await signIn("google", { redirectTo: `${window.location.origin}/app` });
    } catch {
      setFailed(true);
      setBusy(false);
    }
  };

  return (
    <Page>
      <section className="flex flex-1 flex-col gap-5" aria-labelledby="signin-title">
        <h1 id="signin-title" className="font-display text-title-1">
          {t("signin.title")}
        </h1>
        <p className="text-body-lg text-ink-2">{t("signin.body")}</p>
        {oldSession ? <p className="border-l-4 border-haldi pl-3 text-label">{t("signin.oldSession")}</p> : null}
        <ul className="flex flex-col gap-2 rounded-card border border-rule bg-card p-4">
          {(["signin.step1", "signin.step2", "signin.step3"] as const).map((k, i) => (
            <li key={k} className="flex items-start gap-3 text-body">
              <span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center rounded-full border-2 border-ink font-mono text-label">
                {i + 1}
              </span>
              <span className="pt-0.5">{t(k)}</span>
            </li>
          ))}
        </ul>
        <div className="mt-auto flex flex-col gap-3">
          {failed ? (
            <p role="alert" className="text-label text-lal">
              {t("signin.failed")}
            </p>
          ) : null}
          <PrimaryButton onClick={start} disabled={busy} aria-busy={busy} icon={<GoogleMark className="size-6 shrink-0" />}>
            {busy ? t("signin.opening") : t("signin.google")}
          </PrimaryButton>
          <p className="text-meta text-ink-2">
            {t("signin.privacyNote")}{" "}
            <Link href="/privacy" className="text-neel underline underline-offset-4">
              {t("waitlist.privacyLink")}
            </Link>
          </p>
        </div>
      </section>
    </Page>
  );
}
