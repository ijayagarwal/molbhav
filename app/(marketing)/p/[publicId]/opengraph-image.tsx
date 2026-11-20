import { OG_SIZE } from "@/features/share/ogImage";
import { sharedParchiImage } from "@/features/share/sharedParchiImage";
import { getDict } from "@/lib/i18n/getDict";

// The shared parchi's preview image for WhatsApp (G4). Next.js serves it at a hashed URL in production, so
// the share sheet fetches the same image from the fixed /p/<id>/parchi.png instead. The alt text is fixed at
// build time, so it comes from the default (Hindi) dictionary, like the landing page's.
export const runtime = "nodejs";
export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = getDict("hi")["share.ogAlt"];

export default async function Image({ params }: { params: Promise<{ publicId: string }> }) {
  const { publicId } = await params;
  return sharedParchiImage(publicId);
}
