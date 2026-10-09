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

`wrangler.json` bundles the existing availability checker and uploads `dist` as static assets. The Worker runs first only for `/api/project-status`; the static asset service handles the remaining pages, headers, redirects, and real 404 responses. `.assetsignore` prevents the server entry point and Pages routing configuration from being served as public files. Existing Cloudflare domain routes and zone redirects remain managed in the dashboard.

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

- React + Vite, Motion (`motion/react`) for UI motion, Lenis for smooth scrolling, Phosphor icons. Fonts are bundled, so the site makes no third-party requests.
- **Logo** (`src/components/logoStack.js`): three layers of cubes with a ripple rolling up through them. The same code draws the nav logo, the favicon and the files in `brand/`.
- **Hero** (`buildScene.js`, `Hero.jsx`): a three.js scroll story: real code and loose blocks, built into a three-layer app, shipped to a subdomain, then phones receiving it.
- **Projects**: the LetItSync card with a 3D icon (`LogoTile3D.jsx`) whose wave travels between the cans, real screenshots in a tilting phone, and the drift/sync demo.
- **Team** (`Team.jsx`, `teamScene.js`): photo cards in a see-through panel, with a live network of nodes and sparks around it that reacts to the pointer.
- 3D code loads in its own chunks and pauses when off screen. Everything settles to a still version for visitors who prefer reduced motion.

## Brand files

`brand/` holds the logo as a GIF, MP4 and PNG (dark and light) for profile pictures and social posts. It is not part of the website build.

## Security

- `public/_headers` sends a strict Content-Security-Policy (only files from strr.tech may load; no inline scripts, no `eval`, no framing), HSTS, and the other standard hardening headers. If you ever add something from another domain (analytics, an embed, a font CDN), it will be blocked until you add that domain to the policy there.
- No inline scripts: the theme switch lives in `public/theme.js` for that reason. Keep it that way.
- Team email links are public contact information. Assembling them in the browser does not protect them from scraping.
- `public/.well-known/security.txt` tells researchers how to report a problem.
- Run `npm audit` regularly. Review and test dependency updates before deploying them.

Settings that live in the Cloudflare dashboard, not in this repo:

- SSL/TLS → Edge Certificates → turn on **Always Use HTTPS** (and HSTS there if you want it for all subdomains).
- DNS → review DMARC reports and verify SPF/DKIM for legitimate senders before moving from `p=none` to `p=quarantine`, then `p=reject`. Enforcement reduces domain spoofing; it does not prevent every kind of impersonation.

## Release checks

`npm run verify` builds the site and checks deployed pages, asset references, button contrast, security policies, and accidental source/credential exposure. `npm run preview:production` serves `dist` locally with the deployment headers and real 404 responses. Vite's regular preview does not apply `_headers`.

The mobile menu uses a native modal dialog, traps keyboard focus, closes on Escape or navigation, and restores focus. If the optional hero animation fails to load or initialize, the page uses a compact static hero. Reduced-motion visitors use that static hero without downloading its scene.

For optional browser audits, install the isolated checker with `npm install --prefix audit/tools --no-save axe-core@4.14.0`, then run `npm run preview:production -- --audit`. The fixture and checker are excluded from `dist`. Add `--fail-scene` to test a missing animation chunk or `--reduced-motion` to test the JavaScript reduced-motion branch; the latter does not emulate the operating system's CSS media setting.

Deploy through Cloudflare Pages Git integration (build `npm run verify`, output `dist`, Node 24), or Wrangler Pages upload. Direct Upload projects also support dashboard ZIP uploads of this prebuilt `_worker.js`; Git-integrated projects use Git or Wrangler. Include `_worker.js` and `_routes.json` so the live-status function is deployed. Verify the live HTML's `application-version` is `1.0.2`, HTTP redirects to HTTPS, and the live response enforces the CSP and HSTS. Cloudflare dashboard and DNS settings cannot be verified by local build tests. Keep the preceding deployment available for rollback.

The production build prerenders the existing React components for crawlers and JavaScript-disabled browsers; the browser retains the original client rendering and animations. Canonical legal URLs are `/privacy` and `/terms`, matching Pages' extensionless routes. Pages aliases receive `noindex`; the apex domain remains indexable. Structured data describes only the existing organization, website and LetItSync application.

LetItSync's existing badges check `/api/project-status` on load and every 60 seconds while the page is visible. The Pages Worker fetches only `https://letitsync.strr.tech/`, with an 8-second timeout, bounded same-origin HTTPS redirects, a 32 KiB HTML limit and a 30-second shared cache. A successful HTML response with the application title means **website reachable**, not proof that rooms, playback, Supabase or WebSockets work. Errors/challenges/inconclusive checks never claim the app is live. No visitor cookies or IP headers are forwarded; nothing is stored in the browser. This does not modify LetItSync's backend or DNS.

`npm run preview:production` uses the same checker locally. Add `-- --status=offline` or `-- --status=unknown` for deterministic UI checks; add `-- --no-js` to inspect the prerendered fallback without executable scripts. The basic Vite development/preview server has no live-status endpoint and therefore correctly shows unverified status.
