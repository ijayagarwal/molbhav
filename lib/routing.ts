// Routing decisions for proxy.ts and next.config.ts, kept separate so they can be unit-tested (DECISIONS F1).
// Relative imports only: next.config.ts loads this file too.
import { NextResponse, type NextRequest } from "next/server";
import { LANG_COOKIE, LANGS, type Lang } from "./i18n/lang";

const ONE_YEAR_S = 60 * 60 * 24 * 365;

/** Convex Auth's refresh-token cookie (plain on http://localhost, "__Host-" prefixed on HTTPS). */
export function hasSessionCookie(request: NextRequest): boolean {
  return request.cookies.getAll().some((c) => c.name.endsWith("__convexAuthRefreshToken") && c.value.length > 0);
}

/**
 * `mb_app=1`: set by the app once a contractor whom the founders approved has opened /app. A session alone is not
 * enough since R26: every /try visitor signs in with Google too, and they should still see the landing page.
 */
export const APP_COOKIE = "mb_app";

export function usesApp(request: NextRequest): boolean {
  return request.cookies.get(APP_COOKIE)?.value === "1";
}

function isRedirect(response: Response): boolean {
  return response.status >= 300 && response.status < 400 && response.headers.has("location");
}

/**
 * F1: a returning contractor (a session cookie AND `mb_app=1`) who opens `/` goes to `/app`. Never with `?home`
 * (the presenter, /try's and the marketing pages' links back) or `?ref=` (a shared parchi's link to the waitlist).
 *
 * This runs AFTER Convex Auth's middleware, on the response it produced, because when the middleware
 * refreshes tokens it re-wraps the handler's response with NextResponse.next(), which keeps the headers
 * but drops a redirect status (a 307 became a 200 with a Location header and an empty body). The
 * redirect built here carries over every Set-Cookie of that response, so refreshed tokens and the
 * lang cookie still reach the browser.
 */
export function withHomeRedirect(request: NextRequest, response: Response): Response {
  const { pathname, searchParams } = request.nextUrl;
  if (
    pathname !== "/" ||
    searchParams.has("home") ||
    searchParams.has("ref") ||
    !hasSessionCookie(request) ||
    !usesApp(request) ||
    isRedirect(response)
  ) {
    return response;
  }
  const redirect = NextResponse.redirect(new URL("/app", request.url));
  for (const cookie of response.headers.getSetCookie()) redirect.headers.append("set-cookie", cookie);
  return redirect;
}

/**
 * Convex Auth's OAuth endpoints, which next.config.ts rewrites to the Convex site so Google's screen names our
 * domain (see convexAuthRewrites). proxy.ts passes them through untouched: no canonical redirect, no lang
 * cookie, and above all no Convex Auth middleware, which would take their `?code=` for a sign-in code.
 * `/api/auth` itself (the sign-in proxy) is not one of them.
 */
export function isConvexAuthHttpRoute(pathname: string): boolean {
  return /^\/api\/auth\/(signin|callback)\//.test(pathname);
}

function safeDecode(s: string): string | null {
  try {
    return decodeURIComponent(s.replace(/\+/g, " "));
  } catch {
    return null;
  }
}

/**
 * `?lang=en` or `?lang=hi` on any page, so the founders can send an English link: the lang cookie is set and the
 * browser goes to the same URL without the parameter (other parameters kept as written), so the language
 * switch works normally afterwards. GET and HEAD only, never /api/*; any other value is left alone.
 */
export function langParamRedirect(request: NextRequest): Response | null {
  if (request.method !== "GET" && request.method !== "HEAD") return null;
  const { pathname, searchParams, search } = request.nextUrl;
  if (pathname.startsWith("/api/")) return null;
  const wanted = searchParams.get(LANG_COOKIE);
  if (!(LANGS as readonly string[]).includes(wanted ?? "")) return null;
  const kept = search
    .replace(/^\?/, "")
    .split("&")
    .filter((part) => part !== "" && safeDecode(part.split("=")[0] ?? "") !== LANG_COOKIE);
  const nextSearch = kept.length > 0 ? `?${kept.join("&")}` : "";
  if (nextSearch === search) return null; // never a redirect to the same URL
  const url = request.nextUrl.clone();
  url.search = nextSearch;
  const response = NextResponse.redirect(url);
  response.cookies.set(LANG_COOKIE, wanted as Lang, { path: "/", maxAge: ONE_YEAR_S, sameSite: "lax" });
  return response;
}

/**
 * One address for the whole site (20 Nov 2026): a request that reaches the app on another host we serve (a
 * Vercel deployment URL such as molbhav-<hash>-<team>.vercel.app, molbhav-weld.vercel.app, or the bare apex)
 * is sent with a 308 to CANONICAL_ORIGIN (https://www.callagent.dev on production), same path and query. Google
 * sign-in keeps its one-time cookie on the host it started from, so starting and finishing on the same host is
 * what makes sign-in reliable. Off when CANONICAL_ORIGIN is unset (local dev, tests); localhost and tunnels are
 * never redirected.
 */
export function canonicalRedirect(request: NextRequest, canonicalOrigin: string | undefined): Response | null {
  const target = parseOrigin(canonicalOrigin);
  if (target === null) return null;
  const host = (request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? request.nextUrl.host).toLowerCase().split(",")[0]!.trim();
  if (host === "" || host === target.host) return null;
  if (host.startsWith("localhost") || host.startsWith("127.0.0.1") || host.endsWith(".trycloudflare.com")) return null;
  const apex = target.host.replace(/^www\./, "");
  if (!(host.endsWith(".vercel.app") || host === apex)) return null;
  const url = new URL(request.nextUrl.pathname + request.nextUrl.search, target.origin);
  return NextResponse.redirect(url, 308);
}

function parseOrigin(raw: string | undefined): URL | null {
  if (raw === undefined || raw.trim() === "") return null;
  try {
    const u = new URL(raw.trim());
    return u.protocol === "https:" ? u : null;
  } catch {
    return null;
  }
}

const isLocalHost = (hostname: string) => hostname === "localhost" || hostname === "127.0.0.1";

/** An https origin, or http on localhost (a local backend or a local SITE_URL); null for anything else. */
function webOrigin(raw: string | undefined): string | null {
  if (raw === undefined || raw.trim() === "") return null;
  try {
    const u = new URL(raw.trim());
    return u.protocol === "https:" || (u.protocol === "http:" && isLocalHost(u.hostname)) ? u.origin : null;
  } catch {
    return null;
  }
}

/** The site's address when no setting gives one (production's SITE_URL and CANONICAL_ORIGIN). */
export const DEFAULT_SITE_ORIGIN = "https://www.callagent.dev";

type Env = Record<string, string | undefined>;

/** The site's public origin for absolute URLs (metadataBase, the sitemap, robots.txt): SITE_URL, then CANONICAL_ORIGIN, then www.callagent.dev. */
export function siteOrigin(env: Env = process.env): string {
  return webOrigin(env.SITE_URL) ?? webOrigin(env.CANONICAL_ORIGIN) ?? DEFAULT_SITE_ORIGIN;
}

/**
 * The Convex deployment's HTTP-actions origin (https://<deployment>[.<region>].convex.site):
 * NEXT_PUBLIC_CONVEX_SITE_URL (`npx convex deploy --cmd` and `npx convex dev` set it), else derived from
 * NEXT_PUBLIC_CONVEX_URL (.convex.cloud → .convex.site). Null when neither gives one.
 */
export function convexSiteOrigin(env: Env = process.env): string | null {
  const explicit = webOrigin(env.NEXT_PUBLIC_CONVEX_SITE_URL);
  if (explicit !== null) return explicit;
  const cloud = webOrigin(env.NEXT_PUBLIC_CONVEX_URL);
  if (cloud === null) return null;
  const u = new URL(cloud);
  return u.protocol === "https:" && u.hostname.endsWith(".convex.cloud") ? `https://${u.hostname.replace(/\.convex\.cloud$/, ".convex.site")}` : null;
}

/**
 * Google sign-in on our own domain (audit 20 Nov 2026): www.callagent.dev/api/auth/signin/* and
 * /api/auth/callback/* are proxied to the Convex site, cookies and redirects unchanged, so Google's screen says
 * "callagent.dev" instead of the Convex host. Unused until Convex's CUSTOM_AUTH_SITE_URL (read by
 * @convex-dev/auth for both URLs) points at the site, and that waits for the founders to add
 * https://www.callagent.dev/api/auth/callback/google to the Google OAuth client's redirect URIs.
 */
export function convexAuthRewrites(convexSite: string | null): { source: string; destination: string }[] {
  if (convexSite === null) return [];
  return [
    { source: "/api/auth/signin/:path*", destination: `${convexSite}/api/auth/signin/:path*` },
    { source: "/api/auth/callback/:path*", destination: `${convexSite}/api/auth/callback/:path*` },
  ];
}

/** Search engines may index the site only at launch (PUBLIC_LAUNCH=true on Vercel, after the lawyer's read). */
export function publicLaunch(env: Env = process.env): boolean {
  return env.PUBLIC_LAUNCH === "true";
}
