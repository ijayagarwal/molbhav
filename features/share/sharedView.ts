// The words of a shared parchi (G4, DESIGN §21.3), worked out once for /p/<id>, its page metadata (the WhatsApp
// preview's title and description) and its image, so all three always say the same thing. Pure: share.get's
// answer plus the viewer's dictionary in, strings out. A sim order is a demo, and its saving says so in the
// headline itself, not only in the small stamp, so a forwarded preview never reads like a real saving.
import type { SharedParchi } from "@/convex/share";
import { format } from "@/lib/i18n/format";
import type { Dict } from "@/lib/i18n/getDict";
import type { Lang } from "@/lib/i18n/lang";
import { formatPaise } from "@/lib/numbers";
import { sharedItemLine } from "@/lib/shareText";

/** "ramesh" → "Ramesh": a first name typed in lower-case Latin letters gets its capital; Devanagari and anything else stay as typed. */
export function creditName(name: string | null): string {
  const n = (name ?? "").trim();
  return /^[a-z]/.test(n) ? `${n.charAt(0).toUpperCase()}${n.slice(1)}` : n;
}

export interface SharedParchiText {
  /** The page's heading and the image's headline. */
  headline: string;
  /** True when the headline is a saving (shown in hara). */
  isSaving: boolean;
  /** The line under the headline: what the saving is measured against, or that this was a demo. */
  sub: string | null;
  /** <title> and og:title. */
  title: string;
  /** The page description and og:description. */
  description: string;
  dealer: string | null;
  /** The landed total, formatted (₹1,98,830), when the mode shows it. */
  total: string | null;
  items: string[];
}

export function sharedParchiText(view: SharedParchi, lang: Lang, t: Dict): SharedParchiText {
  const brand = t["brand.name"];
  const dealer = view.dealer ? (lang === "hi" ? (view.dealer.nameHi ?? view.dealer.name) : view.dealer.name) : null;
  const total = view.total !== null ? formatPaise(view.total) : null;
  const items = view.items.map((i) => sharedItemLine(i, lang));
  const demoSub = view.demo ? t["shared.demoSub"] : null;

  let headline: string;
  let sub: string | null;
  if (view.saved !== null) {
    const x = formatPaise(view.saved).replace("₹", "");
    // A real saving credits the contractor (DESIGN §21.3: "रमेश जी ने ₹X बचाए"). A demo saving never names a person:
    // a public, forwardable link must not tie a real name to a simulated saving (hard rule 8, G2), so it says only
    // "डेमो: ₹X की बचत" (kept on purpose, 2 Dec 2026).
    headline = view.demo ? format(t["shared.savedDemo"], { x }) : format(t["shared.saved"], { name: creditName(view.contractor), x });
    sub = demoSub ?? (view.basis === "first_rate" ? t["shared.savedVsFirst"] : t["shared.savedVsMedian"]);
  } else {
    headline = view.mode === "munshi" ? t["shared.munshiTitle"] : t["shared.found"];
    sub = demoSub;
  }
  // A demo saving already starts "डेमो:"; any other demo parchi gets the DEMO mark in its title.
  const title = view.demo && view.saved === null ? `${t["badge.demo"]} · ${headline} · ${brand}` : `${headline} · ${brand}`;
  const description = [sub ?? t["brand.tagline"], dealer !== null && total !== null ? `${dealer}: ${total}` : null, ...items]
    .filter((part): part is string => part !== null && part !== "")
    .join(" · ");
  return { headline, isSaving: view.saved !== null, sub, title, description, dealer, total, items };
}
