# Production audit — 9 October 2026

Production matches v1.0.5 on GitHub `53N470R/STRR` main (`dbc38c1304bdc90b15301ad63c2ba0c060b06934`): all 12 JS/CSS/font assets match local SHA-256 fingerprints, including the hero worker bundle. Embedded CSS/theme, prerendered text and metadata also match. Cloudflare's injected scripts account for the HTML differences. No stale asset mismatch found. Cloudflare's internal deployment ID/server bundle hash was unavailable.

## Three-run laboratory medians

Same Lighthouse 13.5.0, Chrome 151.0.7922.175, simulated mobile/desktop presets and SwiftShader as the local baseline. Production uses HTTPS and the real network; browser caches were cold, CDN previously warmed. This is a deployment comparison, not proof a code change caused the differences.

| Metric | Local → production mobile | Local → production desktop |
|---|---|---|
| Performance | 94 → 96 | 100 → 100 |
| FCP | 2.072 → 1.970s | 0.434 → 0.485s |
| LCP | 2.791 → 2.379s | 0.627 → 0.485s |
| TBT | 38 → 45ms | 0 → 0ms |
| CLS | 0 → 0.00007 | 0 → 0.00018 |
| Speed Index | 2.072 → 2.386s | 0.667 → 1.037s |
| Accessibility / SEO | 100 / 100 → 100 / 100 | 100 / 100 → 100 / 100 |
| Best Practices | 100 → 92 | 100 → 92 |

Mobile scores ranged 93–97; LCP 2.334–2.889s, so one run missed 2.5s. Representative mobile long tasks were main JS (98ms) and document work (96ms); desktop listed none. Median trace script evaluation was 269/61ms, parse/compile 2.53/0.61ms. No render-blocking requests. No evidence supports further WebGL or UI changes. TTFB medians were 194/152ms, not isolated Worker CPU time. Field INP/Core Web Vitals and Search Console data were unavailable. Full measurements: `median-results.json`.

## Confirmed defects and local fix

- **Medium: HTTP apex serves 200.** www already redirects directly to HTTPS apex. Apply the scoped dashboard rule below.
- **Medium: Bot Fight Mode's inline JavaScript Detections injector violates `script-src`.** Its request-dependent contents cannot use a stable hash. `_worker.js` now adds a cryptographically random 128-bit response-header nonce on the three canonical HTML pages, retaining existing hashes and all hardening directives. Cloudflare documents automatic nonce propagation to injected scripts. HTML is `private, no-store`; conditional validators are removed to prevent nonce reuse. JS/CSS/fonts retain direct immutable asset delivery. HTML now consumes Worker request quota; check available capacity before deploying. [Cloudflare CSP integration](https://developers.cloudflare.com/cloudflare-challenges/challenge-types/javascript-detections/#if-you-have-a-content-security-policy-csp), [request billing](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/).
- **Low: Web Analytics injection is separately blocked.** Exact observed script: `https://static.cloudflareinsights.com/beacon.min.js/v4bc70e2c01a94c73b74392e4234840661791215815920`; blocked directive `script-src` (fallback for `script-src-elem`). Follow the existing analytics opt-out below; no third-party script permissions were added.

Production remains unchanged. Cloudflare's nonce propagation, resulting bot-script workload and post-fix production scores require verification after an authorized deployment. Never cache/reuse a nonce-bearing HTML response through a custom Cache Rule.

## Manual Cloudflare actions

1. Select zone **strr.tech → Rules → Overview → Create rule → Redirect Rule**. Choose **Custom filter expression → Edit expression**, then enter `(http.host eq "strr.tech" and not ssl)`. Under URL redirect choose **Dynamic**, expression `concat("https://strr.tech", http.request.uri.path)`, status **301**, **Preserve query string** enabled. Deploy that rule manually. Confirm `http://strr.tech/privacy?test=1` redirects once to `https://strr.tech/privacy?test=1`. Keep the working www redirect. Do not enable a zone-wide switch for this scoped change. [Dashboard instructions](https://developers.cloudflare.com/rules/url-forwarding/single-redirects/create-dashboard/).
2. **Web Analytics → strr.tech → Manage site → Automatic setup: Disable** stops the injected analytics beacon, following the existing release guidance. This opts this site out of automatically collected analytics; if analytics is required, retain the current setting pending a separate privacy/CSP decision. Keep **Bot Fight Mode enabled**. [Analytics setup](https://developers.cloudflare.com/web-analytics/get-started/).

## Regression and remaining checks

`npm run verify`: production build succeeds, **37/37 tests pass** (34 existing + 3 nonce/cache regressions). `npm audit`: **0 known vulnerabilities**. Wrangler local runtime and deploy **dry-run** pass. The nonce wrapper preserves the asset service's HTML bytes; all 12 rebuilt front-end assets remain byte-identical to production. Twenty warm local responses: median 15.67ms before / 15.63ms after, no measurable overhead claim. Twenty-five responses had unique nonces; conditional GET/HEAD, legal routes, redirects and immutable JS pass. One local Lighthouse smoke per device scored 94/100 performance and 100 accessibility/SEO/Best Practices, with zero console errors; these are not post-deployment medians.

Live menu focus/Escape, theme restoration, animation pause/resume and sync demo passed. Existing failure/cleanup tests pass. Status API reports fresh verified reachability, rejects writes, ignores arbitrary targets and uses no-store. Canonicals, robots, three-URL sitemap, visible founding date, schema references and social metadata pass. Security headers persist; no `includeSubDomains`, exposed source maps, tested private files or permissive API CORS found. Googlebot-like requests receive prerendered HTML; this does not prove Google's indexing. Preview noindex configuration exists, but the actual account preview hostname was unavailable. LinkedIn links require manual browser verification after automated blocking.

Use the existing [Search Console checklist](../brand-performance/SEARCH-CONSOLE.md) to verify ownership, submit the sitemap, inspect/request indexing for the three canonical pages and monitor branded queries. Rankings are not guaranteed.

Cloudflare deployment remains manual. Source changes: `_worker.js`, `wrangler.json`, nonce/routing tests; supporting README, ignore rules and audit instructions/evidence. For the existing Worker, after reviewing and authorizing release: `npm run verify` then `npx wrangler deploy`. Afterwards verify unique live nonces, no-store HTML, working bot detection, absent analytics CSP errors, redirects and new three-run Lighthouse medians. Keep the previous deployment for rollback.
