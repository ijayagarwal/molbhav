// The marketing pages' header and footer (landing, /dealer, /privacy; design/reference/Landing.html):
// wordmark, section links on the desk width (landing only), the language switch, "App खोलिए" and, when the
// team number is set, WhatsApp beside it. Dealers get a direct way in from the header (founders, 21 Nov 2026):
// a "Dealer sign-up" button on the desk width and a full-width strip under the bar on phones, both to /dealer
// (left out on /dealer itself). The footer lists the team's contact: phone, email, and WhatsApp when set.
// Server components, apart from the cookie language switch.
import Link from "next/link";
import { LinkedinBold, NextBold } from "@/components/mb/icons";
import { Wordmark } from "@/components/mb/Wordmark";
import { CookieLangSwitch } from "@/features/i18n/CookieLangSwitch";
import type { Dict } from "@/lib/i18n/getDict";
import type { Lang } from "@/lib/i18n/lang";
import { contactEmails, contactPhone, FOUNDER_LINKEDIN, whatsappLink } from "./contact";
import { WhatsAppLink } from "./WhatsAppLink";

/** The landing page that never sends a returning contractor on to /app (lib/routing.ts withHomeRedirect). */
const LANDING_HOME = "/?home";

export function SiteHeader({ lang, t, sections = false, dealerCta = true }: { lang: Lang; t: Dict; sections?: boolean; dealerCta?: boolean }) {
  return (
    <>
    {/* The bar stays at the top while scrolling, on plain paper (R32); the phones' dealer strip scrolls away. */}
    <header className="sticky top-0 z-30 border-b border-rule bg-paper">
      <span aria-hidden="true" className="mb-progress pointer-events-none absolute inset-x-0 -bottom-px h-[3px] bg-haldi" />
    <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-3 px-4 lg:h-20 lg:px-8">
      <Link href={LANDING_HOME} aria-label={t["privacy.home"]} className="flex min-h-14 min-w-0 items-center">
        <Wordmark label={t["brand.name"]} height={28} />
      </Link>
      {sections ? (
        <nav aria-label={t["brand.name"]} className="hidden items-center gap-6 lg:flex">
          <a href="#how" className="text-label text-ink underline-offset-4 hover:underline">
            {t["landing.howTitle"]}
          </a>
          <a href="#hear" className="text-label text-ink underline-offset-4 hover:underline">
            {t["landing.navHear"]}
          </a>
          <a href="#rules" className="text-label text-ink underline-offset-4 hover:underline">
            {t["landing.honestTitle"]}
          </a>
          <a href="#dealers" className="text-label text-ink underline-offset-4 hover:underline">
            {t["landing.navDealers"]}
          </a>
          <a href="#faq" className="text-label text-ink underline-offset-4 hover:underline">
            {t["landing.navFaq"]}
          </a>
        </nav>
      ) : null}
      <span className="flex items-center gap-2">
        <CookieLangSwitch current={lang} label={t["home.langSwitch"]} />
        {/* Display classes on a wrapper: the link's own inline-flex would override "hidden". */}
        <span className="hidden sm:contents">
          <WhatsAppLink text={t["landing.whatsappText"]} label={t["landing.whatsapp"]} variant="icon" />
        </span>
        {dealerCta ? (
          // A plain link: /dealer loads as a full page (its location button needs the page's own permissions).
          <a href="/dealer" className="hidden h-14 items-center rounded-card border-[1.5px] border-ink bg-card px-4 text-label text-ink lg:inline-flex">
            {t["landing.dealerCta"]}
          </a>
        ) : null}
        <Link href="/app" className="inline-flex h-14 items-center rounded-card bg-ink px-4 text-label text-paper">
          {t["landing.openApp"]}
        </Link>
      </span>
    </div>
    </header>
    {dealerCta ? (
      <a href="/dealer" className="flex min-h-14 items-center justify-between gap-3 border-y border-rule bg-card px-4 text-label text-ink lg:hidden">
        <span>{t["landing.dealerStrip"]}</span>
        <NextBold aria-hidden="true" className="size-5 shrink-0" />
      </a>
    ) : null}
    </>
  );
}

const FOOTER_LINK = "inline-flex min-h-14 items-center px-2 text-label text-ink underline underline-offset-4";

/** `linkedin`: the founder's LinkedIn profile in the contact line (the landing page only). */
export function SiteFooter({ t, linkedin = false }: { t: Dict; linkedin?: boolean }) {
  const emails = contactEmails();
  const phone = contactPhone();
  const whatsapp = whatsappLink(t["landing.whatsappText"]);
  return (
    <footer className="border-t border-rule">
      <div className="mx-auto flex max-w-[1200px] flex-col gap-2 px-4 py-8 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <span className="flex items-center gap-3">
            <Wordmark label={t["brand.name"]} height={22} />
            <span className="text-meta text-ink-2">{t["landing.footerMade"]}</span>
          </span>
          <nav className="flex flex-wrap gap-2">
            <Link href="/dealer" className={FOOTER_LINK}>
              {t["landing.navDealers"]}
            </Link>
            <Link href="/privacy" className={FOOTER_LINK}>
              {t["landing.footerPrivacy"]}
            </Link>
          </nav>
        </div>
        {emails.length > 0 || phone !== null || whatsapp !== null || linkedin ? (
          <p className="flex flex-wrap items-center gap-x-2">
            <span className="text-label text-ink-2">{t["footer.contact"]}</span>
            {phone !== null ? (
              <a href={phone.href} className={`${FOOTER_LINK} whitespace-nowrap font-mono`}>
                {phone.display}
              </a>
            ) : null}
            {emails.map((email) => (
              <a key={email} href={`mailto:${email}`} className={`${FOOTER_LINK} break-all`}>
                {email}
              </a>
            ))}
            {whatsapp !== null ? (
              <a href={whatsapp} target="_blank" rel="noopener noreferrer" className={FOOTER_LINK}>
                {t["landing.whatsapp"]}
              </a>
            ) : null}
            {linkedin ? (
              <a href={FOUNDER_LINKEDIN} target="_blank" rel="noopener noreferrer" className={`${FOOTER_LINK} gap-1.5`}>
                <LinkedinBold aria-hidden="true" className="size-5 shrink-0" />
                {t["footer.linkedin"]}
              </a>
            ) : null}
          </p>
        ) : null}
      </div>
    </footer>
  );
}
