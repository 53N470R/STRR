import { build } from 'vite'
import { readFile, writeFile, readdir, rm } from 'node:fs/promises'
import { resolve, sep } from 'node:path'
import { pathToFileURL } from 'node:url'
import { createHash } from 'node:crypto'
import { letitsync } from '../src/data.js'
import { statusBootstrapSource } from '../src/statusRequest.js'
import { releaseIdentity, writeReleaseIdentity } from './release-identity.mjs'

const project = process.cwd()
const temporary = resolve(project, 'audit/.ssr')
const identity = await releaseIdentity()
if (!temporary.startsWith(project + sep)) throw new Error('Unsafe temporary build path')
try {
  await build({
    publicDir: false, logLevel: 'error',
    build: { ssr: 'src/entry-server.jsx', outDir: temporary, emptyOutDir: true, rollupOptions: { input: resolve('src/entry-server.jsx') } },
  })
  const { render } = await import(pathToFileURL(resolve(temporary, 'entry-server.js')).href)
  let html = await readFile('dist/index.html', 'utf8')
  // Execute the existing bootstrap before paint without a blocking round trip.
  // Only this exact source is authorized: never unsafe-inline or unsafe-eval.
  const theme = (await readFile('dist/theme.js', 'utf8')).replace(/\r\n/g, '\n').trim()
  const themeHash = createHash('sha256').update(theme).digest('base64')
  html = html.replace('<script src="./theme.js"></script>', `<script>${theme}</script>`)
  // Start the real status request while the app downloads, after font discovery.
  // Hydration reuses this request; the prerendered unknown state remains truthful.
  const statusBootstrap = statusBootstrapSource()
  const statusHash = createHash('sha256').update(statusBootstrap).digest('base64')
  html = html.replace('</body>', `<script id="strr-status-bootstrap">${statusBootstrap}</script>\n</body>`)
  // The complete homepage stylesheet is only ~7.5 KB gzip. Embedding its exact
  // compiled rules removes a measured render-blocking round trip without
  // approximating critical CSS or changing the design. Legal pages keep caching it.
  const stylesheet = html.match(/<link rel="stylesheet"[^>]+href="(\.\/assets\/[^"/]+\.css)"[^>]*>/)
  if (!stylesheet) throw new Error('Homepage stylesheet is missing')
  const css = (await readFile(resolve('dist', stylesheet[1]), 'utf8')).replace(
    /url\((["']?)(?!data:|https?:|\/|#)([^"')]+)\1\)/g,
    (_, quote, url) => `url(${quote}/assets/${url.replace(/^\.\//, '')}${quote})`,
  )
  const styleHash = createHash('sha256').update(css).digest('base64')
  html = html.replace(stylesheet[0], `<style id="strr-styles">${css}</style>`)
  const headers = await readFile('dist/_headers', 'utf8')
  await writeFile('dist/_headers', headers
    .replace("script-src 'self';", `script-src 'self' 'sha256-${themeHash}' 'sha256-${statusHash}';`)
    .replace("style-src 'self';", `style-src 'self' 'sha256-${styleHash}';`))
  html = html.replace('<div id="root"></div>', `<div id="root">${render()}</div>`)
  const schema = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'Organization', '@id': 'https://strr.tech/#organization', name: 'STRR', alternateName: 'STRR.tech', url: 'https://strr.tech/', foundingDate: '2026-09-22', logo: 'https://strr.tech/apple-touch-icon.png', description: 'An independent technology initiative building practical digital products, including the LetItSync audio synchronization web application.' },
      { '@type': 'WebSite', '@id': 'https://strr.tech/#website', name: 'STRR', alternateName: ['STRR.tech', 'STRR tech', 'strr.tech'], url: 'https://strr.tech/', inLanguage: 'en', publisher: { '@id': 'https://strr.tech/#organization' } },
      { '@type': 'WebPage', '@id': 'https://strr.tech/#webpage', url: 'https://strr.tech/', name: html.match(/<title>([^<]+)<\/title>/)[1], inLanguage: 'en', isPartOf: { '@id': 'https://strr.tech/#website' }, publisher: { '@id': 'https://strr.tech/#organization' }, mainEntity: { '@id': 'https://strr.tech/#organization' }, about: [{ '@id': 'https://strr.tech/#organization' }, { '@id': letitsync.url + '/#application' }] },
      { '@type': 'WebApplication', '@id': letitsync.url + '/#application', name: letitsync.name, url: letitsync.url, description: letitsync.blurb, applicationCategory: 'MultimediaApplication', operatingSystem: 'Web browser', creator: { '@id': 'https://strr.tech/#organization' }, screenshot: 'https://strr.tech/projects/letitsync-light.webp' },
    ],
  }
  const assets = await readdir('dist/assets')
  // Prerendered project details also request the monospace font on initial layout.
  // Discover all three used fonts here instead of chaining that request off CSS.
  const fonts = ['inter-latin-400-600-', 'newsreader-latin-400-opsz-', 'jetbrains-mono-latin-400-500-'].map(prefix => assets.find(name => name.startsWith(prefix) && name.endsWith('.woff2')))
  if (fonts.some(font => !font)) throw new Error('Critical font preload is missing')
  const preloads = fonts.map(font => `<link rel="preload" href="/assets/${font}" as="font" type="font/woff2" crossorigin fetchpriority="high">`).join('\n')
  html = html.replace('<script type="module"', preloads + '\n<script type="module"')
  // Prerendered text can paint independently; don't let the app download compete
  // at High priority with the fonts required for its original typography.
  html = html.replace('<script type="module"', '<script type="module" fetchpriority="low"')
  html = html.replace('</head>', `<script type="application/ld+json">${JSON.stringify(schema).replace(/</g, '\\u003c')}</script>\n</head>`)
  await writeFile('dist/index.html', html)
  await writeReleaseIdentity(identity)
  console.log('Prerendered original STRR components; added structured data and critical font preloads.')
} finally { await rm(temporary, { recursive: true, force: true }) }
