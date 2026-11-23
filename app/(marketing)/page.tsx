import type { Metadata } from "next";
import Link from "next/link";
import { CheckBold, MicBold, NextBold, PhoneBold, XBold } from "@/components/mb/icons";
import { CallDemoPlayer } from "@/features/marketing/CallDemoPlayer";
import { CALL_DEMO, callDemoSrc } from "@/features/marketing/callDemo";
import { landedExample } from "@/features/marketing/landedExample";
import { HeroBoardLazy } from "@/features/marketing/HeroBoardLazy";
import { heroBoardData } from "@/features/marketing/heroData";
import { SiteFooter, SiteHeader } from "@/features/marketing/SiteChrome";
import { WaitlistForm } from "@/features/marketing/WaitlistForm";
import { WhatsAppLink } from "@/features/marketing/WhatsAppLink";
import { TEAM_MEMBERS, contactEmails, contactPhone, whatsappDigits } from "@/features/marketing/contact";
import { format } from "@/lib/i18n/format";
import { formatPaise, formatRate } from "@/lib/numbers";
import { getServerDict } from "@/lib/i18n/server";
import { cleanRef } from "@/lib/waitlist";

// The landing page (DESIGN §21.1, R30; design/reference/Landing.html, LandingPhone.html), server-only (F2):
// hero (with an order to say and a call button) → what's live today → how it works → hear a call (a DEMO
// recreated with AI voices; the consented real-recording proof band of G1 still waits) → landed price, priced by
// lib/pricing.ts → honest rules and what Molbhav never does → the sandbox → one engine, many markets → for
// dealers → FAQ → team and contact → waitlist, plus a call/demo bar on phones. Pilot wording (G2): our team calls
// dealers today and AI calls are in testing on the team's phones; nothing claims live AI calls to real dealers.
// The hero's live board and the call player are the only client islands; no Convex, no network.

export async function generateMetadata(): Promise<Metadata> {
  const { lang, t } = await getServerDict();
  return {
    title: t["meta.landingTitle"],
    description: t["meta.landingDescription"],
    alternates: { canonical: "/" },
    openGraph: { title: t["meta.landingTitle"], description: t["meta.landingDescription"], url: "/", type: "website", siteName: t["brand.name"], locale: lang === "hi" ? "hi_IN" : "en_IN" },
    twitter: { card: "summary_large_image", title: t["meta.landingTitle"], description: t["meta.landingDescription"] },
  };
}

export default async function LandingPage({ searchParams }: PageProps<"/">) {
  const { lang, t } = await getServerDict();
  const rawRef = (await searchParams).ref;
  const refCode = cleanRef(typeof rawRef === "string" ? rawRef : undefined);
  const hasWhatsApp = whatsappDigits() !== null;
  const board = heroBoardData(lang, t);
  const landed = landedExample();
  const phone = contactPhone();
  const emails = contactEmails();
  const rateUnit = (u: "kg" | "bag") => t[`rateUnit.${u}`];
  const rupees = (r: number) => (r === 0 ? t["parchi.free"] : formatPaise(r * 100));
  const faq = ([1, 2, 3, 4, 5, 6, 7] as const).map((n) => ({ q: t[`landing.faq${n}q`], a: t[`landing.faq${n}a`] }));
  const later = [t["landing.catPg"], t["landing.catFlats"], t["landing.catShops"], t["landing.catTransport"], t["landing.catServices"]];

  const steps = [
    { n: 1, title: t["landing.step1Title"], body: t["landing.step1"] },
    { n: 2, title: t["landing.step2Title"], body: t["landing.step2"] },
    { n: 3, title: t["landing.step3Title"], body: t["landing.step3"] },
  ];

  return (
    <div className="min-h-dvh bg-paper pb-24 lg:pb-0">
      <SiteHeader lang={lang} t={t} sections />

      <main>
        <section className="mx-auto grid max-w-[1200px] grid-cols-[minmax(0,1fr)] gap-10 px-4 pb-14 pt-6 lg:grid-cols-[minmax(0,1fr)_460px] lg:items-center lg:px-8 lg:pt-12">
          <div className="flex flex-col gap-5">
            <span className="w-fit rounded-card bg-cement px-3 py-1 text-label text-ink-2">{t["landing.eyebrow"]}</span>
            <h1 className="font-display text-[clamp(2.5rem,7vw,4.5rem)] leading-[1.1]">
              {t["landing.heroLine1"]}
              <br />
              {t["landing.heroLine2"]}
            </h1>
            <p className="max-w-[60ch] text-body-lg text-ink-2">{t["landing.sub"]}</p>
            <p className="max-w-[60ch] rounded-card border border-rule bg-card px-4 py-3 text-body">
              <span className="text-label text-ink-2">{t["landing.sayLike"]}: </span>
              {t["home.exampleText"]}
            </p>
            <div className="flex flex-col gap-2">
              <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                {/* The demo anyone can run, not the app's sign-up and approval wall (the mockup points it at #try). */}
                <Link
                  href="/try"
                  className="press-paint inline-flex h-16 items-center justify-center gap-3 rounded-card border-2 border-ink bg-haldi px-6 font-display text-title-2 shadow-paint lg:w-fit"
                >
                  <MicBold className="size-6" />
                  {t["landing.cta"]}
                </Link>
                <WhatsAppLink text={t["landing.whatsappText"]} label={t["landing.whatsapp"]} variant="secondary" />
                {phone !== null ? (
                  // Desk only: on phones the bottom bar already has the call button.
                  <a href={phone.href} className="hidden h-16 items-center justify-center gap-2 rounded-card border-[1.5px] border-ink bg-card px-5 text-label lg:inline-flex lg:w-fit">
                    <PhoneBold aria-hidden="true" className="size-5" />
                    {t["landing.callUs"]}
                  </a>
                ) : null}
              </div>
              <span className="text-meta text-ink-2">{t["landing.demoNote"]}</span>
            </div>
          </div>
          <HeroBoardLazy data={board} />
        </section>

        <section id="live" aria-labelledby="live-title" className="scroll-mt-4 border-t border-rule bg-cement">
          <div className="mx-auto flex max-w-[1200px] flex-col gap-4 px-4 py-10 lg:px-8">
            <h2 id="live-title" className="font-display text-title-2">
              {t["landing.liveTitle"]}
            </h2>
            <ul className="grid gap-3 lg:grid-cols-3">
              {(
                [
                  ["landing.live1Title", "landing.live1", "hara"],
                  ["landing.live2Title", "landing.live2", "hara"],
                  ["landing.live3Title", "landing.live3", "haldi"],
                ] as const
              ).map(([title, body, tone]) => (
                <li key={title} className="flex gap-3 rounded-card border border-rule bg-card p-4">
                  <span aria-hidden="true" className={`mt-1 size-3 shrink-0 rounded-full ${tone === "hara" ? "bg-hara" : "bg-haldi"}`} />
                  <span className="flex flex-col gap-1">
                    <span className="text-label">{t[title]}</span>
                    <span className="text-body text-ink-2">{t[body]}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section id="how" className="scroll-mt-4 border-t border-rule bg-card">
          <div className="mx-auto flex max-w-[1200px] flex-col gap-6 px-4 py-12 lg:px-8">
            <h2 className="font-display text-title-1">{t["landing.howTitle"]}</h2>
            <ol className="grid gap-6 lg:grid-cols-3">
              {steps.map((s) => (
                <li key={s.n} className="flex gap-4">
                  <span aria-hidden="true" className="flex size-12 shrink-0 items-center justify-center rounded-full border-2 border-ink bg-haldi font-display text-title-2">
                    {s.n}
                  </span>
                  <span className="flex flex-col gap-1">
                    <span className="font-display text-title-2">{s.title}</span>
                    <span className="text-body text-ink-2">{s.body}</span>
                  </span>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="hear" aria-labelledby="hear-title" className="scroll-mt-4 border-t border-rule">
          <div className="mx-auto grid max-w-[1200px] grid-cols-[minmax(0,1fr)] gap-8 px-4 py-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-12 lg:px-8">
            <div className="flex flex-col gap-3">
              <h2 id="hear-title" className="font-display text-title-1">
                {t["landing.hearTitle"]}
              </h2>
              <p className="text-body-lg text-ink-2">{t["landing.hearBody"]}</p>
              <p className="w-fit rounded-card bg-cement px-3 py-1 text-meta text-ink-2">{t["landing.hearLabel"]}</p>
            </div>
            <CallDemoPlayer
              lines={CALL_DEMO.map((l, i) => ({ who: l.who, hi: l.hi, gloss: lang === "en" ? l.en : undefined, src: callDemoSrc(i) }))}
              labels={{ play: t["landing.hearPlay"], pause: t["landing.hearPause"], ai: t["landing.hearAi"], dealer: t["landing.hearDealer"], fromHere: t["landing.hearLine"] }}
            />
          </div>
        </section>

        <section id="landed" aria-labelledby="landed-title" className="scroll-mt-4 border-t border-rule bg-card">
          <div className="mx-auto flex max-w-[1200px] flex-col gap-6 px-4 py-12 lg:px-8">
            <div className="flex max-w-[60ch] flex-col gap-3">
              <h2 id="landed-title" className="font-display text-title-1">
                {t["landing.landedTitle"]}
              </h2>
              <p className="text-body-lg text-ink-2">{t["landing.landedBody"]}</p>
              <p className="w-fit rounded-card bg-cement px-3 py-1 text-meta text-ink-2">{t["landing.landedLabel"]}</p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {(
                [
                  [t["landing.landedA"], landed.low, "low"],
                  [t["landing.landedB"], landed.best, "best"],
                ] as const
              ).map(([name, c, kind]) => (
                <div key={kind} className={`flex flex-col gap-3 rounded-card border-2 bg-paper p-5 ${kind === "best" ? "border-hara" : "border-rule"}`}>
                  <span className="flex items-center justify-between gap-3">
                    <span className="font-display text-title-2">{name}</span>
                    {kind === "best" ? (
                      <span className="inline-flex items-center gap-1 text-label text-hara">
                        <CheckBold aria-hidden="true" className="size-5" />
                        {t["landing.landedCheapest"]}
                      </span>
                    ) : null}
                  </span>
                  <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 text-body">
                    <dt className="text-ink-2">{t["landing.landedSteel"]}</dt>
                    <dd className="whitespace-nowrap text-right font-mono">{`${formatRate(c.steelRate)}/${rateUnit("kg")}`}</dd>
                    <dt className="text-ink-2">{t["landing.landedCement"]}</dt>
                    <dd className="whitespace-nowrap text-right font-mono">{`${formatRate(c.cementRate)}/${rateUnit("bag")}`}</dd>
                    <dt className="text-ink-2">{t["landing.landedDelivery"]}</dt>
                    <dd className={`whitespace-nowrap text-right font-mono ${c.deliveryRupees === 0 ? "text-hara" : ""}`}>{rupees(c.deliveryRupees)}</dd>
                    <dt className="text-ink-2">{t["landing.landedUnloading"]}</dt>
                    <dd className="whitespace-nowrap text-right font-mono">{rupees(c.unloadingRupees)}</dd>
                  </dl>
                  <span className="flex items-baseline justify-between gap-3 border-t border-rule pt-3">
                    <span className="text-label">{t["landing.landedTotal"]}</span>
                    <span className="whitespace-nowrap font-display text-title-1">{formatPaise(c.totalPaise)}</span>
                  </span>
                  {kind === "low" ? <span className="text-label text-lal">{format(t["landing.landedDearer"], { x: formatPaise(landed.extraPaise) })}</span> : null}
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="rules" className="scroll-mt-4 bg-cement">
          <div className="mx-auto flex max-w-[1200px] flex-col gap-5 px-4 py-12 lg:px-8">
            <h2 className="font-display text-title-1">{t["landing.honestTitle"]}</h2>
            <ul className="grid gap-3 lg:grid-cols-3">
              {[t["landing.rule1"], t["landing.rule2"], t["landing.rule3"]].map((r) => (
                <li key={r} className="rounded-card border border-rule bg-card p-4 text-body">
                  {r}
                </li>
              ))}
            </ul>
            <div className="flex flex-col gap-3 rounded-card border border-rule bg-card p-4">
              <h3 className="text-label">{t["landing.neverTitle"]}</h3>
              <ul className="grid gap-2 sm:grid-cols-2">
                {[t["landing.never1"], t["landing.never2"], t["landing.never3"], t["landing.never4"]].map((n) => (
                  <li key={n} className="flex items-center gap-2 text-body">
                    <XBold aria-hidden="true" className="size-5 shrink-0 text-lal" />
                    {n}
                  </li>
                ))}
              </ul>
            </div>
            <Link href="/try" className="inline-flex h-14 w-fit items-center rounded-card border-[1.5px] border-ink bg-card px-5 text-label">
              {t["landing.tryCta"]}
            </Link>
          </div>
        </section>

        <section id="try" aria-labelledby="try-title" className="scroll-mt-4 border-b border-rule">
          <div className="mx-auto flex max-w-[1200px] flex-col gap-5 px-4 py-12 lg:flex-row lg:items-center lg:justify-between lg:gap-10 lg:px-8">
            <div className="flex max-w-[60ch] flex-col gap-3">
              <h2 id="try-title" className="font-display text-title-1">
                {t["landing.tryTitle"]}
              </h2>
              <p className="text-body-lg text-ink-2">{t["landing.tryBody"]}</p>
            </div>
            <Link
              href="/try"
              className="press-paint inline-flex min-h-16 w-full shrink-0 items-center justify-center gap-3 rounded-card border-2 border-ink bg-haldi px-6 font-display text-title-2 shadow-paint sm:w-fit"
            >
              <MicBold aria-hidden="true" className="size-6" />
              {t["landing.tryCta"]}
            </Link>
          </div>
        </section>

        <section id="next" aria-labelledby="next-title" className="scroll-mt-4 border-b border-rule bg-card">
          <div className="mx-auto flex max-w-[1200px] flex-col gap-4 px-4 py-12 lg:px-8">
            <h2 id="next-title" className="font-display text-title-1">
              {t["landing.nextTitle"]}
            </h2>
            <p className="max-w-[60ch] text-body-lg text-ink-2">{t["landing.nextBody"]}</p>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-label text-ink-2">{t["landing.nextNow"]}:</span>
              <span className="rounded-card border-2 border-ink bg-haldi px-3 py-1.5 text-label">{t["landing.catConstruction"]}</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-label text-ink-2">{t["landing.nextLater"]}:</span>
              {later.map((c) => (
                <span key={c} className="rounded-card border border-rule bg-paper px-3 py-1.5 text-label text-ink-2">
                  {c}
                </span>
              ))}
            </div>
          </div>
        </section>

        <section id="dealers" className="scroll-mt-4">
          <div className="mx-auto flex max-w-[1200px] flex-col gap-5 px-4 py-12 lg:flex-row lg:items-center lg:justify-between lg:gap-10 lg:px-8">
            <div className="flex max-w-[60ch] flex-col gap-3">
              <h2 className="font-display text-title-1">{t["landing.dealersTitle"]}</h2>
              <p className="text-body-lg text-ink-2">{t["landing.dealersBody"]}</p>
              <ul className="flex flex-col gap-2">
                {([1, 2, 3, 4, 5] as const).map((n) => (
                  <li key={n} className="flex items-start gap-2 text-body">
                    <CheckBold aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-hara" />
                    {t[`landing.dealerPoint${n}`]}
                  </li>
                ))}
              </ul>
            </div>
            <Link href="/dealer" className="inline-flex min-h-14 w-fit shrink-0 items-center gap-2 rounded-card border-[1.5px] border-ink bg-card px-5 text-label">
              {t["landing.dealersCta"]}
              <NextBold aria-hidden="true" className="size-5" />
            </Link>
          </div>
        </section>

        <section id="faq" aria-labelledby="faq-title" className="scroll-mt-4 border-t border-rule bg-card">
          <div className="mx-auto flex max-w-[900px] flex-col gap-4 px-4 py-12 lg:px-8">
            <h2 id="faq-title" className="font-display text-title-1">
              {t["landing.faqTitle"]}
            </h2>
            <div className="flex flex-col gap-2">
              {faq.map((f) => (
                <details key={f.q} className="group rounded-card border border-rule bg-paper">
                  <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-label [&::-webkit-details-marker]:hidden">
                    {f.q}
                    <NextBold aria-hidden="true" className="size-5 shrink-0 transition-transform group-open:rotate-90 motion-reduce:transition-none" />
                  </summary>
                  <p className="px-4 pb-4 text-body text-ink-2">{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section id="team" aria-labelledby="team-title" className="scroll-mt-4 border-t border-rule">
          <div className="mx-auto flex max-w-[1200px] flex-col gap-4 px-4 py-12 lg:px-8">
            <h2 id="team-title" className="font-display text-title-1">
              {t["landing.teamTitle"]}
            </h2>
            <p className="max-w-[60ch] text-body-lg text-ink-2">{t["landing.teamBody"]}</p>
            <ul className="flex flex-wrap gap-3">
              {TEAM_MEMBERS.map((m) => (
                <li key={m.name} className="rounded-card border border-rule bg-card px-4 py-3">
                  <span className="block text-label">{m.name}</span>
                  {m.note ? <span className="block text-meta text-ink-2">{m.note}</span> : null}
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap gap-3">
              {phone !== null ? (
                <a href={phone.href} className="inline-flex min-h-14 items-center gap-2 rounded-card border-[1.5px] border-ink bg-card px-4 font-mono text-label">
                  <PhoneBold aria-hidden="true" className="size-5" />
                  {phone.display}
                </a>
              ) : null}
              {emails.map((e) => (
                <a key={e} href={`mailto:${e}`} className="inline-flex min-h-14 items-center break-all rounded-card border-[1.5px] border-ink bg-card px-4 text-label">
                  {e}
                </a>
              ))}
            </div>
          </div>
        </section>

        <section id="waitlist" aria-labelledby="waitlist-title" className="scroll-mt-4 bg-ink text-paper">
          <div className="mx-auto grid max-w-[1200px] gap-8 px-4 py-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,560px)] lg:items-start lg:gap-12 lg:px-8 lg:py-16">
            <div className="flex flex-col gap-4">
              <h2 id="waitlist-title" className="font-display text-title-1">
                {t["waitlist.title"]}
              </h2>
              <p className="max-w-[48ch] text-body-lg">{t["waitlist.body"]}</p>
              {hasWhatsApp ? (
                <div className="flex flex-col gap-3">
                  {/* The display classes sit on wrappers: the link's own inline-flex would override "hidden". */}
                  <div className="lg:hidden">
                    <WhatsAppLink text={t["landing.whatsappText"]} label={t["waitlist.whatsapp"]} variant="primary" />
                  </div>
                  <div className="hidden lg:block">
                    <WhatsAppLink text={t["landing.whatsappText"]} label={t["waitlist.whatsapp"]} variant="onInk" />
                  </div>
                  <span className="text-label">{t["waitlist.orForm"]}</span>
                </div>
              ) : null}
            </div>
            <div className="rounded-card bg-paper p-4 text-ink sm:p-6">
              <WaitlistForm refCode={refCode} />
            </div>
          </div>
        </section>
      </main>

      <SiteFooter t={t} />

      {/* Phones: the demo and a call to the team stay one tap away while scrolling (R30). */}
      <nav aria-label={t["landing.callUs"]} className="fixed inset-x-0 bottom-0 z-20 flex gap-2 border-t border-rule bg-paper px-4 pb-[max(12px,env(safe-area-inset-bottom))] pt-3 lg:hidden">
        <Link href="/try" className="press-paint inline-flex h-14 flex-1 items-center justify-center gap-2 rounded-card border-2 border-ink bg-haldi px-3 text-label shadow-paint">
          <MicBold aria-hidden="true" className="size-5" />
          {t["landing.stickyDemo"]}
        </Link>
        {phone !== null ? (
          <a href={phone.href} className="inline-flex h-14 flex-1 items-center justify-center gap-2 rounded-card border-[1.5px] border-ink bg-card px-3 text-label">
            <PhoneBold aria-hidden="true" className="size-5" />
            {t["landing.stickyCall"]}
          </a>
        ) : null}
      </nav>
    </div>
  );
}
