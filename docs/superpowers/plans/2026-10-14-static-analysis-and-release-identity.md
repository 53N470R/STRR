# Static analysis and release identity

Goal: implement the new tooling and deployment-identity findings from the user's pasted request, preserve verified fixes, and keep outstanding operational evidence explicit.
Design: use maintained ESLint with native JSX references and React's hook rules; extend the existing prerender build with safe commit metadata and an independent source fingerprint. No runtime endpoint or production credential is added.
Constraints: no Cloudflare deployment; no invented team facts or authority claims; keep strict performance limits. The downloaded workspace has no Git metadata.

- [x] Add supported development-only lint tooling and integrate lint into npm run verify. Fix real reports; scope browser globals and intentional empty catches correctly.
- [x] Add validated CI/Git source revision and deterministic source-input fingerprint to release.json and HTML metadata. Reject invalid revisions. Ensure metadata is not cached across releases. Test source-change/mismatch detection.
- [x] Extend live checks to verify release metadata against the tested build and document deployment ID/account evidence limitations. Added actual runtime version header through the documented binding.
- [x] Investigate measured mobile LCP with preserved comparison inputs; retain only evidence-supported changes that preserve presentation. Static Inter increased total bytes; lazy Lenis worsened LCP; off-screen containment reduced CPU work but failed Firefox/anchor checks. All discarded. LCP remains open.
- [x] Run relevant checks, review changes, and update the disposition for all 17 findings. Preserve earlier successful tests; do not claim hosted CI or unavailable account/device checks passed.

Final retained code: lint/build/57 tests, five Chrome regressions, eight Firefox audit cases, native Worker identity/CSP/geography integration and Wrangler dry-run pass. GitHub main is still 6f1ddcf; branch protected=false and rulesets=[] confirm the release gate is not configured remotely. No publication/deployment/account mutation occurred.
