# strr.tech

The home page for STRR: a small team building apps and prototypes, each on its own subdomain of strr.tech.

## Deploy on Cloudflare Pages

Connect this GitHub repo in Cloudflare (Workers & Pages → Create → Pages → Connect to Git), then use:

| Setting | Value |
|---|---|
| Framework preset | None (or Vite) |
| Build command | `npm run build` |
| Build output directory | `dist` |
| Node version | picked up from `.node-version` (22) |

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
npm install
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
