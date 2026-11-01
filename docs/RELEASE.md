# Release and operations evidence

This is a procedure, not evidence that the production account or devices have been checked. The October 14 candidate is 1.0.6. Local verification passes, but its latest mobile LCP median is 3.064 s (earlier retained-build sample set: 2.913 s) and fails the strict 2.5 s gate. Keep that failure visible until a measured improvement meets the limit.

## Source-only releases

The October 14 downloaded workspace has no `.git` directory. GitHub main `6f1ddcf14e275716d7abee0dfdaa00dbade272af` contains 29 obsolete `dist` blobs; `.gitignore` does not untrack existing files. In a real Git checkout, review `git status --short`, then run:

```sh
git rm -r --cached dist
git diff --cached --stat
```

Commit those index removals with the prepared source changes. Keep the local build for testing; never copy the obsolete committed build into a deployment. The workflow rejects tracked `dist` before building.

For the exact release SHA, require a successful **Release verification / verify** check and preserve its evidence artifact. The prepared workflow has no deployment step. Configure a repository rule requiring this check before merging to main and confirm bypass privileges. Cloudflare's Git integration can deploy a main push independently of GitHub Actions; requiring checks on a PR does not delay an unchecked direct push. Retain `npm run verify` as the Cloudflare build command, inspect its complete build log, and record the source SHA, command, test count, Worker version ID and deployment time. Changes to that account's release policy require account access and review.

## Release check

1. In a clean checkout run `npm ci`, `npm run verify`, `npm audit --omit=dev --audit-level=high` and `npm ci --prefix audit/perf-tools --ignore-scripts`. Verification includes `npm run lint` (ESLint/React hook checks). Use Node 24, or supported Node 22.13+.
2. Set `CHROME_PATH` to installed Chrome and run `node scripts/check-browser-release.mjs`. It starts its own compressed preview with deterministic online status, runs five regressions and saves three Lighthouse reports plus their browser/profile details. Require the strict median gates to pass. This fixture excludes real CDN, bot challenges and analytics.
3. Before an authorized deployment, save the current Worker version, its source SHA and asset build; confirm the rollback target is retained and compatible. `npx wrangler deployments list --name strr` is read-only. Do not deploy as part of an audit.
4. After deployment, run `STRR_EXPECTED_VERSION=1.0.6 STRR_EXPECTED_BUILD=dist node scripts/check-live-release.mjs` (PowerShell: set `$env:STRR_EXPECTED_VERSION='1.0.6'` and `$env:STRR_EXPECTED_BUILD='dist'` before running Node). This compares uncached release metadata, homepage source fingerprint/revision, module URL and actual main-module bytes to the tested build. Record `X-STRR-Worker-Version` and compare it with the hosting deployment record; set `STRR_EXPECTED_WORKER_VERSION` to enforce that exact version. A version string alone cannot prove an identical build. Confirm redirects, nonce/CSP/HSTS, legal URLs, real 404 and status API, then take fresh live mobile measurements. For a staging rollback drill, set `STRR_RELEASE_ORIGIN` to its HTTPS origin; preview noindex is allowed there.

Workers Builds supplies the source SHA automatically; GitHub Actions supplies the tested SHA. A manual build outside a clean Git checkout records a null source revision, while retaining its source fingerprint. Use the exact verified CI artifact for release comparison. The fingerprint covers selected source/build inputs, not an authenticated attestation or a complete Git tree. The source ID, fingerprint, asset comparison and Worker version record are complementary evidence. [Cloudflare build variables](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/) and [runtime version metadata](https://developers.cloudflare.com/workers/runtime-apis/bindings/version-metadata/) document those platform inputs.

## Account, analytics and compatibility sign-off

Record evidence with a time, owner, release SHA/Worker version and result:

| Check | Required evidence |
|---|---|
| Cloudflare | Build/deploy command and source SHA, production routes, Bot Fight Mode behavior, manual Web Analytics snippet installation with automatic injection disabled, asset cache rules. Public header/redirect evidence is in the readiness audit; account settings remain separate. |
| Analytics exclusions | Genuine EU edge visit: no beacon request/report or analytics CSP permission. Genuine eligible non-EU visit: one beacon, successful report, matching event/time in Web Analytics. Native Worker tests cover unknown geography; spoofing `CF-IPCountry` in a client request does not verify the real edge gate. |
| Browser support | Safari on iPhone/macOS, Firefox, physical Android Chrome and iOS Safari: first load/reload, both themes, keyboard/menu, scroll story, scene fallback, reduced motion, sync controls, orientation and legal navigation. Record device/browser versions and errors. Headless Chromium viewport emulation is not physical-device coverage. |
| Contact and content | Deliver test mail to published contacts under owner control. Preserve Kushal's current card, including its role and empty public links, as explicitly requested by the owner. |

## Monitoring and alert delivery

Assign an operations owner and an approved alert recipient. Configure an external monitor for the homepage and legal URLs from at least two regions, with a one-minute interval, a 15-second timeout and an alert after three consecutive failures. Include HTTP status, expected STRR content and TLS expiry, rather than counting a challenge page as healthy. Keep a separate status-API monitor: its `unknown`/`offline` state describes LetItSync reachability, not the portfolio's uptime.

Enable Worker exception/error monitoring and notifications in the hosting account, using a documented threshold relative to normal traffic. Demonstrate alert delivery with a controlled monitor fixture or staging fault, confirm recovery notification and record who responded. A script, configured notification destination or green uptime screenshot alone does not prove alert delivery. No monitor, notification recipient or recurring task was created by this repository change.

## Rollback drill

Use a staging Worker and hostname with the same asset/routing policy for the drill. Record stable version A and candidate version B, deploy B, roll back to the explicit recorded A, then repeat the live smoke/browser checks against that staging hostname and confirm A's assets and metadata return. Measure recovery time and save the deployment log. This has not been demonstrated yet.

For an authorized production incident, first stop the release source from immediately redeploying the bad revision. Select the recorded known-good version under **Workers & Pages → strr → Deployments → Rollback**, or use `npx wrangler rollback <KNOWN_GOOD_VERSION_ID> --name strr`. Confirm the explicit version ID before the mutation. Run the smoke check with that version's expected metadata and recheck key browser interactions. Reconcile GitHub main and the release pipeline before resuming deployments.

[Cloudflare's rollback documentation](https://developers.cloudflare.com/workers/versions-and-deployments/rollbacks/) explains that rollback replaces the active deployment and does not restore external resources or dashboard/DNS changes. Version retention and binding compatibility must be checked before relying on a rollback target.

## Content and search follow-up

The existing page contains prerendered product details and application structured data. Additional product-specific pages, documentation and genuine public references may improve discovery, but missing references are not a technical release failure. Use approved product facts and real authority links; do not create unsupported reviews, affiliations, team roles or contact information. Follow the existing Search Console checklist and evaluate actual indexing/query data separately from Lighthouse's SEO score.
