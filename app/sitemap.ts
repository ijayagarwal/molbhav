import type { MetadataRoute } from "next";
import { PRIVACY_UPDATED_AT } from "@/features/marketing/contact";
import { siteOrigin } from "@/lib/routing";

// The public pages, as absolute URLs on the site's one address (lib/routing.ts siteOrigin). robots.txt points
// here only at launch (app/robots.ts); before it, every response carries noindex anyway.
export const SITEMAP_PATHS = ["/", "/dealer", "/privacy", "/try"] as const;

export function sitemapFor(origin: string): MetadataRoute.Sitemap {
  return SITEMAP_PATHS.map((path) => ({
    url: `${origin}${path}`,
    changeFrequency: "weekly" as const,
    priority: path === "/" ? 1 : 0.6,
    ...(path === "/privacy" ? { lastModified: new Date(PRIVACY_UPDATED_AT) } : {}),
  }));
}

export default function sitemap(): MetadataRoute.Sitemap {
  return sitemapFor(siteOrigin());
}
