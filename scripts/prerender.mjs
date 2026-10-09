import { build } from 'vite'
import { readFile, writeFile, readdir, rm } from 'node:fs/promises'
import { resolve, sep } from 'node:path'
import { pathToFileURL } from 'node:url'
import { createHash } from 'node:crypto'
import { letitsync } from '../src/data.js'

const project = process.cwd()
const temporary = resolve(project, 'audit/.ssr')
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
  const headers = await readFile('dist/_headers', 'utf8')
  await writeFile('dist/_headers', headers.replace("script-src 'self';", `script-src 'self' 'sha256-${themeHash}';`))
  html = html.replace('<div id="root"></div>', `<div id="root">${render()}</div>`)
  const schema = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'Organization', '@id': 'https://strr.tech/#organization', name: 'STRR', url: 'https://strr.tech/', foundingDate: '2026-09-22', logo: 'https://strr.tech/apple-touch-icon.png', description: 'An independent technology initiative building practical digital products.' },
      { '@type': 'WebSite', '@id': 'https://strr.tech/#website', name: 'STRR', url: 'https://strr.tech/', inLanguage: 'en', publisher: { '@id': 'https://strr.tech/#organization' } },
      { '@type': 'WebPage', '@id': 'https://strr.tech/#webpage', url: 'https://strr.tech/', name: 'STRR · Code in. Subdomain out.', inLanguage: 'en', isPartOf: { '@id': 'https://strr.tech/#website' }, about: [{ '@id': 'https://strr.tech/#organization' }, { '@id': letitsync.url + '/#application' }] },
      { '@type': 'WebApplication', '@id': letitsync.url + '/#application', name: letitsync.name, url: letitsync.url, description: letitsync.blurb, applicationCategory: 'MultimediaApplication', operatingSystem: 'Web browser', creator: { '@id': 'https://strr.tech/#organization' }, screenshot: 'https://strr.tech/projects/letitsync-light.webp' },
    ],
  }
  const assets = await readdir('dist/assets')
  const fonts = ['newsreader-latin-400-opsz-', 'inter-latin-400-600-'].map(prefix => assets.find(name => name.startsWith(prefix) && name.endsWith('.woff2')))
  if (fonts.some(font => !font)) throw new Error('Critical font preload is missing')
  const head = fonts.map(font => `<link rel="preload" href="/assets/${font}" as="font" type="font/woff2" crossorigin>`).join('\n') + '\n' + `<script type="application/ld+json">${JSON.stringify(schema).replace(/</g, '\\u003c')}</script>`
  html = html.replace('</head>', head + '\n</head>')
  await writeFile('dist/index.html', html)
  console.log('Prerendered original STRR components; added structured data and critical font preloads.')
} finally { await rm(temporary, { recursive: true, force: true }) }
