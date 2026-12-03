# Vercel Fluid Active CPU Reduction & Dependency Security Plan

> **For agentic workers:** Implement this plan task-by-task on branch `perf/vercel-fluid-cpu-optimization`. Every task must preserve 100% of existing user-facing functionality and authenticated security invariants.

**Goal:** Reduce Vercel Hobby Fluid Active CPU usage by ~90–95% (from ~4h/month paused down to ~10–20m/month) without losing any functionality, while resolving the two open Dependabot PRs (#194, #195) and all newly disclosed production dependency vulnerabilities.

**Architecture:** Separate public marketing/content routes from authenticated/session routes using Next.js 16 App Router multiple root layouts. Public routes (`(public)`) drop per-request `headers()`/`x-nonce` dynamic rendering so they compile as Static / ISR routes served directly from Vercel Edge CDN with zero middleware and zero serverless function CPU on cache hits, backed by a strict static CSP (no `'unsafe-eval'`). Authenticated/sensitive routes (`/admin/*`, `/portal/*`, `/profile/*`, `/login`, `/register`, `/forgot-password`, `/reset-password`, `/verify-email`, `/auth/*`) retain full `proxy.ts` RBAC/MFA session handling and per-request `'nonce-...' 'strict-dynamic'` CSP + `Cache-Control: private, no-store, no-transform`.

**Tech Stack:** Next.js 16.5.0 (App Router, `proxy.ts`, ISR, `unstable_cache`, `globalNotFound`), React 19, Supabase SSR, Sentry 10.78.0, Playwright, Vitest, Cloudflare Free DNS/WAF.

---

## Root-Cause Diagnosis (Verified from Vercel Usage Graphs & Codebase)

Observed Vercel Hobby usage before the Nov 26, 2026 fair-use pause (`3h 9m / 4h` over 23 days, ~8.2 min/day flat baseline):
- **50.7% `middleware` (`1h 36m`)** and **49.3% `function` (`1h 33m`)** — near-exact 50/50 split.
- **43.2% of Fluid Active CPU came from US & EU regions** (`iad1` 12.6%, `lhr1` 11.4%, `sfo1` 9.3%, `fra1` 6.5%) — bots, crawlers, and scanners hitting uncached dynamic endpoints.

### Confirmed Codebase Causes
1. **Per-request CSP nonce in root `src/app/layout.tsx` (`await headers()`):** Forced 100% of routes (including `/`, `/about`, `/committee`, `/certificates`, policies, and even 404s) into Dynamic SSR, silently nullifying existing `export const revalidate = 60` directives and preventing Vercel Edge CDN / Cloudflare caching (`Cache-Control: private, no-store, no-transform`).
2. **Overly broad `src/proxy.ts` matcher (`/((?!_next/static|_next/image|favicon.ico|images/).*)`):** Invoked Fluid Node.js middleware on every public page, every RSC prefetch, every `/api/*`, every `/monitoring` Sentry envelope, `/logo.svg` (469 KB loaded on every page), `/robots.txt`, `/sitemap.xml`, and every scanner 404 (`/wp-login.php`, `/.env`). Inside `updateSession()`, `createServerClient()` was constructed unconditionally before checking for `sb-*` cookies.
3. **Aggressive `<Link>` prefetch multiplication:** `SiteHeader` (~15 links, including hidden dropdown panels and protected `/portal/dashboard`) and `SiteFooter` (~16 links) used default prefetching, firing 15–20+ background RSC requests per pageview — each hitting both `proxy.ts` and dynamic SSR.
4. **Uncached DB queries on crawler targets:** `src/app/robots.ts` had `allow: "/"` with zero `disallow` rules (allowing bots to crawl `/admin`, `/portal`, `/api`, and infinite query-parameter combinations on `/members`, `/events`, `/gallery`, `/notices`, `/blogs`). `src/app/sitemap.ts` used `force-dynamic` (3 DB queries per hit). `SiteFooter` queried Supabase on every dynamic render (`getFooterContent` used per-request `React.cache` only). `getPublicCommitteeDirectory()` called `await connection()` + 7 DB queries on `/committee` and `/about`.
5. **Sentry `/monitoring` tunnel & session replay:** `next.config.ts` routed all client Sentry telemetry (including `replaysSessionSampleRate: 0.1`) through a Vercel serverless function at `/monitoring`, which also passed through `proxy.ts`, despite CSP `connect-src` already allowing direct `https://*.sentry.io`.
6. **Dependabot PRs (#194, #195) & CI Audit Gate:**
   - PR #194 (`sanitize-html` 2.17.7 → 2.18.0): all CI checks passed.
   - PR #195 (`github-actions` SHA updates): failed `Static analysis` solely due to newly disclosed production npm advisories (`next` 16.3.8, `@sentry/nextjs` 10.50.0, `zod` 4.2.1, `sanitize-html` 2.17.7, and transitive `ws`, `terser`, `glob`, `minimatch`, `fast-uri`).

---

## Global Constraints

- Zero loss of user-facing functionality (public pages, Turnstile CAPTCHAs, theme first-paint, member directory, committee modals, portal, admin panel, error monitoring).
- Zero security regression on authenticated/sensitive paths (`/admin/*`, `/portal/*`, `/profile/*`, `/login`, `/register`, `/forgot-password`, `/reset-password`, `/verify-email`, `/auth/*`): keep full per-request `'nonce-...' 'strict-dynamic'` CSP, `Cache-Control: private, no-store, no-transform`, and RBAC/MFA/session checks.
- Production CSP on public pages must omit `'unsafe-eval'` and retain `object-src 'none'`, `base-uri 'self'`, `frame-ancestors 'self'`, `form-action 'self'`, and explicit `connect-src`/`frame-src`/`img-src` allowlists.
- `node scripts/check-dependency-audit.mjs` must pass with zero unexpected production or development vulnerabilities.
- Preserve all untracked local owner files in the workspace.

---

## Implementation Tasks

### Task 1: Resolve Dependabot PRs (#194, #195) & Production Dependency Vulnerabilities
- **Files:** `.github/workflows/preproduction-verify.yml`, `.github/workflows/production-readiness.yml`, `.github/workflows/semgrep.yml`, `package.json`, `package-lock.json`
- Apply PR #195 action SHA updates (`supabase/setup-cli`, `github/codeql-action/upload-sarif`).
- Upgrade `next` & `eslint-config-next` to `16.5.0`, `@sentry/nextjs` to `^10.78.0`, `zod` to `^4.6.7`, `sanitize-html` to `^2.18.2` (superseding PR #194), update `overrides` cleanly for `postcss` / `@next/eslint-plugin-next`, and refresh lockfile transitives (`ws`, `terser`, `glob`, `minimatch`, `fast-uri`).
- Verify `node scripts/check-dependency-audit.mjs`, `npm run lint`, `npm run typecheck`, `npm test`.

### Task 2: Split Root Layouts & Dual-Tier CSP
- **Files:**
  - Create: `src/components/layout/root-document-shell.tsx`, `src/lib/root-metadata.ts`, `src/app/global-not-found.tsx`, `src/app/(public)/not-found.tsx`
  - Remove: `src/app/layout.tsx`
  - Modify: `src/app/(public)/layout.tsx`, `src/app/(auth)/layout.tsx`, `src/app/(portal)/layout.tsx`, `src/app/admin/layout.tsx`, `src/lib/security/http-headers.ts`, `next.config.ts`
- Move shared fonts, `<html>`/`<body>`, `<ThemeInitScript>`, and `<NonceProvider>` into `RootDocumentShell`.
- `(public)/layout.tsx` renders `<RootDocumentShell>` with **no `await headers()`** so public pages support Static Generation & ISR.
- `(auth)/layout.tsx`, `(portal)/layout.tsx`, and `admin/layout.tsx` read `x-nonce` via `await headers()` and render `<RootDocumentShell nonce={nonce}>`.
- Add `experimental.globalNotFound: true` + static `src/app/global-not-found.tsx` so unmatched 404 URLs incur 0ms middleware/function CPU.
- Add `buildPublicContentSecurityPolicy()` in `src/lib/security/http-headers.ts` and configure `next.config.ts` `headers()` to attach it only to non-proxy public routes (zero duplicate CSP headers) and emit `X-JnUITS-Release` statically when a 40-char Git SHA is present.

### Task 3: Scope `src/proxy.ts` Matcher & Fast-Path Anonymous Requests
- **Files:** `src/proxy.ts`, `src/lib/supabase/proxy.ts`, `src/proxy.test.ts`
- Narrow `src/proxy.ts` `config.matcher` exclusively to `/admin`, `/admin/:path*`, `/portal`, `/portal/:path*`, `/profile`, `/profile/:path*`, `/login`, `/register`, `/forgot-password`, `/reset-password`, `/verify-email`, `/auth/:path*` with `missing` prefetch header guards.
- In `src/lib/supabase/proxy.ts`, check `hasAuthCookies` before instantiating `createServerClient<Database>(...)`; return early on anonymous public auth pages or redirect immediately on anonymous protected paths without allocating a Supabase client.

### Task 4: Enable True ISR, Cross-Request Data Caching, and Prefetch Discipline
- **Files:**
  - `src/app/(public)/page.tsx`, `src/app/(public)/about/page.tsx`, `src/app/(public)/committee/page.tsx`, `src/app/(public)/committee/[termSlug]/page.tsx`, `src/app/(public)/contact/page.tsx`, `src/app/(public)/contact/contact-form-card.tsx`, `src/app/(public)/developers/page.tsx`, `src/app/(public)/notices/[slug]/page.tsx`, `src/app/(public)/events/[identifier]/page.tsx`, `src/app/(public)/blogs/[identifier]/page.tsx`, `src/app/(public)/gallery/[identifier]/page.tsx`, `src/app/(public)/projects/[slug]/page.tsx`, `src/app/(public)/forms/[slug]/page.tsx`, `src/app/sitemap.ts`
  - `src/lib/content/site-singletons.ts`, `src/lib/committee/public.ts`, `src/lib/committee/revalidation.ts`, `src/lib/members/directory.ts`
  - `src/components/layout/site-header.tsx`, `src/components/layout/site-footer.tsx`, pagination links
- Set `export const revalidate = 300` (5 min) on public content/detail pages and `3600` (1 hr) on `/developers` and `/sitemap.ts` (replacing `force-dynamic`).
- Move `/contact` query-param prefill (`?category=&subject=&message=&error=`) into client `ContactFormCard` (wrapped in `<Suspense>`) so `/contact` becomes ISR-cached.
- Remove `await connection()` from `getPublicCommitteeDirectory()`, add `unstable_cache` (`revalidate: 300`, tag `"public-committee"`) + lightweight `getPublicCommitteeTimelineTerms()` for `/about` (1 query instead of 7), and invalidate `"public-committee"` via `revalidateTag("public-committee", "max")` + `revalidatePath("/about")` in `revalidatePublicCommitteeProjection()`.
- Wrap `getFooterContent()` in `unstable_cache` (`revalidate: 3600`, tag `"site-footer"`).
- Skip `createClient()` + `auth.getClaims()` in `src/lib/members/directory.ts` when no `sb-*` cookie is present.
- Add `prefetch={false}` to `SiteHeader`, `SiteFooter`, and archive pagination `<Link>`s.

### Task 5: Tighten `robots.ts` Against Crawler Explosion
- **Files:** `src/app/robots.ts`, `src/app/robots.test.ts`
- Disallow `/admin`, `/admin/`, `/portal`, `/portal/`, `/profile`, `/profile/`, `/api/`, `/auth/`, `/login`, `/register`, `/forgot-password`, `/reset-password`, `/verify-email`, `/monitoring`, and `/*?*` (parameterized search/filter crawl traps), while keeping all canonical public pages and detail slugs indexed.

### Task 6: Eliminate Sentry `/monitoring` Vercel Tunnel & Reduce Tracing/Replay CPU
- **Files:** `next.config.ts`, `instrumentation-client.ts`, `sentry.server.config.ts`, `sentry.edge.config.ts`
- Remove `tunnelRoute: "/monitoring"` so browser SDK sends directly to `https://*.sentry.io` (already in CSP `connect-src`).
- Set `replaysSessionSampleRate: 0` (retain `replaysOnErrorSampleRate: 1.0`), client `tracesSampleRate: 0.02`, server/edge `tracesSampleRate: 0.01`.

### Task 7: Update Security/CSP Tests, CI Workflows, & Run Full Verification
- **Files:** `src/lib/security/http-headers.test.ts`, `src/proxy.test.ts`, `e2e/nonce-csp.spec.ts`, `e2e/theme-first-paint.spec.ts`, `e2e/public-interactivity.spec.ts`, `.github/workflows/quality-gate.yml`, `.github/workflows/e2e-matrix.yml`
- Enforce dual-tier CSP assertions in unit & Playwright E2E tests (strict per-request nonces on `/portal/login`, `/admin/login`; strong static CSP + zero violations + clean client navigation on `/`, `/about`, `/certificates`).
- Run full verification: dependency audit, lint, typecheck, admin audits, Vitest suite, production `next build` (confirming static/ISR route markers), and Playwright smoke suite.

---

## Expected Fluid Active CPU Impact

| Component | Before (~30 days) | After (~30 days) | Savings |
|-----------|-------------------|------------------|---------|
| `middleware` (`src/proxy.ts`) | ~1h 36m (50.7%) | ~2–4m | **~96%** |
| `function` (Public SSR, Sitemap, 404, `/monitoring`) | ~1h 33m (49.3%) | ~8–16m | **~85–90%** |
| **Total Fluid Active CPU** | **~4h+ (100%+ Paused)** | **~10–20m (~5–8% of 4h cap)** | **~92%** |

---

## Complementary Cloudflare & Vercel Dashboard Recommendations (Post-Deploy)

1. **Cloudflare Custom WAF Rule (Free plan — 5 free rules):** Block obvious exploit scanners before they ever reach Vercel:
   `(http.request.uri.path contains ".php") or (http.request.uri.path contains "/wp-") or (http.request.uri.path contains "/.env") or (http.request.uri.path contains "/.git") or (http.request.uri.path contains "/xmlrpc")` → **Block**.
2. **Cloudflare Cache Rule (Optional Extra Shield):** Now that public pages have NO per-request nonce and carry ISR cache headers, anonymous `GET`/`HEAD` requests without cookies to canonical public paths (`/`, `/about`, `/committee`, `/developers`, `/privacy-policy`, `/terms-of-service`, `/cookie-policy`, `/certificates`) can also be cached at Cloudflare Edge for 60–300s (keeping `/admin/*`, `/portal/*`, `/profile/*`, `/login`, `/register`, `/api/*` strictly `Bypass Cache`).
3. **Vercel Dashboard:** Confirm Function Region is pinned to `sin1` (Singapore) so remaining dynamic functions don't cold-start across global regions.
