import { LANDING_OG_SIZE, landingOgImage } from "@/features/marketing/landingOg";
import { getDict } from "@/lib/i18n/getDict";

// /dealer's og:image: the landing page's picture. /dealer sets its own og:title and description, and a page's
// openGraph replaces the inherited one, image included, so a link to /dealer had no picture. Rendered once at
// build time, like the landing page's (app/(marketing)/opengraph-image.tsx).
export const dynamic = "force-static";
export const runtime = "nodejs";
export const size = LANDING_OG_SIZE;
export const contentType = "image/png";
export const alt = getDict("hi")["meta.ogAlt"];

export default async function Image() {
  return await landingOgImage();
}
