/** Fills {name} placeholders: format("₹{x} कम", { x: "5,470" }) → "₹5,470 कम". Unknown placeholders stay visible. */
export function format(template: string, vars?: Record<string, string | number>): string {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (whole, name: string) => (name in vars ? String(vars[name]) : whole));
}

/** A short day and month in IST ("12 नव॰" / "12 Nov"), with Western digits (hard rule 9). */
export function formatDate(ms: number, lang: "hi" | "en"): string {
  return new Intl.DateTimeFormat(lang === "hi" ? "hi-IN-u-nu-latn" : "en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" }).format(ms);
}

export type WhenStyle = "date" | "dateTime" | "shortDateTime";

const WHEN_OPTIONS: Record<WhenStyle, Intl.DateTimeFormatOptions> = {
  date: { dateStyle: "medium" },
  dateTime: { dateStyle: "medium", timeStyle: "short" },
  shortDateTime: { dateStyle: "short", timeStyle: "short" },
};
const whenFormats = new Map<string, Intl.DateTimeFormat>();

/**
 * A date (and time) in IST in the page's language, with Western digits (hard rule 9): "2 दिस॰ 2026" / "2 Dec 2026",
 * with the time for "dateTime". The admin pages' one formatter (audit, 2 Dec 2026: Hindi pages read "2 Dec 2026").
 */
export function formatWhen(ms: number, lang: "hi" | "en", style: WhenStyle): string {
  const key = `${lang}:${style}`;
  let f = whenFormats.get(key);
  if (f === undefined) {
    f = new Intl.DateTimeFormat(lang === "hi" ? "hi-IN-u-nu-latn" : "en-IN", { timeZone: "Asia/Kolkata", ...WHEN_OPTIONS[style] });
    whenFormats.set(key, f);
  }
  return f.format(ms);
}
