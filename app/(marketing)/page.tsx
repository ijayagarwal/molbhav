import type { Metadata } from "next";
import Link from "next/link";
import { CheckBold, MicBold, NextBold, PhoneBold, XBold } from "@/components/mb/icons";
import { DealPicker } from "@/features/marketing/DealPicker";
import { CallDemoPlayer } from "@/features/marketing/CallDemoPlayer";
import { CALL_DEMO, callDemoSrc } from "@/features/marketing/callDemo";
import { landedExample } from "@/features/marketing/landedExample";
import { HeroBoardLazy } from "@/features/marketing/HeroBoardLazy";
import { heroBoardData } from "@/features/marketing/heroData";
import { LiveDot, SectionHead, Waveform } from "@/features/marketing/LandingBits";
import { SiteFooter, SiteHeader } from "@/features/marketing/SiteChrome";
import { WaitlistForm } from "@/features/marketing/WaitlistForm";
import { WhatsAppLink } from "@/features/marketing/WhatsAppLink";
import { TEAM_MEMBERS, contactEmails, contactPhone, whatsappDigits, whatsappDisplay, whatsappLink } from "@/features/marketing/contact";
import { format } from "@/lib/i18n/format";
import { formatPaise, formatRate } from "@/lib/numbers";
import { getServerDict } from "@/lib/i18n/server";
import { cleanRef } from "@/lib/waitlist";

// The landing page (DESIGN §21.1, R30, R31, R33; design/reference/Landing.html, LandingPhone.html), server-only (F2).
// Light from the first screen (R33): a paper hero whose second line sits in a haldi box (ink border, painted shadow),
// the live board on a white card, a strip of measured stats; then numbered sections: what's live today (and where
// dealers come from) → how it works → hear a call (a DEMO recreated with AI voices; the consented real-recording
// proof band of G1 still waits) → landed price priced by lib/pricing.ts → trust: rules and what Molbhav never does
// → one engine, many markets as a "pick a deal" switcher → for dealers → FAQ → a haldi band to try the demo, talk
// to the team and join the waitlist; plus a demo/call bar on phones. Pilot wording (G2): our team calls dealers
// today and AI calls are in testing on the team's phones; nothing claims live AI calls to real dealers. Only
// existing colour tokens; motion is CSS and stops with prefers-reduced-motion. The hero board and the call player
// are the only client islands; no Convex, no network.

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

const WRAP = "mx-auto w-full max-w-[1200px] px-4 lg:px-8";

/**
 * The live-call demo offer (the founders, 4 Dec 2026): the sentence with the founder's WhatsApp number in it as a
 * click-to-chat link. Renders nothing without a number.
 */
function DemoNote({ template, message, className }: { template: string; message: string; className: string }) {
  const href = whatsappLink(message);
  const number = whatsappDisplay();
  if (href === null || number === null) return null;
  const [before, after = ""] = template.split("{number}");
  return (
    <p className={className}>
      {before}
      <a href={href} target="_blank" rel="noopener noreferrer" className="whitespace-nowrap font-mono font-semibold underline underline-offset-4">
        {number}
      </a>
      {after}
    </p>
  );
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
  const faq = ([1, 2, 3, 4, 5, 6, 7, 8] as const).map((n) => ({ q: t[`landing.faq${n}q`], a: t[`landing.faq${n}a`] }));
  const dealNames = [t["landing.catConstruction"], t["landing.catPg"], t["landing.catShops"], t["landing.catTransport"], t["landing.catServices"]];
  const deals = ([1, 2, 3, 4, 5] as const).map((n, i) => ({
    id: `deal${n}`,
    name: dealNames[i]!,
    live: n === 1,
    say: t[`landing.deal${n}Say`],
    parts: t[`landing.deal${n}Parts`].split(" · "),
    get: t[`landing.deal${n}Get`],
  }));
  const parts = [1, 2, 3, 4, 5, 6, 7, 8] as const;
  const stats = ([1, 2, 3, 4] as const).map((n) => ({ value: t[`landing.stat${n}Value`], label: t[`landing.stat${n}Label`] }));
  const steps = [
    { icon: MicBold, title: t["landing.step1Title"], body: t["landing.step1"] },
    { icon: PhoneBold, title: t["landing.step2Title"], body: t["landing.step2"] },
    { icon: CheckBold, title: t["landing.step3Title"], body: t["landing.step3"] },
  ];

  return (
    <div className="min-h-dvh bg-paper pb-24 lg:pb-0">
      <SiteHeader lang={lang} t={t} sections />

      <main>
        {/* ── Hero: light from the first screen (R33) ─────────────────────────────────── */}
        <section className="relative">
          <div className={`${WRAP} grid grid-cols-[minmax(0,1fr)] gap-12 pb-14 pt-10 lg:grid-cols-[minmax(0,1fr)_480px] lg:items-center lg:pb-16 lg:pt-16`}>
            <div className="flex flex-col gap-6">
              <span className="inline-flex w-fit items-center gap-2 rounded-full border border-rule bg-card px-3 py-1.5 text-label text-ink-2">
                <LiveDot />
                {t["landing.eyebrowLive"]}
              </span>
              <h1 className="font-display text-[clamp(2.25rem,6.4vw,4.5rem)] leading-[1.12] tracking-tight text-ink">
                {t["landing.heroLine1"]}
                <br />
                <span className="mb-mark">{t["landing.heroLine2"]}</span>
              </h1>
              <p className="max-w-[56ch] text-body-lg text-ink-2">{t["landing.sub"]}</p>
              <p className="flex max-w-[60ch] items-start gap-3 rounded-card border border-rule bg-card px-4 py-3 text-body text-ink">
                <MicBold aria-hidden="true" className="mt-1 size-5 shrink-0 text-ink" />
                <span>
                  <span className="text-label text-ink-2">{t["landing.sayLike"]}: </span>
                  {t["home.exampleText"]}
                </span>
              </p>
              <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                {/* The demo anyone can run, not the app's sign-up and approval wall. */}
                <Link
                  href="/try"
                  className="press-paint inline-flex h-16 items-center justify-center gap-3 rounded-card border-2 border-ink bg-haldi px-6 font-display text-title-2 text-ink shadow-paint"
                >
                  <MicBold className="size-6" />
                  {t["landing.cta"]}
                </Link>
                <a href="#hear" className="inline-flex h-16 items-center justify-center gap-3 rounded-card border-[1.5px] border-ink bg-card px-5 text-label text-ink">
                  <Waveform live={false} className="text-ink" />
                  {t["landing.navHear"]}
                </a>
                <WhatsAppLink text={t["landing.demoWhatsappText"]} label={t["landing.demoWhatsapp"]} variant="secondary" />
              </div>
              <DemoNote template={t["landing.liveDemoNote"]} message={t["landing.demoWhatsappText"]} className="max-w-[60ch] text-body text-ink" />
              <ul className="flex flex-wrap gap-x-5 gap-y-2">
                {[t["landing.trust1"], t["landing.trust2"], t["landing.trust3"]].map((x) => (
                  <li key={x} className="flex items-center gap-2 text-label text-ink-2">
                    <CheckBold aria-hidden="true" className="size-4 shrink-0 text-hara" />
                    {x}
                  </li>
                ))}
              </ul>
              <span className="text-meta text-ink-3">{t["landing.demoNote"]}</span>
            </div>

            {/* The live board on a white card with an ink border and the painted shadow; a floating "AI call" chip. */}
            <div className="relative">
              <div className="rounded-sheet border-2 border-ink bg-card p-4 text-ink shadow-paint-lg sm:p-6">
                <HeroBoardLazy data={board} />
              </div>
              <span aria-hidden="true" className="absolute -top-4 left-4 inline-flex items-center gap-2 rounded-full bg-ink px-3 py-1.5 text-label text-paper sm:left-8">
                <LiveDot />
                {t["landing.callPill"]}
                <Waveform className="text-haldi" />
              </span>
              {/* The checklist a call fills, floating by the stage (decoration; the board itself shows the real flow). */}
              {(
                [
                  [t["landing.part2"], "mb-float inline-flex right-2 top-[30%] sm:-right-6"],
                  [t["landing.part3"], "mb-float-late hidden -left-3 top-[55%] sm:inline-flex sm:-left-8"],
                  [t["landing.part4"], "mb-float inline-flex -bottom-4 right-6 sm:right-12"],
                ] as const
              ).map(([label, pos]) => (
                <span key={label} aria-hidden="true" className={`absolute items-center gap-1.5 rounded-full bg-ink px-3 py-1.5 text-label text-paper ${pos}`}>
                  <CheckBold className="size-4 text-haldi" />
                  {label}
                </span>
              ))}
            </div>
          </div>

          {/* Measured, not promised (R31): our own test calls. */}
          <div className="border-y border-rule bg-card">
            <div className={`${WRAP} py-8`}>
              <dl className="grid grid-cols-2 gap-x-6 gap-y-6 lg:grid-cols-4 lg:divide-x lg:divide-rule">
                {stats.map((s) => (
                  <div key={s.label} className="mb-reveal flex flex-col gap-1 lg:pl-6 lg:first:pl-0">
                    <dt className="order-2 text-meta text-ink-2">{s.label}</dt>
                    <dd className="order-1 whitespace-nowrap font-display text-[clamp(1.9rem,3.4vw,2.6rem)] leading-none text-ink">{s.value}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-5 text-meta text-ink-3">{t["landing.statsNote"]}</p>
            </div>
          </div>
        </section>

        {/* ── The 8 parts of a quote, as an endless haldi ticker ─────────────────────── */}
        <section aria-label={t["landing.partsLabel"]} className="overflow-hidden border-y-2 border-ink bg-haldi py-4">
          <p className="sr-only">{`${t["landing.partsLabel"]} ${parts.map((n) => t[`landing.part${n}`]).join(", ")}`}</p>
          <div aria-hidden="true" className="mb-marquee">
            {[0, 1].map((copy) => (
              <span key={copy} className="flex shrink-0 items-center">
                {parts.map((n) => (
                  <span key={n} className="flex items-center gap-5 pr-5 font-display text-title-2 text-ink">
                    {t[`landing.part${n}`]}
                    <span className="size-2.5 rounded-full bg-ink" />
                  </span>
                ))}
              </span>
            ))}
          </div>
        </section>

        {/* ── What's live today ──────────────────────────────────────────────────────── */}
        <section id="live" aria-labelledby="live-title" className="scroll-mt-24 bg-cement">
          <div className={`${WRAP} mb-reveal flex flex-col gap-5 py-12`}>
            <SectionHead id="live-title" index={1} eyebrow={t["landing.eyebrowToday"]} title={t["landing.liveTitle"]} />
            <ul className="grid gap-3 lg:grid-cols-3">
              {(
                [
                  ["landing.live1Title", "landing.live1", "live"],
                  ["landing.live2Title", "landing.live2", "live"],
                  ["landing.live3Title", "landing.live3", "testing"],
                ] as const
              ).map(([title, body, state]) => (
                <li key={title} className="mb-reveal mb-lift flex gap-3 rounded-card bg-card p-5 ring-1 ring-rule">
                  <span aria-hidden="true" className={`mt-1.5 size-3 shrink-0 rounded-full ${state === "live" ? "bg-hara" : "bg-haldi"}`} />
                  <span className="flex flex-col gap-1">
                    <span className="text-label">{t[title]}</span>
                    <span className="text-body text-ink-2">{t[body]}</span>
                  </span>
                </li>
              ))}
            </ul>
            {/* Where the dealers come from: registered today, found on the web soon (R33). */}
            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
              <span className="inline-flex min-h-12 items-center gap-2 rounded-full border border-rule bg-card px-4 text-label">
                <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full bg-hara" />
                {t["landing.sourceNow"]}
              </span>
              <NextBold aria-hidden="true" className="hidden size-5 shrink-0 text-ink-2 sm:block" />
              <span className="inline-flex min-h-12 items-center gap-2 rounded-full border-[1.5px] border-ink bg-haldi px-4 text-label text-ink">
                {t["landing.sourceSoon"]}
              </span>
            </div>
          </div>
        </section>

        {/* ── How it works ───────────────────────────────────────────────────────────── */}
        <section id="how" aria-labelledby="how-title" className="scroll-mt-24">
          <div className={`${WRAP} mb-reveal flex flex-col gap-8 py-16`}>
            <SectionHead id="how-title" index={2} eyebrow={t["landing.eyebrowHow"]} title={t["landing.howTitle"]} />
            <ol className="grid gap-4 lg:grid-cols-3">
              {steps.map((s, i) => (
                <li key={s.title} className="mb-reveal mb-lift relative flex flex-col gap-4 rounded-sheet bg-card p-6 ring-1 ring-rule">
                  <span className="flex items-center justify-between">
                    <span aria-hidden="true" className="flex size-12 items-center justify-center rounded-card bg-ink text-haldi">
                      <s.icon className="size-6" />
                    </span>
                    <span aria-hidden="true" className="font-mono text-title-2 text-ink-3">
                      {`0${i + 1}`}
                    </span>
                  </span>
                  <span className="font-display text-title-2">{s.title}</span>
                  <span className="text-body text-ink-2">{s.body}</span>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* ── Hear a call (a white band with the call window, R33) ───────────────────── */}
        <section id="hear" aria-labelledby="hear-title" className="scroll-mt-24 border-y border-rule bg-card">
          <div className={`${WRAP} mb-reveal grid grid-cols-[minmax(0,1fr)] gap-10 py-16 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-14 lg:py-20`}>
            <div className="flex flex-col gap-5">
              <SectionHead id="hear-title" index={3} eyebrow={t["landing.eyebrowHear"]} title={t["landing.hearTitle"]} body={t["landing.hearBody"]} />
              <Waveform bars={8} className="h-10 text-ink" />
              <p className="w-fit rounded-full border border-rule bg-paper px-3 py-1 text-meta text-ink-2">{t["landing.hearLabel"]}</p>
            </div>
            <CallDemoPlayer
              lines={CALL_DEMO.map((l, i) => ({ who: l.who, hi: l.hi, gloss: lang === "en" ? l.en : undefined, src: callDemoSrc(i) }))}
              labels={{ play: t["landing.hearPlay"], pause: t["landing.hearPause"], ai: t["landing.hearAi"], dealer: t["landing.hearDealer"], fromHere: t["landing.hearLine"] }}
            />
          </div>
        </section>

        {/* ── Landed price ───────────────────────────────────────────────────────────── */}
        <section id="landed" aria-labelledby="landed-title" className="scroll-mt-24">
          <div className={`${WRAP} mb-reveal flex flex-col gap-8 py-16`}>
            <SectionHead id="landed-title" index={4} eyebrow={t["landing.eyebrowLanded"]} title={t["landing.landedTitle"]} body={t["landing.landedBody"]} />
            <div className="grid gap-4 sm:grid-cols-2">
              {(
                [
                  [t["landing.landedA"], landed.low, "low"],
                  [t["landing.landedB"], landed.best, "best"],
                ] as const
              ).map(([name, c, kind]) => (
                <div key={kind} className={`mb-reveal mb-lift flex flex-col gap-3 rounded-sheet bg-card p-6 ${kind === "best" ? "ring-2 ring-hara" : "ring-1 ring-rule"}`}>
                  <span className="flex items-center justify-between gap-3">
                    <span className="font-display text-title-2">{name}</span>
                    {kind === "best" ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-hara px-3 py-1 text-label text-paper">
                        <CheckBold aria-hidden="true" className="size-4" />
                        {t["landing.landedCheapest"]}
                      </span>
                    ) : null}
                  </span>
                  <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1.5 text-body">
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
            <p className="text-meta text-ink-2">{t["landing.landedLabel"]}</p>
          </div>
        </section>

        {/* ── Trust: honest rules and what Molbhav never does ────────────────────────── */}
        <section id="rules" aria-labelledby="rules-title" className="scroll-mt-24 bg-cement">
          <div className={`${WRAP} mb-reveal grid grid-cols-[minmax(0,1fr)] gap-8 py-16 lg:grid-cols-2 lg:gap-12`}>
            <div className="flex flex-col gap-6">
              <SectionHead id="rules-title" index={5} eyebrow={t["landing.eyebrowTrust"]} title={t["landing.honestTitle"]} />
              <ul className="flex flex-col gap-3">
                {[t["landing.rule1"], t["landing.rule2"], t["landing.rule3"]].map((r) => (
                  <li key={r} className="flex items-start gap-3 text-body-lg">
                    <CheckBold aria-hidden="true" className="mt-1 size-5 shrink-0 text-hara" />
                    {r}
                  </li>
                ))}
              </ul>
            </div>
            <div className="mb-reveal mb-lift flex flex-col gap-4 rounded-sheet bg-card p-6 ring-1 ring-rule">
              <h3 className="font-display text-title-2">{t["landing.neverTitle"]}</h3>
              <ul className="flex flex-col gap-3">
                {[t["landing.never1"], t["landing.never2"], t["landing.never3"], t["landing.never4"]].map((n) => (
                  <li key={n} className="flex items-center gap-3 text-body">
                    <span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center rounded-full bg-lal text-on-lal">
                      <XBold className="size-4" />
                    </span>
                    {n}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* ── One engine, many markets: pick a deal (R33) ────────────────────────────── */}
        <section id="next" aria-labelledby="next-title" className="scroll-mt-24">
          <div className={`${WRAP} mb-reveal flex flex-col gap-8 py-16`}>
            <SectionHead id="next-title" index={6} eyebrow={t["landing.eyebrowNext"]} title={t["landing.nextTitle"]} body={t["landing.nextBody"]} />
            <DealPicker
              deals={deals}
              labels={{ tabs: t["landing.dealTabs"], now: t["landing.dealNow"], next: t["landing.dealNext"], youSay: t["landing.dealYouSay"], weAsk: t["landing.dealWeAsk"], youGet: t["landing.dealYouGet"] }}
            />
          </div>
        </section>

        {/* ── For dealers ────────────────────────────────────────────────────────────── */}
        <section id="dealers" aria-labelledby="dealers-title" className="scroll-mt-24">
          <div className={`${WRAP} mb-reveal pb-16`}>
            <div className="grid grid-cols-[minmax(0,1fr)] gap-8 rounded-sheet bg-card p-6 ring-1 ring-rule sm:p-10 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
              <div className="flex flex-col gap-5">
                <SectionHead id="dealers-title" index={7} eyebrow={t["landing.eyebrowDealers"]} title={t["landing.dealersTitle"]} body={t["landing.dealersBody"]} />
                <ul className="grid gap-2 sm:grid-cols-2">
                  {([1, 2, 3, 4, 5] as const).map((n) => (
                    <li key={n} className="flex items-start gap-2 text-body">
                      <CheckBold aria-hidden="true" className="mt-1 size-5 shrink-0 text-hara" />
                      {t[`landing.dealerPoint${n}`]}
                    </li>
                  ))}
                </ul>
              </div>
              <a href="/dealer" className="press-paint inline-flex min-h-16 w-full items-center justify-center gap-2 rounded-card border-2 border-ink bg-haldi px-6 font-display text-title-2 shadow-paint sm:w-fit">
                {t["landing.dealersCta"]}
                <NextBold aria-hidden="true" className="size-5" />
              </a>
            </div>
          </div>
        </section>

        {/* ── FAQ ────────────────────────────────────────────────────────────────────── */}
        <section id="faq" aria-labelledby="faq-title" className="scroll-mt-24 border-t border-rule bg-card">
          <div className="mb-reveal mx-auto flex w-full max-w-[900px] flex-col gap-6 px-4 py-16 lg:px-8">
            <SectionHead id="faq-title" index={8} eyebrow={t["landing.eyebrowFaq"]} title={t["landing.faqTitle"]} />
            <div className="flex flex-col divide-y divide-rule rounded-sheet bg-paper ring-1 ring-rule">
              {faq.map((f) => (
                <details key={f.q} className="group">
                  <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 text-label [&::-webkit-details-marker]:hidden">
                    {f.q}
                    <NextBold aria-hidden="true" className="size-5 shrink-0 transition-transform group-open:rotate-90 motion-reduce:transition-none" />
                  </summary>
                  <p className="px-5 pb-5 text-body text-ink-2">{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* ── Haldi band: try it, talk to us, join (R33) ─────────────────────────────── */}
        <section id="waitlist" aria-labelledby="final-title" className="scroll-mt-24 border-y-2 border-ink bg-haldi text-ink">
          <div className={`${WRAP} grid grid-cols-[minmax(0,1fr)] gap-10 py-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,560px)] lg:items-start lg:gap-14 lg:py-20`}>
            <div className="flex flex-col gap-6">
              <h2 id="final-title" className="font-display text-[clamp(2rem,4.6vw,3.25rem)] leading-[1.1] tracking-tight">
                {t["landing.finalTitle"]}
              </h2>
              <p className="max-w-[48ch] text-body-lg">{t["landing.finalBody"]}</p>
              <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                <Link href="/try" className="press-paint inline-flex h-16 items-center justify-center gap-3 rounded-card border-2 border-ink bg-card px-6 font-display text-title-2 text-ink shadow-paint">
                  <MicBold aria-hidden="true" className="size-6" />
                  {t["landing.tryCta"]}
                </Link>
                {phone !== null ? (
                  <a href={phone.href} className="inline-flex h-16 items-center justify-center gap-2 rounded-card border-[1.5px] border-ink px-5 text-label text-ink">
                    <PhoneBold aria-hidden="true" className="size-5" />
                    {t["landing.callUs"]}
                  </a>
                ) : null}
              </div>

              <div id="team" className="flex flex-col gap-3 border-t border-ink/25 pt-6">
                <h3 className="font-display text-title-2">{t["landing.teamTitle"]}</h3>
                <p className="max-w-[52ch] text-body">{t["landing.teamBody"]}</p>
                <ul className="flex flex-wrap gap-2">
                  {TEAM_MEMBERS.map((m) => (
                    <li key={m.name} className="rounded-card border-[1.5px] border-ink bg-card px-4 py-2">
                      <span className="block text-label">{m.name}</span>
                      {m.note ? <span className="block text-meta text-ink-2">{m.note}</span> : null}
                    </li>
                  ))}
                </ul>
                <div className="flex flex-wrap gap-x-5 gap-y-1">
                  {phone !== null ? (
                    <a href={phone.href} className="inline-flex min-h-14 items-center gap-2 font-mono text-label text-ink underline underline-offset-4">
                      {phone.display}
                    </a>
                  ) : null}
                  {emails.map((e) => (
                    <a key={e} href={`mailto:${e}`} className="inline-flex min-h-14 items-center break-all text-label text-ink underline underline-offset-4">
                      {e}
                    </a>
                  ))}
                </div>
              </div>

              {hasWhatsApp ? (
                <div className="flex flex-col gap-3">
                  <DemoNote template={t["landing.liveDemoNote"]} message={t["landing.demoWhatsappText"]} className="max-w-[52ch] text-body" />
                  <WhatsAppLink text={t["landing.demoWhatsappText"]} label={t["landing.demoWhatsapp"]} variant="secondary" className="w-fit" />
                  <span className="text-label">{t["waitlist.orForm"]}</span>
                </div>
              ) : null}
            </div>
            <div className="flex flex-col gap-4 rounded-sheet border-2 border-ink bg-card p-4 text-ink shadow-paint-lg sm:p-6">
              <h3 className="font-display text-title-2">{t["waitlist.title"]}</h3>
              <p className="text-body text-ink-2">{t["waitlist.body"]}</p>
              <WaitlistForm refCode={refCode} />
            </div>
          </div>
        </section>
      </main>

      <SiteFooter t={t} linkedin />

      {/* Phones: the demo, a call and WhatsApp to the team stay one tap away while scrolling (R30, 4 Dec 2026). */}
      <nav aria-label={t["landing.callUs"]} className="fixed inset-x-0 bottom-0 z-20 flex gap-2 border-t border-rule bg-paper px-4 pb-[max(12px,env(safe-area-inset-bottom))] pt-3 lg:hidden">
        <Link href="/try" className="press-paint inline-flex h-14 flex-1 items-center justify-center gap-2 rounded-card border-2 border-ink bg-haldi px-3 text-label shadow-paint">
          <MicBold aria-hidden="true" className="size-5" />
          {t["landing.stickyDemo"]}
        </Link>
        {/* Call and WhatsApp (a live-call demo, 4 Dec 2026) as 56 px icons, so "डेमो चलाइए" keeps its one line at 360 px. */}
        {phone !== null ? (
          <a href={phone.href} aria-label={t["landing.stickyCall"]} className="inline-flex size-14 shrink-0 items-center justify-center rounded-card border-[1.5px] border-ink bg-card text-ink">
            <PhoneBold aria-hidden="true" className="size-5" />
          </a>
        ) : null}
        <WhatsAppLink text={t["landing.demoWhatsappText"]} label={t["landing.demoWhatsapp"]} variant="icon" className="shrink-0" />
      </nav>
    </div>
  );
}
