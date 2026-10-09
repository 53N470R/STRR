# STRR 1.0.5 — measured local release audit

Implemented locally on 9 October 2026. **Not pushed or deployed.** Visible wording, layout, typography, colours, WebGL and animation timing are preserved. No infrastructure, DNS, email or LetItSync application changes.

## Equivalent three-run medians

Lighthouse 13.5.0, Chrome 151, fresh headless Chrome per run, compressed production builds on localhost, SwiftShader software WebGL. Default simulated mobile throttling and desktop preset; identical settings for baseline 1.0.4 and final code. Three runs per device per build. Raw JSON and traces remain local; `median-results.json` retains all twelve individual measurements. A final metadata-only addition of the lowercase domain alternative does not change the measured JS/CSS.

| Metric | Mobile before → after | Desktop before → after |
|---|---|---|
| Performance | 93 → 94 | 100 → 100 |
| FCP | 2.069 → 2.072s | 0.474 → 0.434s |
| LCP | 2.936 → 2.791s | 0.625 → 0.627s |
| TBT | 36 → 38ms | 0 → 0ms |
| CLS | 0 → 0 | 0 → 0 |
| Speed Index | 2.069 → 2.072s | 0.672 → 0.667s |
| Accessibility / Best Practices / SEO | 100 / 100 / 100, both | 100 / 100 / 100, both |

The previous multi-second blocking problem is absent in the current baseline. This release improves the mobile loading path, not TBT or interaction timing. Mobile LCP remains above 2.5s and the aspirational mobile score of 95 is not reached. These are laboratory results, not field Core Web Vitals.

## Evidence and changes

- A render-blocking CSS request (~8.3KB transferred, ~151ms observed) was the remaining removable request. `scripts/prerender.mjs` now embeds the exact compiled homepage stylesheet, rewrites only relative font URLs and authorizes that precise CSS with a SHA-256 CSP hash. Font preloads precede the module script. No arbitrary inline-style permission was added. The homepage gains ~7.6KB gzip HTML; legal pages retain externally cached CSS.
- `SyncDemo.jsx` and new `waveformAnimation.js` defer only the below-fold numeric animation engine until visible. Initial JS falls from 142.30 to 139.98KB gzip; the later chunk is 4.91KB gzip. Same animator, 3.2s period, repeat, transforms and disposal. Total lazy-code bytes are not claimed to decrease.
- Lighthouse's document-visible requests fall 11 → 10 and reported transfer 306,974 → 304,435 bytes. Worker-internal fetches are incompletely represented by Lighthouse; the full hero renderer still loads. Local server response medians are 2 → 3ms, not Cloudflare TTFB measurements. Reload/theme persistence was checked; a separate repeatable warm-cache benchmark was not collected.
- Representative simulated long tasks remain main module/document work: 82/64ms before, 91/70ms after. Median trace script evaluation 207.9 → 217.3ms; parse/compile 2.24 → 2.27ms. No CPU-time reduction is claimed. Main-thread animation-frame callback p95 is 0.172 → 0.155ms in representative traces; that is not GPU frame time. The existing dedicated hero worker remains in use, with no new evidence supporting visual/workload changes.
- Observed LCP is the nav brand text, not a hero image. The trace reports ~118/122ms observed text render delay; simulated throttled LCP is separately reported above. The original animated headline remains intact.
- `index.html` now identifies **STRR.tech | Independent Software Projects** consistently in title/social metadata. The existing four-node entity graph gains accurate domain alternatives, product description and explicit homepage publisher/main-entity links. Founding date remains 2026-09-22. No legal incorporation, address, funding, reviews or unverified `sameAs` were added.

## Verification

Clean `npm ci`, production build and all **34/34 tests pass**; four high-value regression tests added. `npm audit` reports **zero known vulnerabilities**. No lint/type-check command is configured; Vite compiled the existing JS/JSX. Wrangler dry-run passed without upload; actual local Worker checks validate 200s, canonical redirects, real 404s, private-file blocking, immutable assets, API routing and exact CSS/CSP matching. Live status and local Worker both returned online for the actual LetItSync website.

Baseline/final prerendered body markup is identical after normalizing existing random sync offsets; compiled styling and font bytes match. WebGL, Worker, data, source CSS, navigation and legal pages are unchanged. Browser checks cover five widths, original hero rendering/pause, light/dark persistence, menu focus/Escape, sync/drift/wave animation, no-JS content, reduced-motion and failed-scene fallbacks. Axe found no violations in checked views; animated overlap produced some incomplete contrast checks. See `browser-checks.json` and `preservation-checks.json`. A separate read-only code review found no important/critical issue.

## Live and external limits

Public canonical pages, robots, sitemap and branding assets return 200; missing/private paths return 404. HTTPS www and legal variants redirect correctly. Googlebot-like requests receive crawlable prerendered content; this does not verify genuine Googlebot access or Google's selected canonical. GitHub profile links return 200; LinkedIn's automated checks return 999 and remain manually unverified.

The supplied PageSpeed report measures older 1.0.4: desktop 98/mobile 92, Best Practices 92, with Cloudflare's injected analytics beacon blocked by CSP. The supplied GTmetrix report is archived (99 performance, LCP 808ms, TBT 31ms); its linked later report is 95, LCP 998ms, TBT 156ms, under different configurations. Neither service has measured undeployed 1.0.5. No CrUX/field INP, Search Console, physical-device or Safari/Firefox results are available.

Remaining external actions: HTTP currently returns 200 instead of redirecting to HTTPS; disable unintended Cloudflare analytics injection without weakening CSP. Follow [SEARCH-CONSOLE.md](SEARCH-CONSOLE.md) for exact verification, sitemap submission, live URL tests, indexing requests, canonical/query monitoring and authentic profile links. No ranking or indexing result is promised.
