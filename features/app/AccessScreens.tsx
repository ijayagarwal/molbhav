"use client";

// What /app shows before the app itself (DECISIONS R26): sign in with Google; wait for the founders' approval
// (with the profile, an edit, and the /try demo meanwhile); or a blocked account. Each is a whole page, without
// the app frame (which would ask for orders this person may not read). account.me is reactive, so an approval
// in the admin panel opens the app here without a reload.
import { useAuthActions } from "@convex-dev/auth/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { PrimaryButton, SecondaryButton } from "@/components/mb/Buttons";
import { CheckBold, ClockBold, StopBold } from "@/components/mb/icons";
import { spacedPhone } from "@/lib/profile";
import { useT } from "@/lib/i18n/useT";
import { Page } from "./AccessPage";
import { ProfileForm, type Profile } from "./ProfileForm";

function useLogOut() {
  const { signOut } = useAuthActions();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const logOut = async () => {
    setBusy(true);
    try {
      await signOut();
    } finally {
      setBusy(false);
      router.replace("/app");
      router.refresh();
    }
  };
  return { busy, logOut };
}

/** Profile saved; a founder hasn't approved yet. */
export function PendingScreen({ email, profile }: { email: string | null; profile: Profile }) {
  const { t } = useT();
  const { busy, logOut } = useLogOut();
  const [editing, setEditing] = useState(false);

  return (
    <Page>
      <section className="flex flex-1 flex-col gap-5" aria-labelledby="pending-title">
        <p className="flex items-center gap-2 text-label text-hara">
          <CheckBold aria-hidden="true" className="size-5 shrink-0" />
          {t("pending.saved")}
        </p>
        <h1 id="pending-title" className="font-display text-title-1">
          {t("pending.title", { name: profile.name })}
        </h1>
        <p className="flex items-start gap-3 rounded-card border border-rule bg-cement p-4 text-body text-ink">
          <ClockBold aria-hidden="true" className="mt-0.5 size-6 shrink-0" />
          <span>{t("pending.body")}</span>
        </p>

        <section aria-labelledby="pending-profile" className="flex flex-col gap-3 rounded-card border border-rule bg-card p-4">
          <h2 id="pending-profile" className="font-display text-title-2">
            {t("pending.yourDetails")}
          </h2>
          {editing ? (
            <ProfileForm profile={profile} onDone={() => setEditing(false)} />
          ) : (
            <>
              <dl className="flex flex-col gap-2 text-body">
                <div className="flex flex-col">
                  <dt className="text-meta text-ink-2">{t("onboarding.nameLabel")}</dt>
                  <dd>{profile.name}</dd>
                </div>
                <div className="flex flex-col">
                  <dt className="text-meta text-ink-2">{t("onboarding.phoneLabel")}</dt>
                  <dd className="font-mono">{profile.phone === null ? "—" : spacedPhone(profile.phone)}</dd>
                </div>
                <div className="flex flex-col">
                  <dt className="text-meta text-ink-2">{t("onboarding.addressLabel")}</dt>
                  <dd className="break-words">{profile.address ?? "—"}</dd>
                </div>
                {email !== null ? (
                  <div className="flex flex-col">
                    <dt className="text-meta text-ink-2">{t("pending.google")}</dt>
                    <dd className="break-all">{email}</dd>
                  </div>
                ) : null}
              </dl>
              <SecondaryButton onClick={() => setEditing(true)} className="w-full sm:w-fit">
                {t("pending.edit")}
              </SecondaryButton>
            </>
          )}
        </section>

        <div className="mt-auto flex flex-col gap-3">
          <Link
            href="/try"
            className="flex min-h-14 items-center justify-center rounded-card border-[1.5px] border-ink bg-card px-4 text-label"
          >
            {t("pending.tryDemo")}
          </Link>
          <button
            type="button"
            onClick={logOut}
            disabled={busy}
            className="inline-flex min-h-14 w-fit items-center text-label text-neel underline underline-offset-4 disabled:text-ink-3"
          >
            {t("logout.button")}
          </button>
        </div>
      </section>
    </Page>
  );
}

/** A founder blocked this account. */
export function BlockedScreen({ email }: { email: string | null }) {
  const { t } = useT();
  const { busy, logOut } = useLogOut();
  return (
    <Page>
      <section className="flex flex-1 flex-col gap-5" aria-labelledby="blocked-title">
        <h1 id="blocked-title" className="flex items-center gap-3 font-display text-title-1">
          <StopBold aria-hidden="true" className="size-8 shrink-0 text-lal" />
          {t("blocked.title")}
        </h1>
        <p className="text-body-lg text-ink-2">{t("blocked.body")}</p>
        {email !== null ? <p className="break-all text-meta text-ink-2">{t("blocked.signedInAs", { email })}</p> : null}
        <div className="mt-auto">
          <PrimaryButton onClick={logOut} disabled={busy} aria-busy={busy}>
            {t("logout.button")}
          </PrimaryButton>
        </div>
      </section>
    </Page>
  );
}
