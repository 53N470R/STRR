# strr.tech

The home page for STRR: a small team building apps and prototypes, each on its own subdomain of strr.tech.

## Deploy the existing Cloudflare Worker

The production site uses the Worker named `strr`. In that Worker's **Settings → Builds**, connect `53N470R/STRR`, select production branch `main`, and use:

| Setting | Value |
|---|---|
| Build command | `npm run verify` |
| Deploy command | `npx wrangler deploy` |
| Root directory | Repository root |
| Node version | `24` (`.node-version`) |

`wrangler.json` bundles the existing availability checker and uploads `dist` as static assets. The Worker runs first for `/api/project-status` and the three canonical HTML pages (`/`, `/privacy`, `/terms`). HTML receives a fresh CSP nonce so Cloudflare Bot Fight Mode can authorize its injected scripts without weakening the existing policy. These HTML responses use `private, no-store` and count toward Worker request quotas; underlying assets remain cached by the asset service. Hashed JS/CSS/fonts, redirects and real 404 responses retain direct static serving. `.assetsignore` prevents the server entry point and Pages routing configuration from being served as public files. Existing Cloudflare domain routes and zone redirects remain managed in the dashboard.

For a manual deployment from an updated checkout, run `npm ci`, `npm run verify`, `npx wrangler login`, then `npx wrangler deploy`. Wrangler deploys to the existing Worker `strr`; do not use `wrangler pages deploy` for this Worker.

## Optional Cloudflare Pages deployment

Connect this GitHub repo in Cloudflare (Workers & Pages → Create → Pages → Connect to Git), then use:

| Setting | Value |
|---|---|
| Framework preset | None (or Vite) |
| Build command | `npm run verify` |
| Build output directory | `dist` |
| Node version | picked up from `.node-version` (24); verified locally with 24.19.0 |

Then add `strr.tech` under the project's **Custom domains** tab. Every push to the main branch redeploys the site.

`public/_headers` sets long caching for the built files and a few security headers. `robots.txt`, `sitemap.xml` and `og-image.png` (the preview shown when a strr.tech link is shared) are in `public/`.

## Edit

Almost everything you'll want to change is in `src/data.js`:

- `team`: names, titles, GitHub/LinkedIn links and photos (in `public/team/`, WebP works best).
- `letitsync`: the project card text and screenshots (in `public/projects/`).
- `CONTACT_EMAIL`: set it to show an email link in the footer.

Privacy and terms are plain HTML in `privacy.html` and `terms.html`.

## Run locally

```bash
npm ci
npm run dev
```

## How it's built

- React + Vite, Motion for UI motion, Lenis for smooth scrolling, Phosphor icons. Fonts are bundled. The Worker may add Cloudflare analytics for eligible visitors; the status checker contacts LetItSync server-side.
- **Logo** (`src/components/logoStack.js`): three layers of cubes with a ripple rolling up through them. The same code draws the nav logo, the favicon and the files in `brand/`.
- **Hero** (`buildScene.js`, `Hero.jsx`): a three.js scroll story: real code and loose blocks, built into a three-layer app, shipped to a subdomain, then phones receiving it.
- **Projects**: the LetItSync card with a 3D icon (`LogoTile3D.jsx`) whose wave travels between the cans, real screenshots in a tilting phone, and the drift/sync demo.
- **Team** (`Team.jsx`, `teamScene.js`): photo cards in a see-through panel, with a live network of nodes and sparks around it that reacts to the pointer.
- 3D code loads in its own chunks and pauses when off screen. Everything settles to a still version for visitors who prefer reduced motion.

## Brand files

`brand/` holds the logo as a GIF, MP4 and PNG (dark and light) for profile pictures and social posts. It is not part of the website build.

## Security

- `public/_headers` sends a strict Content-Security-Policy (same-origin files, no arbitrary inline scripts, no `eval`, no framing), HSTS, and the other standard hardening headers. External scripts remain blocked unless the policy explicitly permits their source.
- The homepage build embeds the exact `public/theme.js` source and compiled homepage stylesheet to remove blocking requests. `scripts/prerender.mjs` authorizes each exact source with a SHA-256 CSP hash in `dist/_headers`; tests verify both hashes, font URLs and preload ordering. Never add broad `unsafe-inline` or `unsafe-eval` permissions. Legal pages retain the external bootstrap and stylesheet.
- Team email links are public contact information. Assembling them in the browser does not protect them from scraping.
- `public/.well-known/security.txt` tells researchers how to report a problem.
- Run `npm audit` regularly. Review and test dependency updates before deploying them.

Settings that live in the Cloudflare dashboard, not in this repo:

- For HTTPS redirection confined to the portfolio, create the apex-only redirect in the [post-deployment audit](audit/post-deploy/RESULTS.md). Zone-wide **Always Use HTTPS** also affects other subdomains, so it is outside this change's scope. Keep the existing HSTS header without `includeSubDomains`.
- The October 14 public checks confirmed `301` redirects from apex HTTP and HTTPS www to the HTTPS apex. Recheck after a release or a redirect change; the earlier October 9 HTTP `200` finding is historical.
- DNS → review DMARC reports and verify SPF/DKIM for legitimate senders before moving from `p=none` to `p=quarantine`, then `p=reject`. Enforcement reduces domain spoofing; it does not prevent every kind of impersonation.

## Release checks

`npm run verify` runs static analysis, builds the site and checks the local built pages, asset references, button contrast, security policies, and accidental source/credential exposure. `npm run lint` uses maintained ESLint 10 and React's hook rules for application code, build scripts, tests and the Worker; it rejects warnings. The configured runtime is Node 24; Node 22 requires 22.13 or newer. `npm run preview:production` serves `dist` locally with the deployment headers and real 404 responses. Vite's regular preview does not apply `_headers`.

The build writes uncached `release.json` with the package version, source fingerprint and a complete source revision when available. It uses `STRR_SOURCE_COMMIT`, Cloudflare Workers Builds' `WORKERS_CI_COMMIT_SHA`, GitHub's `GITHUB_SHA`, or Pages' `CF_PAGES_COMMIT_SHA`; otherwise it uses Git only for a clean checkout at the repository root. Missing Git metadata or a dirty local checkout does not invent a commit. The fingerprint hashes the application/public/build-script inputs and root build configuration, without exposing source or credentials. Homepage meta tags identify that same build. Canonical HTML also reports the actual runtime Worker version in `X-STRR-Worker-Version` through Cloudflare's version-metadata binding. Use `STRR_EXPECTED_BUILD=dist` in the live checker to compare identity and main-module bytes; optionally set `STRR_EXPECTED_WORKER_VERSION` to a version confirmed in deployment records. These mechanisms are tested locally and still require deployment before they can identify the live release. See the [latest follow-up](audit/release-hardening-2026-10-14/FOLLOW-UP.md).

The prepared [release verification workflow](.github/workflows/verify.yml) rejects tracked `dist` files, installs from lockfiles, runs `npm run verify`, audits production dependencies, checks browser failures and horizontal scrolling, and enforces three-run mobile performance budgets. It preserves built files and reports for 14 days, uses read-only repository permissions and contains no deploy step. It has not yet run on GitHub. Cloudflare Builds is a separate pipeline: a successful build badge alone does not establish its verification command or make it wait for Actions. See the [release and operations runbook](docs/RELEASE.md) for tracked-file removal, gating and evidence required before sign-off.

The mobile menu uses a native modal dialog, traps keyboard focus, closes on Escape or navigation, and restores focus. If the optional hero animation fails to load or initialize, the page uses a compact static hero. Reduced-motion visitors use that static hero without downloading its scene.

For optional browser audits, install the isolated checker with `npm install --prefix audit/tools --no-save axe-core@4.14.0`, then run `npm run preview:production -- --audit`. The fixture and checker are excluded from `dist`. Add `--fail-scene` to test a missing animation chunk, `--main-thread-scene` to test the compatibility renderer, or `--reduced-motion` to test the JavaScript reduced-motion branch; the latter does not emulate the operating system's CSS media setting. Restart the preview after rebuilding changed deployment headers.

Deploy the existing `strr` Worker with `npm run verify` and `npx wrangler deploy`, using the configuration at the top of this document. Verify the live HTML's `application-version` is `1.0.6`, HTTP redirects to HTTPS, and the live response enforces the CSP and HSTS. Cloudflare dashboard and DNS settings cannot be verified by local build tests. Keep the preceding deployment available for rollback.

The production build prerenders the existing React components for crawlers and JavaScript-disabled browsers; React hydrates that DOM rather than replacing it. Initial demo offsets, theme and motion preferences match the prerender before adopting browser settings. Canonical legal URLs are `/privacy` and `/terms`, matching Workers' extensionless routes. Cloudflare preview addresses receive `noindex`; the apex domain remains indexable. Structured data describes the independent STRR initiative, website, homepage and existing LetItSync application, without incorporation, funding or review claims.

LetItSync's existing badges check `/api/project-status` on load and every 60 seconds while the page is visible. The Worker fetches only `https://letitsync.strr.tech/`, with an 8-second timeout, bounded same-origin HTTPS redirects, a 32 KiB HTML limit and a 30-second shared cache. A successful HTML response with the application title means **website reachable**, not proof that rooms, playback, Supabase or WebSockets work. Errors/challenges/inconclusive checks never claim the app is live. No visitor cookies or IP headers are forwarded; nothing is stored in the browser. This does not modify LetItSync's backend or DNS.

`npm run preview:production` uses the same checker locally. Add `-- --status=offline` or `-- --status=unknown` for deterministic UI checks; add `-- --no-js` to inspect the prerendered fallback without executable scripts. The basic Vite development/preview server has no live-status endpoint and therefore correctly shows unverified status.

## Performance maintenance

Version 1.0.6 keeps prerendered content visible before animation features are ready and falls back to compact layout if the main module or optional feature module fails. The fallback uses native navigation when the app cannot start; the hydrated menu and theme controls remain usable if only the optional engine fails. Reduced-motion changes update the shared hook without reloading. Hero copy now paints immediately while the canvas/scroll story retains its animation. Print media reveals the page and removes the pinned hero space.

Browser regression checks use the isolated, locked `audit/perf-tools` Puppeteer/Lighthouse installation. On a fresh checkout, run `npm ci --prefix audit/perf-tools --ignore-scripts`. `node scripts/check-browser-release.mjs` starts and stops its own compressed preview, checks browser failures and saves three mobile reports under `audit/ci`. Set `CHROME_PATH` for the installed Chrome executable. To run only the five regressions against an existing preview, run `node test/browser-regressions.mjs` with `STRR_TEST_URL`. The checks cover horizontal page scrolling, missing main/animation modules, dynamic reduced motion and fresh-page printing. Root overflow clipping also prevents Firefox's transformed project content from shifting the page sideways. See [the latest readiness remediation](audit/release-hardening-2026-10-14/RESULTS.md).

UI animation features load after hydration through `LazyMotion` and the lightweight `motion/react-m` components; keep animated components on that entry so the full engine stays out of the initial bundle. All three fonts requested during initial layout are preloaded. The latest mobile comparison is in [the 1.0.6 fix verification](audit/fixes-2026-10-14/RESULTS.md); the [mobile startup report](audit/mobile-startup/RESULTS.md) is historical.

The unchanged hero scene runs in a dedicated browser worker through `src/components/heroScene.js` and `heroScene.worker.js`, using OffscreenCanvas where supported. The existing `buildScene.js` renderer is the compatibility fallback. Both paths use the same geometry, shaders, fonts, antialiasing, pixel-ratio cap and frame scheduling; the main thread forwards resize, visibility, theme, progress, pointer and pause commands. GPU waits stay off the main thread in supported browsers. The team scene remains lazy-loaded near its section. Production shader diagnostic queries and duplicate drawing-buffer reallocations are omitted; development retains diagnostics. Hero copy paints immediately; its former text entrance animation was removed in 1.0.6.

The latest three-run median results and remaining limits are in [the 1.0.6 fix verification](audit/fixes-2026-10-14/RESULTS.md). The [1.0.5 report](audit/brand-performance/RESULTS.md) and [1.0.4 report](audit/critical-performance/RESULTS.md) are historical. The sync demo loads its numeric animation engine only when visible, retaining the existing timing, transforms and cleanup. Its controls and prerendered content remain available immediately.

The committed WOFF2 files in `src/fonts` preserve the original Latin glyphs and font families. Newsreader retains optical sizing at weight 400; Inter retains weights 400–600; JetBrains Mono retains 400–500. Their OFL licenses are distributed in `public/font-licenses`. If typography adds another weight, update the ranges in `scripts/optimize-font.py` and regenerate with Python and `fonttools[woff]`. Python is not needed to build or deploy the committed fonts.

`npm run verify` enforces initial-JS, CSS and font-size budgets and checks cancellation and shared GPU cleanup. For saved Lighthouse 13 reports, run `node scripts/check-lighthouse-budget.mjs <mobile-1.json> <mobile-2.json> <mobile-3.json>`. Reports must use the same URL and mobile settings. Timing gates use the median: LCP ≤2500 ms, TBT ≤100 ms and CLS ≤0.1; every sample must have valid metrics. Script/font transfer limits apply to the largest of the three samples. The earlier 1.0.6 median was 2553 ms; the latest [readiness remediation](audit/release-hardening-2026-10-14/RESULTS.md) measured 2912 ms. Both fail the new gate. Do not relax this limit to make a failing release green. Never treat local scores as field Core Web Vitals. `--root=<saved-build>` supports comparison against a preserved build; `--lose-context` deliberately exercises the WebGL fallback locally.

## Search engine setup

Follow the [exact Search Console and brand checklist](audit/brand-performance/SEARCH-CONSOLE.md) to verify `strr.tech`, submit its sitemap, inspect the three canonical pages and monitor brand queries. In Bing Webmaster Tools, verify or import the site, submit the same sitemap and inspect the canonical URLs. These account actions remain manual; technical readiness does not guarantee indexing or rankings. No public identity links or private repositories were added to structured data.

Cloudflare Web Analytics must remain in **Enable with JS Snippet installation** mode, with automatic injection disabled. The HTML Worker inserts the official module beacon once, using the configured public site token and the response CSP nonce, only for `strr.tech` visitors with known non-EU Cloudflare geography. EU and unknown-country requests receive no beacon or analytics CSP permissions; preview hosts are excluded. The Worker permits only the exact beacon script and reporting path, preserving existing hashes, Bot Fight Mode nonces and private, non-cacheable HTML. Keep the static HTML free of unconditional analytics snippets. Manual installation alone does not preserve the dashboard's automatic EU exclusion: the server-side gate is required. After deployment, verify eligible beacon reporting and excluded requests in the browser, and confirm the dashboard still uses manual installation. See [Cloudflare's setup documentation](https://developers.cloudflare.com/web-analytics/get-started/). No dashboard settings were changed by this implementation.
