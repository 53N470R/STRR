import { readFile, readdir, mkdir, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { performance } from 'node:perf_hooks'

const output = 'audit/post-deploy'
await mkdir(output, { recursive: true })
const hash = value => createHash('sha256').update(value).digest('hex')
const headerNames = ['content-type', 'content-encoding', 'content-length', 'cache-control', 'cf-cache-status', 'age', 'etag', 'vary', 'server', 'cf-ray', 'server-timing', 'content-security-policy', 'strict-transport-security', 'x-frame-options', 'x-content-type-options', 'referrer-policy', 'permissions-policy', 'cross-origin-opener-policy', 'x-robots-tag', 'access-control-allow-origin', 'allow', 'location']
async function inspect(url, { method = 'GET', googlebot = false } = {}) {
  const start = performance.now()
  try {
    const response = await fetch(url, { method, redirect: 'manual', headers: { 'User-Agent': googlebot ? 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)' : 'Mozilla/5.0 STRR-production-audit', 'Accept-Encoding': 'gzip, br' }, signal: AbortSignal.timeout(20000) })
    const ttfbMs = performance.now() - start
    const bytes = Buffer.from(await response.arrayBuffer())
    return { url, method, googlebot, status: response.status, ttfbMs: Math.round(ttfbMs), totalMs: Math.round(performance.now() - start), headers: Object.fromEntries(headerNames.map(name => [name, response.headers.get(name)]).filter(([, value]) => value !== null)), bytes: bytes.length, sha256: hash(bytes), body: bytes }
  } catch (error) { return { url, method, error: String(error) } }
}
const withoutBody = ({ body, ...result }) => result
const home = await inspect('https://strr.tech/')
if (home.status !== 200) throw new Error(`Homepage response ${home.status}: ${home.error || ''}`)
const html = home.body.toString(), local = await readFile('dist/index.html', 'utf8')
await writeFile(output + '/live-home.html', html)
const inlineCSS = value => value.match(/<style id="strr-styles">([\s\S]*?)<\/style>/)?.[1]
const inlineTheme = value => value.match(/<script>([\s\S]*?)<\/script>/)?.[1]
const jsonLD = value => JSON.parse(value.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1] || '{}')
const css = inlineCSS(html), theme = inlineTheme(html), csp = home.headers['content-security-policy'] || ''
const cspHash = value => value ? `'sha256-${createHash('sha256').update(value).digest('base64')}'` : ''
const deployment = { version: html.match(/name="application-version" content="([^"]+)/)?.[1], title: html.match(/<title>([^<]+)<\/title>/)?.[1], canonical: html.match(/rel="canonical" href="([^"]+)/)?.[1], embeddedCSSMatches: css === inlineCSS(local), embeddedThemeMatches: theme === inlineTheme(local), cssHashAuthorized: !!css && csp.includes(cspHash(css)), themeHashAuthorized: !!theme && csp.includes(cspHash(theme)), schemaMatches: JSON.stringify(jsonLD(html)) === JSON.stringify(jsonLD(local)), schema: jsonLD(html), scripts: [...html.matchAll(/<script([^>]*)>/g)].map(match => match[1].trim()), noindex: /<meta[^>]+(?:name|property)="robots"[^>]+noindex/i.test(html) || /noindex/i.test(home.headers['x-robots-tag'] || ''), mainSections: ['hero-title', 'about', 'projects', 'team'].map(id => ({ id, present: html.includes(`id="${id}"`) })) }
const assetNames = await readdir('dist/assets')
const assets = []
for (const name of assetNames) {
  const result = await inspect('https://strr.tech/assets/' + name)
  const expected = hash(await readFile('dist/assets/' + name))
  assets.push({ ...withoutBody(result), matchesLocal: result.sha256 === expected })
}
const paths = ['/privacy', '/terms', '/privacy.html', '/terms.html', '/privacy/', '/terms/', '/index.html', '/robots.txt', '/sitemap.xml', '/favicon.svg', '/apple-touch-icon.png', '/og-image.png', '/.well-known/security.txt', '/missing-strr-production-audit-page', '/_worker.js', '/_headers', '/_redirects', '/_routes.json', '/.assetsignore', '/.env', '/.env.local', '/.git/config', '/package.json', '/src/main.jsx']
const routes = await Promise.all(paths.map(async path => {
  const result = await inspect('https://strr.tech' + path)
  const text = result.body?.toString() || ''
  return { ...withoutBody(result), ...(result.status === 200 && /(?:html|xml|plain)/.test(result.headers?.['content-type'] || '') ? { title: text.match(/<title>([^<]+)<\/title>/)?.[1], description: text.match(/<meta name="description" content="([^"]+)/)?.[1], canonical: text.match(/rel="canonical" href="([^"]+)/)?.[1], content: /robots|sitemap|security\.txt/.test(path) ? text : undefined } : {}) }
}))
const redirects = await Promise.all(['http://strr.tech/', 'http://www.strr.tech/', 'https://www.strr.tech/'].map(url => inspect(url).then(withoutBody)))
const bot = await inspect('https://strr.tech/', { googlebot: true })
const googlebot = { ...withoutBody(bot), htmlMatchesNormal: bot.body?.toString() === html, hasPrerenderedAbout: !!bot.body?.toString().includes('id="about"') }
const status = []
for (const method of ['GET', 'HEAD', 'POST', 'OPTIONS']) {
  const result = await inspect('https://strr.tech/api/project-status', { method })
  status.push({ ...withoutBody(result), body: result.body?.toString() })
}
const repeated = await inspect('https://strr.tech/assets/' + assetNames.find(name => /^main-.*\.js$/.test(name)))
const maps = await inspect('https://strr.tech/assets/' + assetNames.find(name => /^main-.*\.js$/.test(name)) + '.map')
const apiRepeat = await inspect('https://strr.tech/api/project-status?url=https%3A%2F%2Fexample.invalid%2F')
status.push({ ...withoutBody(apiRepeat), body: apiRepeat.body?.toString() })
const result = { checkedAt: new Date().toISOString(), homepage: withoutBody(home), deployment, assets, repeatedAsset: withoutBody(repeated), sourceMap: withoutBody(maps), routes, redirects, googlebot, status }
await writeFile(output + '/live-checks.json', JSON.stringify(result, null, 2) + '\n')
console.log(JSON.stringify({ homepage: result.homepage, deployment, assets: assets.map(({ url, status, matchesLocal, headers }) => ({ name: url.split('/').at(-1), status, matchesLocal, cache: headers?.['cf-cache-status'], encoding: headers?.['content-encoding'] })), routes: routes.map(({ url, status, headers }) => ({ path: new URL(url).pathname, status, location: headers?.location })), redirects, googlebot, status }, null, 2))
