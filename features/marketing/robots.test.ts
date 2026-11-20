import { afterEach, describe, expect, test, vi } from "vitest";
import robots, { PREVIEW_BOTS, robotsFor } from "@/app/robots";
import sitemap, { sitemapFor } from "@/app/sitemap";

// Two readings of robots.txt: Google's (the longest matching rule wins, allow on a tie) and a strict crawler's
// (any matching disallow blocks). Each crawler obeys the one group naming it, else the "*" group.
type Group = { userAgent: string[]; allow: string[]; disallow: string[] };
const list = (v: string | string[] | undefined) => (v === undefined ? [] : Array.isArray(v) ? v : [v]);

function groups(launched: boolean): Group[] {
  const r = robotsFor(launched, "https://www.callagent.dev").rules;
  return (Array.isArray(r) ? r : [r]).map((g) => ({ userAgent: list(g.userAgent), allow: list(g.allow), disallow: list(g.disallow) }));
}

function groupFor(bot: string, launched = true): Group {
  const gs = groups(launched);
  return gs.find((g) => g.userAgent.some((ua) => ua.toLowerCase() === bot.toLowerCase())) ?? gs.find((g) => g.userAgent.includes("*"))!;
}

function longestMatch(g: Group, path: string): boolean {
  const allow = Math.max(-1, ...g.allow.filter((p) => path.startsWith(p)).map((p) => p.length));
  const disallow = Math.max(-1, ...g.disallow.filter((p) => path.startsWith(p)).map((p) => p.length));
  return allow >= disallow;
}
const strict = (g: Group, path: string) => !g.disallow.some((p) => path.startsWith(p));
const allowed = (g: Group, path: string) => longestMatch(g, path) && strict(g, path);
const blocked = (g: Group, path: string) => !longestMatch(g, path) && !strict(g, path);

const PARCHI = "/p/AbCdEfGhIjKlMnOpQrStUv";

afterEach(() => vi.unstubAllEnvs());

describe("robots.txt", () => {
  test("the same rules before and after launch; the sitemap is announced only at launch", () => {
    expect(groups(false)).toEqual(groups(true));
    expect(robotsFor(false, "https://www.callagent.dev").sitemap).toBeUndefined();
    expect(robotsFor(true, "https://www.callagent.dev").sitemap).toBe("https://www.callagent.dev/sitemap.xml");
  });

  test("link-preview bots may fetch every page people share and its image, shared parchis included", () => {
    expect(PREVIEW_BOTS).toEqual(expect.arrayContaining(["Twitterbot", "LinkedInBot", "facebookexternalhit", "Slackbot-LinkExpanding", "TelegramBot", "Discordbot", "WhatsApp"]));
    for (const launched of [false, true]) {
      for (const bot of PREVIEW_BOTS) {
        const g = groupFor(bot, launched);
        for (const path of ["/", "/?ref=parchi_full", "/try", "/dealer", "/privacy", "/opengraph-image-1a2b3c", PARCHI, `${PARCHI}/opengraph-image-9z8y7x`, `${PARCHI}/parchi.png`]) {
          expect(allowed(g, path), `${bot} ${path}`).toBe(true);
        }
        expect(blocked(g, "/api/e"), `${bot} /api/e`).toBe(true);
      }
    }
  });

  test("search engines may crawl the public pages: /, /dealer, /privacy and /try", () => {
    const g = groupFor("Googlebot");
    expect(g.userAgent).toEqual(["*"]);
    for (const path of ["/", "/dealer", "/privacy", "/try", "/?ref=parchi_full"]) expect(allowed(g, path), path).toBe(true);
  });

  test("…but not the app, a sandbox demo order, shared parchis, the presenter, the styleguide or the API", () => {
    const g = groupFor("Googlebot");
    for (const path of ["/app", "/app/order/abc/result", "/try/k57abc123", PARCHI, "/present", "/styleguide", "/styleguide/money-shot", "/api/e"]) {
      expect(blocked(g, path), path).toBe(true);
    }
  });

  test("robots() follows PUBLIC_LAUNCH and the site's address", () => {
    vi.stubEnv("PUBLIC_LAUNCH", "");
    expect(robots().sitemap).toBeUndefined();
    vi.stubEnv("PUBLIC_LAUNCH", "true");
    vi.stubEnv("SITE_URL", "https://www.callagent.dev");
    expect(robots().sitemap).toBe("https://www.callagent.dev/sitemap.xml");
  });
});

describe("sitemap.xml", () => {
  test("the four public pages as absolute URLs on the site's one address", () => {
    expect(sitemapFor("https://www.callagent.dev").map((e) => e.url)).toEqual([
      "https://www.callagent.dev/",
      "https://www.callagent.dev/dealer",
      "https://www.callagent.dev/privacy",
      "https://www.callagent.dev/try",
    ]);
  });

  test("every listed page is one search engines may crawl", () => {
    const g = groupFor("Googlebot");
    for (const { url } of sitemapFor("https://www.callagent.dev")) expect(allowed(g, new URL(url).pathname), url).toBe(true);
  });

  test("sitemap() uses SITE_URL, never a Vercel deployment host", () => {
    vi.stubEnv("SITE_URL", "");
    vi.stubEnv("CANONICAL_ORIGIN", "");
    expect(sitemap()[0]?.url).toBe("https://www.callagent.dev/");
    vi.stubEnv("SITE_URL", "https://www.callagent.dev");
    expect(sitemap().every((e) => e.url.startsWith("https://www.callagent.dev/"))).toBe(true);
  });
});
