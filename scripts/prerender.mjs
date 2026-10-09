import { build } from 'vite'
import { readFile, writeFile, readdir, rm } from 'node:fs/promises'
import { resolve, sep } from 'node:path'
import { pathToFileURL } from 'node:url'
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
  html = html.replace('<div id="root"></div>', `<div id="root">${render()}</div>`)
  const schema = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'Organization', '@id': 'https://strr.tech/#organization', name: 'STRR', url: 'https://strr.tech/', foundingDate: '2026-09-22', logo: 'https://strr.tech/apple-touch-icon.png', description: 'A small team building apps and prototypes, each on its own subdomain of strr.tech.' },
      { '@type': 'WebSite', '@id': 'https://strr.tech/#website', name: 'STRR', url: 'https://strr.tech/', inLanguage: 'en', publisher: { '@id': 'https://strr.tech/#organization' } },
      { '@type': 'WebApplication', '@id': letitsync.url + '/#application', name: letitsync.name, url: letitsync.url, description: letitsync.blurb, applicationCategory: 'MultimediaApplication', operatingSystem: 'Web browser', creator: { '@id': 'https://strr.tech/#organization' }, screenshot: 'https://strr.tech/projects/letitsync-light.webp' },
    ],
  }
  const assets = await readdir('dist/assets')
  const fonts = ['newsreader-latin-opsz-normal-', 'inter-latin-wght-normal-'].map(prefix => assets.find(name => name.startsWith(prefix) && name.endsWith('.woff2')))
  if (fonts.some(font => !font)) throw new Error('Critical font preload is missing')
  const head = fonts.map(font => `<link rel="preload" href="/assets/${font}" as="font" type="font/woff2" crossorigin>`).join('\n') + '\n' + `<script type="application/ld+json">${JSON.stringify(schema).replace(/</g, '\\u003c')}</script>`
  html = html.replace('</head>', head + '\n</head>')
  await writeFile('dist/index.html', html)
  console.log('Prerendered original STRR components; added structured data and critical font preloads.')
} finally { await rm(temporary, { recursive: true, force: true }) }
