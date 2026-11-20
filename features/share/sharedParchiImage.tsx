import { fetchQuery } from "convex/nextjs";
import { api } from "@/convex/_generated/api";
import { getServerDict } from "@/lib/i18n/server";
import { parchiOgImage } from "./ogImage";
import { sharedParchiText } from "./sharedView";

/**
 * The shared parchi's image (G4): the same facts and words as /p/<id> (features/share/sharedView.ts), in the
 * viewer's language. Served twice: as the page's og:image (opengraph-image.tsx, whose URL Next.js hashes in
 * production) and at the fixed path /p/<id>/parchi.png, which the share sheet fetches to attach the picture to
 * navigator.share. An unknown or revoked link answers 404 with a plain "this link no longer works" image.
 */
export async function sharedParchiImage(publicId: string) {
  const { lang, t } = await getServerDict();
  const view = await fetchQuery(api.share.get, { publicId }).catch(() => null);
  if (view === null) {
    return parchiOgImage({ brand: t["brand.name"], headline: t["shared.gone"], sub: t["shared.goneHint"], dealer: null, total: null, items: [], demoLabel: null }, 404);
  }
  const text = sharedParchiText(view, lang, t);
  return parchiOgImage({
    brand: t["brand.name"],
    headline: text.headline,
    saving: text.isSaving,
    sub: text.sub ?? t["brand.tagline"],
    dealer: text.dealer,
    total: text.total,
    items: text.items,
    demoLabel: view.demo ? t["demo.watermark"] : null,
  });
}
