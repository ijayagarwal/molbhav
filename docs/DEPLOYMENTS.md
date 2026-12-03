# Deployments

Live list of what exists. Phase 9 adds the demo deployment and the drills; keep this file current whenever a deployment or project changes. Secrets are never written here.

## Convex (project `molbhav`, team `jay-agarwal`)
| Deployment | Name | Region | Used by |
|---|---|---|---|
| dev | `adorable-clam-29` | US East | local development (`.env.local`), Claude Code's `npx convex dev --once`, Bolna trial agents (Phase 8B) |
| prod (default) | `cheery-tortoise-144` | EU Ireland (R16) | the Vercel production build |
| demo | not created yet | — | Phase 9 (`molbhav-demo`, a separate project) |

HTTP actions (webhooks) are served from `https://<name>.convex.site` (dev) and `https://cheery-tortoise-144.eu-west-1.convex.site` (prod).

Convex Auth (`@convex-dev/auth` 0.0.98, Google sign-in since R26) is set up on dev (`SITE_URL=http://localhost:3000`) and prod (`SITE_URL=https://www.callagent.dev`): `JWT_PRIVATE_KEY`, `JWKS`, `SITE_URL`, `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET` are set on each; prod also has `AUTH_REDIRECT_ORIGINS` and `WEB_CALL_ORIGINS` (molbhav-weld.vercel.app).

Other Convex env (names only):
- dev: `HASH_SECRET`; `ADMIN_USER_IDS` (a headless test browser's anonymous user, used to check `/app/admin` in Phase 8A; replace it with a founder's session id when one is needed). No live-call settings, so `claimDial` refuses everything (`live_off`).
- prod: no live-call settings either. `HASH_SECRET` is set (generated 17 Nov 2026; it must never change, because stored phone and IP hashes depend on it; when Next.js server code needs it, copy it into the Vercel production env with `npx convex env get HASH_SECRET --prod` piped straight into `vercel env add`, never printed). `ADMIN_USER_IDS` gets set before the first prod admin step.

## Vercel (team `ganges1`, Hobby; project `molbhav`)
- Production URL: **https://www.callagent.dev** (`callagent.dev` redirects there with a 308); the Vercel address https://molbhav-weld.vercel.app serves the same deployment.
- Build: `vercel.json` (`npx convex deploy --cmd 'pnpm build'`, pnpm via Corepack).
- Only production builds run (`ignoreCommand`): Convex preview deploy keys aren't set up, so phones test through the `cloudflared` tunnel.
- Env (names only): `CONVEX_DEPLOY_KEY` (Production, Convex deploy key "vercel-production"), `ENABLE_EXPERIMENTAL_COREPACK=1`.
- Deploys run from the CLI (`npx vercel deploy --prod --scope ganges1`). **Git auto-deploys need a GitHub login connection** on the Vercel account (Account Settings → Authentication → connect GitHub `ijayagarwal`), then `npx vercel git connect --scope ganges1`.

- A push to `main` shows up as a production deployment that Vercel cancels at once ("Ignored Build Step", seen on 2 and 3 Dec); it changes nothing live.

## Domain (`callagent.dev`)
- Registrar and DNS: **Spaceship** since 3 Dec 2026 (nameservers `launch1.spaceship.net`, `launch2.spaceship.net`). Before that its DNS was at name.com, and on 20 Nov at Cloudflare, whose proxy made BotID refuse real phones (R27).
- Records (verified 3 Dec 2026): apex `A 216.198.79.1`; `www` `CNAME 17411aab5358513a.vercel-dns-017.com` (Vercel's project-specific target). Keep them unproxied: Vercel must see the visitor directly.
- DNSSEC is on: the registry's DS (key 37697) matches the key Spaceship signs with. If the DNS host ever changes again, update or remove the DS **before** the move, or validating resolvers fail the whole domain.
- HTTPS: Let's Encrypt certificates issued and renewed by Vercel (valid to 15 Feb 2027 on 3 Dec); `.dev` is HTTPS-only in every browser.
- Mail: Zoho (MX `mx.zoho.in`, `mx2.zoho.in`, `mx3.zoho.in`; SPF `v=spf1 include:zoho.in ~all`), added at Spaceship after the move; `jay@callagent.dev` (the site footer's and /privacy's contact) receives mail.

## GitHub
- Repo: https://github.com/ijayagarwal/molbhav (private). CI: `.github/workflows/ci.yml` (typecheck, lint, test) on every push to `main` and every PR.
