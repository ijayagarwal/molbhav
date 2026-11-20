import type { MetadataRoute } from "next";
import { publicLaunch, siteOrigin } from "@/lib/routing";

// Two groups, the same before and after launch. Checked in features/marketing/robots.test.ts.
// - Link-preview bots may fetch any page people share and its image (the landing page, /try, /dealer and the
//   shared parchis /p/<id>), so links pasted into X, LinkedIn, Facebook, Slack, Telegram, Discord or WhatsApp
//   get a card. They read robots.txt but don't index anything.
// - Every other crawler: the public pages (/, /dealer, /privacy, /try) are crawlable; the app, the sandbox's own
//   demo orders (/try/<id>), shared parchis (also noindex), the presenter view, the styleguide and the API are
//   not. "/p/" and "/try/" keep their slash so the rules can't also match /privacy, /present or /try itself.
//
// Search engines may index the site only at launch (PUBLIC_LAUNCH=true on Vercel): PROMPTS 1C asks for a
// lawyer's read of /privacy and the consent text first. Until then next.config.ts sends `X-Robots-Tag: noindex`
// on every response, which (unlike a Disallow) also keeps a URL linked from elsewhere out of the index; the
// sitemap is announced only at launch.
export const PREVIEW_BOTS = ["Twitterbot", "LinkedInBot", "facebookexternalhit", "Slackbot-LinkExpanding", "TelegramBot", "Discordbot", "WhatsApp"];

export function robotsFor(launched: boolean, origin: string): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: PREVIEW_BOTS, allow: "/", disallow: "/api/" },
      {
        userAgent: "*",
        allow: ["/", "/dealer", "/privacy", "/try"],
        disallow: ["/app", "/try/", "/p/", "/present", "/styleguide", "/api/"],
      },
    ],
    ...(launched ? { sitemap: `${origin}/sitemap.xml` } : {}),
  };
}

export default function robots(): MetadataRoute.Robots {
  return robotsFor(publicLaunch(), siteOrigin());
}
