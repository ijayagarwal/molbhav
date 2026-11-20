import { getRewrittenUrl, unstable_getResponseFromNextConfig } from "next/experimental/testing/server";
import { NextRequest, NextResponse, type NextFetchEvent } from "next/server";
import { afterEach, describe, expect, test, vi } from "vitest";
import nextConfig from "@/next.config";
import proxy from "@/proxy";
import {
  canonicalRedirect,
  convexAuthRewrites,
  convexSiteOrigin,
  DEFAULT_SITE_ORIGIN,
  isConvexAuthHttpRoute,
  langParamRedirect,
  publicLaunch,
  siteOrigin,
  withHomeRedirect,
} from "./routing";

// Convex Auth's middleware, recorded instead of run (its ESM build can't load under Vitest, and it would call
// Convex): it calls proxy.ts's own handler, like the real one does when there is nothing to refresh.
const auth = vi.hoisted(() => ({ calls: [] as string[] }));
vi.mock("@convex-dev/auth/nextjs/server", () => ({
  convexAuthNextjsMiddleware: (handler: (request: NextRequest) => Promise<Response>) => async (request: NextRequest) => {
    auth.calls.push(request.nextUrl.pathname);
    return await handler(request);
  },
}));

afterEach(() => {
  vi.unstubAllEnvs();
  auth.calls.length = 0;
});

function request(url: string, cookies: Record<string, string> = {}, init: { method?: string; headers?: Record<string, string> } = {}) {
  const headers = new Headers(init.headers);
  const cookie = Object.entries(cookies).map(([k, v]) => `${k}=${v}`).join("; ");
  if (cookie) headers.set("cookie", cookie);
  return new NextRequest(url, { headers, method: init.method ?? "GET" });
}

/** A contractor's device: Convex Auth's session cookie plus the app's mb_app=1. */
const CONTRACTOR = { "__Host-__convexAuthRefreshToken": "x", mb_app: "1" };

/** What Convex Auth's middleware returns after a token refresh: a pass-through with fresh cookies. */
function refreshedPassThrough() {
  const res = NextResponse.next();
  res.cookies.set("__Host-__convexAuthJWT", "new-jwt", { path: "/", secure: true });
  res.cookies.set("__Host-__convexAuthRefreshToken", "new-refresh", { path: "/", secure: true });
  res.cookies.set("lang", "hi", { path: "/" });
  return res;
}

describe("withHomeRedirect (F1)", () => {
  test("a returning contractor on / gets a real 307 to /app, keeping refreshed cookies", () => {
    const req = request("https://molbhav.test/", CONTRACTOR);
    const res = withHomeRedirect(req, refreshedPassThrough());
    expect(res.status).toBe(307);
    expect(new URL(res.headers.get("location") ?? "").pathname).toBe("/app");
    const cookies = res.headers.getSetCookie().join("\n");
    expect(cookies).toContain("__Host-__convexAuthJWT=new-jwt");
    expect(cookies).toContain("__Host-__convexAuthRefreshToken=new-refresh");
    expect(cookies).toContain("lang=hi");
  });

  test("works with the unprefixed cookie on localhost", () => {
    const res = withHomeRedirect(request("http://localhost:3000/", { __convexAuthRefreshToken: "x", mb_app: "1" }), NextResponse.next());
    expect(res.status).toBe(307);
  });

  test("first-time visitors stay on the landing page", () => {
    const passThrough = NextResponse.next();
    expect(withHomeRedirect(request("https://molbhav.test/"), passThrough)).toBe(passThrough);
  });

  test("a session alone is not enough: a /try visitor, a pending person or a judge reads the landing page", () => {
    const devices: Record<string, string>[] = [{ "__Host-__convexAuthRefreshToken": "x" }, { "__Host-__convexAuthRefreshToken": "x", mb_app: "0" }, { mb_app: "1" }];
    for (const cookies of devices) {
      const passThrough = NextResponse.next();
      expect(withHomeRedirect(request("https://molbhav.test/", cookies), passThrough), JSON.stringify(cookies)).toBe(passThrough);
    }
  });

  test("/?home always shows the landing page", () => {
    const passThrough = NextResponse.next();
    expect(withHomeRedirect(request("https://molbhav.test/?home", CONTRACTOR), passThrough)).toBe(passThrough);
  });

  test("/?home in any form (with a value, other params or a section) never goes to /app (the presenter, /try's links)", () => {
    for (const url of ["https://molbhav.test/?home=1", "https://molbhav.test/?x=1&home", "https://molbhav.test/?home#waitlist", "http://localhost:3000/?home"]) {
      const passThrough = NextResponse.next();
      const res = withHomeRedirect(request(url, { ...CONTRACTOR, __convexAuthRefreshToken: "x" }), passThrough);
      expect(res, url).toBe(passThrough);
    }
  });

  test("a shared parchi's ?ref= link always reaches the landing page's waitlist", () => {
    for (const url of ["https://molbhav.test/?ref=parchi_full", "https://molbhav.test/?ref=parchi_savings#waitlist", "https://molbhav.test/?ref="]) {
      const passThrough = NextResponse.next();
      expect(withHomeRedirect(request(url, CONTRACTOR), passThrough), url).toBe(passThrough);
    }
  });

  test("other paths and the middleware's own redirects are left alone", () => {
    const passThrough = NextResponse.next();
    expect(withHomeRedirect(request("https://molbhav.test/dealer", CONTRACTOR), passThrough)).toBe(passThrough);
    const authRedirect = NextResponse.redirect("https://molbhav.test/somewhere");
    expect(withHomeRedirect(request("https://molbhav.test/", CONTRACTOR), authRedirect)).toBe(authRedirect);
  });
});

describe("canonicalRedirect (one address for the site)", () => {
  const CANON = "https://www.callagent.dev";
  const req = (url: string, host?: string) => {
    const r = new NextRequest(url);
    if (host) r.headers.set("x-forwarded-host", host);
    return r;
  };
  test("Vercel deployment URLs, the old address and the bare apex go to www, same path and query", () => {
    for (const host of ["molbhav-ajbbmb02z-ganges1.vercel.app", "molbhav-weld.vercel.app", "callagent.dev"]) {
      const r = canonicalRedirect(req(`https://${host}/app/order/x/confirm?y=1`, host), CANON);
      expect(r?.status).toBe(308);
      expect(r?.headers.get("location")).toBe("https://www.callagent.dev/app/order/x/confirm?y=1");
    }
  });
  test("the canonical host, localhost, tunnels and other hosts are left alone; off without CANONICAL_ORIGIN", () => {
    expect(canonicalRedirect(req("https://www.callagent.dev/app", "www.callagent.dev"), CANON)).toBeNull();
    expect(canonicalRedirect(req("http://localhost:3000/app", "localhost:3000"), CANON)).toBeNull();
    expect(canonicalRedirect(req("https://abc.trycloudflare.com/app", "abc.trycloudflare.com"), CANON)).toBeNull();
    expect(canonicalRedirect(req("https://example.com/app", "example.com"), CANON)).toBeNull();
    expect(canonicalRedirect(req("https://molbhav-weld.vercel.app/app", "molbhav-weld.vercel.app"), undefined)).toBeNull();
    expect(canonicalRedirect(req("https://molbhav-weld.vercel.app/app", "molbhav-weld.vercel.app"), "http://insecure.example")).toBeNull();
  });
});

describe("langParamRedirect (?lang=en links)", () => {
  test("?lang=en sets the cookie and lands on the same URL without it", () => {
    const res = langParamRedirect(request("https://www.callagent.dev/?lang=en"));
    expect(res?.status).toBe(307);
    expect(res?.headers.get("location")).toBe("https://www.callagent.dev/");
    const cookie = res?.headers.getSetCookie().join("\n") ?? "";
    expect(cookie).toContain("lang=en");
    expect(cookie).toContain("Path=/");
    expect(cookie.toLowerCase()).toContain("samesite=lax");
  });

  test("other parameters stay, ?home included", () => {
    // (Next's runtime may write the bare "?home" back as "?home=", which reads the same.)
    const home = new URL(langParamRedirect(request("https://www.callagent.dev/?home&lang=hi"))?.headers.get("location") ?? "about:blank");
    expect(home.pathname).toBe("/");
    expect([...home.searchParams.keys()]).toEqual(["home"]);
    expect(langParamRedirect(request("https://www.callagent.dev/dealer?lang=en&ref=x"))?.headers.get("location")).toBe("https://www.callagent.dev/dealer?ref=x");
    expect(langParamRedirect(request("https://www.callagent.dev/try?a=1&lang=en&lang=hi&b=2"))?.headers.get("location")).toBe("https://www.callagent.dev/try?a=1&b=2");
    // An encoded key is still the lang parameter, so the redirect can never point at itself.
    expect(langParamRedirect(request("https://www.callagent.dev/?l%61ng=en"))?.headers.get("location")).toBe("https://www.callagent.dev/");
  });

  test("any other value, no parameter, a POST or an API route: nothing happens", () => {
    expect(langParamRedirect(request("https://www.callagent.dev/?lang=fr"))).toBeNull();
    expect(langParamRedirect(request("https://www.callagent.dev/?lang="))).toBeNull();
    expect(langParamRedirect(request("https://www.callagent.dev/dealer"))).toBeNull();
    expect(langParamRedirect(request("https://www.callagent.dev/dealer?lang=en", {}, { method: "POST" }))).toBeNull();
    expect(langParamRedirect(request("https://www.callagent.dev/api/e?lang=en"))).toBeNull();
  });
});

describe("Convex Auth's OAuth endpoints on our own domain", () => {
  test("only the sign-in and callback routes pass through, not the /api/auth sign-in proxy itself", () => {
    expect(isConvexAuthHttpRoute("/api/auth/signin/google")).toBe(true);
    expect(isConvexAuthHttpRoute("/api/auth/callback/google")).toBe(true);
    for (const path of ["/api/auth", "/api/auth/", "/api/authx/signin/google", "/api/auth/signinx", "/app/api/auth/callback/google"]) {
      expect(isConvexAuthHttpRoute(path), path).toBe(false);
    }
  });

  test("the Convex site comes from NEXT_PUBLIC_CONVEX_SITE_URL, else from the .convex.cloud URL", () => {
    expect(convexSiteOrigin({ NEXT_PUBLIC_CONVEX_SITE_URL: "https://cheery-tortoise-144.eu-west-1.convex.site/" })).toBe("https://cheery-tortoise-144.eu-west-1.convex.site");
    expect(convexSiteOrigin({ NEXT_PUBLIC_CONVEX_URL: "https://cheery-tortoise-144.eu-west-1.convex.cloud" })).toBe("https://cheery-tortoise-144.eu-west-1.convex.site");
    expect(convexSiteOrigin({ NEXT_PUBLIC_CONVEX_URL: "https://adorable-clam-29.convex.cloud" })).toBe("https://adorable-clam-29.convex.site");
    expect(convexSiteOrigin({ NEXT_PUBLIC_CONVEX_SITE_URL: "http://127.0.0.1:3211" })).toBe("http://127.0.0.1:3211");
    for (const env of [{}, { NEXT_PUBLIC_CONVEX_URL: "http://127.0.0.1:3210" }, { NEXT_PUBLIC_CONVEX_URL: "https://example.com" }, { NEXT_PUBLIC_CONVEX_SITE_URL: "http://evil.example" }]) {
      expect(convexSiteOrigin(env), JSON.stringify(env)).toBeNull();
    }
  });

  test("the rewrites, and none without a Convex site", () => {
    expect(convexAuthRewrites(null)).toEqual([]);
    expect(convexAuthRewrites("https://x.convex.site")).toEqual([
      { source: "/api/auth/signin/:path*", destination: "https://x.convex.site/api/auth/signin/:path*" },
      { source: "/api/auth/callback/:path*", destination: "https://x.convex.site/api/auth/callback/:path*" },
    ]);
  });
});

describe("the site's address and the launch gate", () => {
  test("SITE_URL, then CANONICAL_ORIGIN, then www.callagent.dev; https only (http on localhost)", () => {
    expect(siteOrigin({ SITE_URL: "https://www.callagent.dev/" })).toBe("https://www.callagent.dev");
    expect(siteOrigin({ CANONICAL_ORIGIN: "https://staging.callagent.dev" })).toBe("https://staging.callagent.dev");
    expect(siteOrigin({ SITE_URL: "http://localhost:3000" })).toBe("http://localhost:3000");
    expect(siteOrigin({ SITE_URL: "http://insecure.example", CANONICAL_ORIGIN: "nope" })).toBe(DEFAULT_SITE_ORIGIN);
    expect(siteOrigin({})).toBe("https://www.callagent.dev");
  });

  test("PUBLIC_LAUNCH=true only", () => {
    expect(publicLaunch({ PUBLIC_LAUNCH: "true" })).toBe(true);
    for (const v of [undefined, "", "1", "TRUE", "false"]) expect(publicLaunch({ PUBLIC_LAUNCH: v })).toBe(false);
  });
});

describe("next.config.ts as Next.js applies it", () => {
  const SITE = "https://cheery-tortoise-144.eu-west-1.convex.site";

  test("Google's OAuth round trip is proxied to the Convex site with its query intact", async () => {
    vi.stubEnv("NEXT_PUBLIC_CONVEX_SITE_URL", SITE);
    for (const path of ["/api/auth/signin/google?code=v3r1f13r&redirectTo=https%3A%2F%2Fwww.callagent.dev%2Fapp", "/api/auth/callback/google?state=s1&code=c2&scope=email"]) {
      const res = await unstable_getResponseFromNextConfig({ url: `https://www.callagent.dev${path}`, nextConfig });
      const target = new URL(getRewrittenUrl(res) ?? "about:blank");
      const asked = new URL(path, "https://www.callagent.dev");
      expect(target.origin, path).toBe(SITE);
      expect(target.pathname, path).toBe(asked.pathname);
      expect(Object.fromEntries(target.searchParams), path).toEqual(Object.fromEntries(asked.searchParams));
    }
    // Nothing else under /api/auth is sent anywhere: the sign-in proxy stays ours.
    for (const path of ["/api/auth", "/api/auth/", "/api/tts", "/"]) {
      expect(getRewrittenUrl(await unstable_getResponseFromNextConfig({ url: `https://www.callagent.dev${path}`, nextConfig })), path).toBeNull();
    }
  });

  test("no Convex site, no rewrites", async () => {
    vi.stubEnv("NEXT_PUBLIC_CONVEX_SITE_URL", "");
    vi.stubEnv("NEXT_PUBLIC_CONVEX_URL", "");
    const res = await unstable_getResponseFromNextConfig({ url: "https://www.callagent.dev/api/auth/callback/google?code=1", nextConfig });
    expect(getRewrittenUrl(res)).toBeNull();
  });

  test("geolocation is allowed on every page (a client-side link into /dealer keeps the first page's policy)", async () => {
    for (const path of ["/", "/privacy", "/dealer", "/try", "/app"]) {
      const res = await unstable_getResponseFromNextConfig({ url: `https://www.callagent.dev${path}`, nextConfig });
      expect(res.headers.get("permissions-policy"), path).toBe("microphone=(self), camera=(), geolocation=(self), payment=()");
      expect(res.headers.get("x-frame-options"), path).toBe("SAMEORIGIN");
      expect(res.headers.get("content-security-policy"), path).toBe("frame-ancestors 'self'");
    }
  });

  test("before launch every response says noindex; at launch none does", async () => {
    vi.stubEnv("PUBLIC_LAUNCH", "");
    for (const path of ["/", "/dealer", "/p/AbCdEfGhIjKlMnOpQrStUv/parchi.png", "/opengraph-image-1a2b3c"]) {
      const res = await unstable_getResponseFromNextConfig({ url: `https://www.callagent.dev${path}`, nextConfig });
      expect(res.headers.get("x-robots-tag"), path).toBe("noindex, nofollow");
    }
    vi.stubEnv("PUBLIC_LAUNCH", "true");
    expect((await unstable_getResponseFromNextConfig({ url: "https://www.callagent.dev/", nextConfig })).headers.get("x-robots-tag")).toBeNull();
  });
});

describe("proxy.ts, in order", () => {
  const event = {} as NextFetchEvent;
  const passesThrough = (res: Response) => {
    expect(res.headers.get("x-middleware-next")).toBe("1");
    expect(res.headers.get("location")).toBeNull();
    expect(res.headers.getSetCookie()).toEqual([]);
  };

  test("Convex Auth's OAuth endpoints pass straight through: no code exchange, no lang cookie, no canonical redirect", async () => {
    vi.stubEnv("CANONICAL_ORIGIN", "https://www.callagent.dev");
    const html = { headers: { accept: "text/html", "x-forwarded-host": "www.callagent.dev" } };
    passesThrough(await proxy(request("https://www.callagent.dev/api/auth/signin/google?code=v3r1f13r", {}, html), event));
    passesThrough(await proxy(request("https://www.callagent.dev/api/auth/callback/google?code=c2&state=s1", { "__Host-googleOAuthstate": "s" }, html), event));
    const elsewhere = { headers: { accept: "text/html", "x-forwarded-host": "molbhav-weld.vercel.app" } };
    passesThrough(await proxy(request("https://molbhav-weld.vercel.app/api/auth/callback/google?code=c2", {}, elsewhere), event));
    // …while a page on that host still goes to the one address.
    expect((await proxy(request("https://molbhav-weld.vercel.app/dealer", {}, elsewhere), event)).status).toBe(308);
    expect(auth.calls).toEqual([]);
  });

  test("?lang=en is answered before Convex Auth runs", async () => {
    const res = await proxy(request("https://www.callagent.dev/?lang=en", CONTRACTOR), event);
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("https://www.callagent.dev/");
    expect(res.headers.getSetCookie().join("\n")).toContain("lang=en");
    expect(auth.calls).toEqual([]);
  });

  test("everything else goes through Convex Auth: the lang cookie, the sign-in proxy, and / → /app for a contractor", async () => {
    const first = await proxy(request("https://www.callagent.dev/dealer"), event);
    expect(first.headers.getSetCookie().join("\n")).toContain("lang=hi");
    expect((await proxy(request("https://www.callagent.dev/", CONTRACTOR), event)).headers.get("location")).toBe("https://www.callagent.dev/app");
    expect((await proxy(request("https://www.callagent.dev/", { "__Host-__convexAuthRefreshToken": "x" }), event)).headers.get("location")).toBeNull();
    await proxy(request("https://www.callagent.dev/api/auth", {}, { method: "POST" }), event);
    expect(auth.calls).toEqual(["/dealer", "/", "/", "/api/auth"]);
  });
});
