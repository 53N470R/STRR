# STRR release hardening

Goal: resolve demonstrated repository release gaps and record the evidence still required for production sign-off.
Architecture: retain the existing React/Vite site and Cloudflare Worker; add read-only CI checks and stricter saved-report gates.
Tech stack: Node 24, GitHub Actions, existing Lighthouse/Puppeteer tooling.
Spec: the user's readiness findings and existing audit/fixes-2026-10-14/RESULTS.md.
Global constraints: preserve visuals, CSP, privacy geography rules and public facts. Do not deploy to Cloudflare. This downloaded workspace has no Git metadata; remote tracked-file removal and CI execution need a published revision.
Review focus: checks must fail on invalid reports, slow loading and tracked build output; documented procedures must not claim completed account checks.

- [x] Add a source-only GitHub workflow: reject tracked dist, clean install, build/tests, browser regressions and three mobile Lighthouse runs. Archive reports even on failure. No deployment credentials or deploy step.
- [x] Set LCP 2500 ms, TBT 100 ms and CLS 0.1 gates; evaluate medians from three matching mobile reports. Exercise passing, failing and malformed inputs.
- [x] Investigate font request priority with one bounded comparison; retain only a supported improvement without changing typography. Experiment did not help and was reverted.
- [x] Correct stale README descriptions and security.txt host scope. Add release, monitoring, analytics/device verification and rollback procedures, preserving unverified status.
- [x] Verify changes and produce a finding-by-finding disposition with GitHub build evidence and exact remaining release limits.

Ruling: verify the exact remote source separately, rather than inferring old-commit coverage from the candidate — all 91 runtime/config/public/test blobs matched and clean install/build/48 tests pass.
Ruling: extend compatibility to Firefox using existing bundled Playwright — it exposed real horizontal overflow. Root clipping was proven in a diagnostic before changing CSS; four width cases now pass along with motion/failure/print cases.
Final candidate: build/53 tests and five Chrome browser regressions pass; eight Firefox cases pass. Strict LCP gate correctly fails with final three-run median 2912.365 ms. Do not mark production sign-off complete or publish/deploy a failing candidate.

Remote evidence: main 6f1ddcf14e275716d7abee0dfdaa00dbade272af has 29 tracked dist blobs, no .github workflow and no Actions runs; Workers Builds: strr succeeded for version 9088a807-44fe-42ab-b09e-78275b1cc00b. This proves a successful build check, not its internal test command or logs.
