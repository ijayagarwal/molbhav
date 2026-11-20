// Contact details and facts the marketing pages state, kept in one place so the founders can fill them in.
// Nothing here is secret. NEXT_PUBLIC_WHATSAPP_NUMBER and NEXT_PUBLIC_CONTACT_EMAIL are inlined at build time, so
// setting either on Vercel needs a redeploy. Never put a made-up number or address in either.

/**
 * PLACEHOLDER (founders): set to true only once India data residency is turned on in Bolna's account settings
 * (B6, R13). /privacy states this setting, so it must match the real account.
 */
export const BOLNA_INDIA_RESIDENCY = false;

/** The date /privacy shows as "Last updated" (IST midnight of 20 Nov 2026). Change it with every edit to the notice. */
export const PRIVACY_UPDATED_AT = Date.UTC(2026, 10, 19, 18, 30);

/**
 * The team's email for questions and for privacy, correction and erasure requests (S4), from
 * NEXT_PUBLIC_CONTACT_EMAIL, or null when it is unset or doesn't look like a plain address: then no email link
 * renders (the site footer shows none, /privacy says to tell the team instead).
 */
export function contactEmail(raw: string | undefined = process.env.NEXT_PUBLIC_CONTACT_EMAIL): string | null {
  const email = raw?.trim() ?? "";
  if (email.length === 0 || email.length > 254) return null;
  return /^[A-Za-z0-9._+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/.test(email) ? email : null;
}

/**
 * The team's WhatsApp number as wa.me wants it (country code and digits, no "+"), or null when
 * NEXT_PUBLIC_WHATSAPP_NUMBER is unset or malformed: then no WhatsApp link renders at all (never a broken one).
 * A bare 10-digit number is taken as Indian.
 */
export function whatsappDigits(raw: string | undefined = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!/^\+?[\d\s\-()]+$/.test(trimmed)) return null;
  const digits = trimmed.replace(/\D/g, "");
  if (/^[6-9]\d{9}$/.test(digits)) return `91${digits}`;
  if (/^0[1-9]\d{9}$/.test(digits)) return `91${digits.slice(1)}`;
  return /^[1-9]\d{10,14}$/.test(digits) ? digits : null;
}

/** A click-to-chat link with a prefilled message, or null when there is no team number. */
export function whatsappLink(text: string, raw?: string): string | null {
  const digits = whatsappDigits(raw ?? process.env.NEXT_PUBLIC_WHATSAPP_NUMBER);
  return digits ? `https://wa.me/${digits}?text=${encodeURIComponent(text)}` : null;
}
