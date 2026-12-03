// Contact details and facts the marketing pages state, kept in one place so the founders can fill them in.
// Nothing here is secret. NEXT_PUBLIC_WHATSAPP_NUMBER and NEXT_PUBLIC_CONTACT_EMAIL are inlined at build time, so
// setting either on Vercel needs a redeploy. Never put a made-up number or address in either.

/** The team's contact, given by the founders on 21 Nov 2026 for the site footer: the professional address first. */
export const TEAM_EMAIL = "jay@callagent.dev";
export const TEAM_EMAIL_ALT = "jayagarwal133@gmail.com";
export const TEAM_PHONE_E164 = "+919509612425";
/**
 * The founder's WhatsApp, for anyone who wants to experience a live AI call (the founders, 4 Dec 2026: "if any new
 * user wants to experience the live call, then they can directly message me on my WhatsApp, and we are happy to
 * give them a demo"). NEXT_PUBLIC_WHATSAPP_NUMBER, when set, takes its place.
 */
export const TEAM_WHATSAPP_E164 = "+919509612425";
/** Who the landing names (founders, 24 Nov 2026; only Jay since 25 Nov). */
export const TEAM_MEMBERS: readonly { name: string; note?: string }[] = [{ name: "Jay Agarwal", note: "IIT Madras" }];

/**
 * PLACEHOLDER (founders): set to true only once India data residency is turned on in Bolna's account settings
 * (B6, R13). /privacy states this setting, so it must match the real account.
 */
export const BOLNA_INDIA_RESIDENCY = false;

/** The date /privacy shows as "Last updated" (IST midnight of 4 Dec 2026). Change it with every edit to the notice. */
export const PRIVACY_UPDATED_AT = Date.UTC(2026, 11, 3, 18, 30);

/**
 * The team's email for questions and for privacy, correction and erasure requests (S4): NEXT_PUBLIC_CONTACT_EMAIL
 * when set, else TEAM_EMAIL; null when the address doesn't look plain, and then no email link renders.
 */
export function contactEmail(raw: string | undefined = process.env.NEXT_PUBLIC_CONTACT_EMAIL || TEAM_EMAIL): string | null {
  const email = raw?.trim() ?? "";
  if (email.length === 0 || email.length > 254) return null;
  return /^[A-Za-z0-9._+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/.test(email) ? email : null;
}

/** The team's WhatsApp: NEXT_PUBLIC_WHATSAPP_NUMBER when set, else the founder's (TEAM_WHATSAPP_E164). */
const teamWhatsapp = () => process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || TEAM_WHATSAPP_E164;

/**
 * The team's WhatsApp number as wa.me wants it (country code and digits, no "+"), or null when the number is
 * blank or malformed: then no WhatsApp link renders at all (never a broken one). A bare 10-digit number is taken
 * as Indian.
 */
export function whatsappDigits(raw: string | undefined = teamWhatsapp()): string | null {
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
  const digits = whatsappDigits(raw ?? teamWhatsapp());
  return digits ? `https://wa.me/${digits}?text=${encodeURIComponent(text)}` : null;
}

/** The team's WhatsApp number as people write it ("+91 95096 12425"), or null when there is none. */
export function whatsappDisplay(raw?: string): string | null {
  const digits = whatsappDigits(raw ?? teamWhatsapp());
  if (digits === null) return null;
  const m = /^91([6-9]\d{4})(\d{5})$/.exec(digits);
  return m ? `+91 ${m[1]} ${m[2]}` : `+${digits}`;
}

/** Every address the footer lists: the main one, then the other team address (each once, plain addresses only). */
export function contactEmails(): string[] {
  const all = [contactEmail(), contactEmail(TEAM_EMAIL_ALT)].filter((e): e is string => e !== null);
  return [...new Set(all.map((e) => e.toLowerCase()))];
}

/** The team phone for a tel: link, and as people write it (+91 95096 12425). */
export function contactPhone(e164: string = TEAM_PHONE_E164): { href: string; display: string } | null {
  const m = /^\+91([6-9]\d{4})(\d{5})$/.exec(e164);
  return m ? { href: `tel:${e164}`, display: `+91 ${m[1]} ${m[2]}` } : null;
}

/** The founder's LinkedIn profile, linked from the landing page's footer only (the founder's ask, 2 Dec 2026). */
export const FOUNDER_LINKEDIN = "https://www.linkedin.com/in/jayagarwalg";
