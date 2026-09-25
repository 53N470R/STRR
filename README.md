# strr.tech (v4)

v4 replaces the ridge hero with a scroll story built from software parts: real LetItSync code panels and loose modules, built into a three-layer app (player, sync engine, server), shipped to letitsync.strr.tech, then synced across four phones. Scene: `src/components/buildScene.js`; story steps and captions: `src/components/Hero.jsx`.

The home page for STRR. Projects live on subdomains (for example `letitsync.strr.tech`); this site lists them.

## Edit

Almost everything you'll want to change is in `src/data.js`:

- `projects`: add a row per project (name, host, url, blurb, status `live` or `building`, optional logo in `public/projects/`).
- `CONTACT_EMAIL`: set it to show a Contact section and nav link.
- `LAST_UPDATED`: shown in the footer.

Privacy and terms are plain HTML in `privacy.html` and `terms.html`.

## Run and build

```bash
npm install
npm run dev
```

```bash
npm run build
```

`npm run build` writes a fully static site to `dist/`. Upload the **contents** of `dist/` (not the folder itself) to the web root of your host (`public_html`, `htdocs` or similar). Asset paths are relative, so it also works from a subfolder.

## How it's built

- Design tokens follow `DESIGN.md` (in the LetItSync folder): cream canvas, Newsreader serif headlines, Inter body, coral accent, dark product cards, 8/12/16 px radii. Button fills use the darker coral so white labels pass WCAG AA.
- React + Vite, Motion (`motion/react`) for all UI motion, Lenis for smooth scrolling, Phosphor icons.
- Hero card: a three.js scene (`src/components/ridges.js`) of ridgelines that react to the pointer. Loaded in its own chunk, paused off screen, still frame under reduced motion.
- About: the paragraph brightens word by word as you scroll (`Manifesto.jsx`).
- Projects: LetItSync card with real screenshots (`public/projects/`, light and dark), a phone that tilts toward the pointer, and a live sync demo.
- How we work: a sticky panel that changes with the step in the middle of the screen (`Process.jsx`). Edit steps in `src/data.js`.
- Everything collapses to static under `prefers-reduced-motion`. Fonts are bundled, so the site makes no third-party requests.
- Previous version: git tag `v1-hover-logo`.