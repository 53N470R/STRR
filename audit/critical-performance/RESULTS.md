# STRR 1.0.4 — Lighthouse blocking fixes

Verified locally on 9 October 2026. No push, deployment, Cloudflare setting change or LetItSync modification was performed. Live HTML was still version 1.0.2 when inspected. The saved local before build was 1.0.3; public report scores are not substituted for this comparable baseline.

## Public reports inspected

- [GTmetrix supplied report](https://gtmetrix.com/reports/strr.tech/w46iOrfl/): Performance 99%, Structure 97%, LCP 808 ms, TBT 31 ms, CLS 0; Seattle, Chrome 154 / Lighthouse 12.6.1. Fully loaded 895 ms, 663 KB, 17 requests. Summary saved in `gtmetrix.txt`.
- [PageSpeed supplied report](https://pagespeed.web.dev/analysis/https-strr-tech/otbcy6elw3): mobile 46, FCP 2.6 s, LCP 4.2 s, TBT 2,180 ms; desktop 57, FCP 0.5 s, LCP 1.3 s, TBT 8,110 ms. Both: accessibility 100, Best Practices 92, SEO 100, CLS 0. Chrome 153 / Lighthouse 13.5.0; mobile Moto G Power / Slow 4G. Expanded results saved in `pagespeed-{mobile,desktop}.txt`.
- PageSpeed classified 33.6 s mobile / 28.2 s desktop as **Other** main-thread work. It listed long tasks in the main and scene chunks, but those labels do not identify the responsible functions. There is **No Data** from CrUX; no field INP or 75th-percentile Core Web Vitals claim is possible.

The test environments and Lighthouse versions differ. A live local Chrome probe did not reproduce the remote 31–38 seconds of total main-thread work. Local CPU samples nevertheless identify substantial GPU-driver waits, and forcing the same software graphics backend before/after reproduces high startup blocking. These findings support an implementation fix, not a claim that either public tool is wrong or every remote long task has been attributed.

## Causes and changes

1. **GPU waits on the main thread.** Source-mapped CPU samples showed 223 ms in Three's first-use shader diagnostics, approximately 140 ms in drawing-buffer sizing, then remaining uniform enumeration (90 ms) and anisotropy capability queries (43 ms) after removing diagnostic queries. React work in the latter profile was approximately 30 ms. Script parsing was small; ongoing animation callbacks were not the dominant local blocking source. See `cpu-profile-0.trace.json`, `gpu-cpu-profile-0.trace.json` and `gpu-cpu-attribution.json`.
2. **OffscreenCanvas renderer.** `heroScene.js` and `heroScene.worker.js` run the same `buildScene.js` scene in a dedicated browser worker. Fonts, shaders, textures, geometry, DPR cap, antialiasing and timing are retained. The main thread forwards resize, visibility, theme, pointer, focus, progress and pause commands. Unsupported workers/OffscreenCanvas use the existing main-thread renderer. Initialization cancellation, termination, context loss and load failure retain the existing fallback.
3. **Redundant GPU work.** `createSceneResize` avoids initial duplicate ResizeObserver allocations and updates size/DPR together. Both scenes retain shader diagnostic checks in development, omitting their synchronous queries in production. Required buffer and shader-uniform waits still occur in the worker; no graphics feature was disabled.
4. **DOM replacement and duplicate initialization.** React now hydrates the prerender rather than replacing it. The synchronization demo adopts its server-generated offsets; theme and motion preferences match the initial HTML. Normalizing the hydration motion preference to a boolean prevents `null` → `false` from restarting the hero.
5. **JS-gated text and a blocking theme request.** The original hero text entrance uses CSS with identical transforms, easing, durations and stagger. The existing theme bootstrap runs before paint with an exact SHA-256 CSP authorization generated at build time. Arbitrary inline scripts and `eval` remain prohibited.

No application dependencies were added or upgraded. Main-thread startup no longer downloads/parses Three in supported browsers. Its approximately 140 KB gzip worker bundle is still required: total computation and scene bytes have not vanished. The lazy team renderer can load a second Three bundle on the main thread later; this is a network/memory tradeoff for isolating hero driver waits.

## Comparable medians — three runs per build and preset

The repository includes this report and the compact median summary. Raw Lighthouse reports, traces, profiles, screenshots and comparison snapshots remain in the local audit folder and are excluded from the release commit.

Chrome 151 / Lighthouse 13.5.0, compressed production preview, fresh browser storage, identical `--use-angle=swiftshader` WebGL backend. Standard simulated mobile Slow 4G / 4× CPU; desktop preset. No audit injection, forced static mode, disabled animation or fixture status in the measurements. Reports and raw traces are `before-{mobile,desktop}-{1,2,3}` and `after-{mobile,desktop}-{1,2,3}`; `median-results.json` is reproducible with `summarize-results.mjs`.

| Median | Mobile before | Mobile after | Desktop before | Desktop after |
|---|---:|---:|---:|---:|
| Performance | 62 | 93 | 95 | 100 |
| FCP | 2.211 s | 2.076 s | 0.533 s | 0.473 s |
| LCP | 3.966 s | 2.949 s | 0.817 s | 0.625 s |
| TBT | 1,110 ms | 37 ms | 179 ms | 0 ms |
| CLS | 0 | 0 | 0 | 0 |
| Accessibility / Best Practices / SEO | 100 / 100 / 100 | 100 / 100 / 100 | 100 / 100 / 100 | 100 / 100 / 100 |

Mobile final TBT runs: 37, 44, 32 ms; desktop: 0, 0, 0 ms. All six final reports pass the existing saved-report budgets and contain no console errors or Inspector Issues. Lighthouse's script resource summary does not include all worker bytes; `median-results.json` also records actual worker/fallback asset sizes.

The `stale-preview-headers-after-*` reports are **invalid release measurements**, excluded from all medians: the preview had cached pre-build CSP headers while serving new inline-theme HTML. Restarting it fixed the fixture; `verify-csp.mjs` checks exact HTML/header hashes against both preview and actual local Workers runtime. Mobile LCP remains above the 2.5 s goal. Its remaining simulated delay includes critical JS/font loading; further bundle changes must preserve navigation layout animations and interactions.

## Verification and scope

- Production build succeeded; **30 tests passed**, retaining the existing tests and adding hydration-offset, resize, CSP hash and worker lifecycle/command coverage. Changed non-JSX scripts passed syntax checks; JSX compiled through Vite. No separate lint/typecheck command exists.
- Wrangler 4.149.0 deployment **dry run** succeeded. The actual local Workers runtime passed **24** HTTP, routing, cache, protected-file, redirect and security checks. Its `/api/project-status` and the public endpoint both returned `200` / `online`; the handler is byte-identical to the baseline. This confirms website reachability, not playback functionality.
- Layout, content, dimensions, fonts, weights and colors matched the saved baseline at 320, 375, 768, 1024 and 1440 px. `desktop-layout.json`, `responsive-layout.json` and screenshots preserve the evidence. Axe found zero violations at those widths and in dark, reduced-motion, compatibility and context-loss checks. Dark theme persisted through a reload with successful hydration.
- Worker animation pause/resume, scroll-story progression, sync/drift controls, team navigation, native mobile dialog, both keyboard trap boundaries, Escape and focus restoration were exercised. Real `WEBGL_lose_context` in the worker produced the existing static fallback; no-JavaScript content and missing-scene behavior also worked. Fixtures are excluded from deployment.
- In final mobile trace 2, main-thread RAF callbacks had p95 0.182 ms / max 3.877 ms; the dedicated worker had 166 callbacks, p95 0.933 ms / max 1.948 ms. This is local trace evidence, not a physical-device FPS or GPU guarantee.
- Best Practices 92 in the public report comes from a Cloudflare-injected analytics beacon blocked by the intentional same-origin CSP. It is absent locally. Resolving that injection requires a Cloudflare setting change, outside this request; CSP was not opened to the third-party script. Public HTTP also still returned 200 rather than an HTTPS redirect. Remote scores must be retested after a separately authorized release. Safari/physical mobile devices and OS-level reduced-motion emulation were not tested.

Changed application files are listed in `changed-source-files.json`; implementation details are in `source-review.diff`. Supporting changes are in `scripts/prerender.mjs`, preview/audit fixtures, production/performance/SEO tests, release version metadata, `.gitignore` and `README.md`. This downloaded checkout has no `.git`, so source comparison used the captured before files rather than a Git diff.
