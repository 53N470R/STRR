import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, existsSync, readdirSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { statusBootstrapSource } from '../src/statusRequest.js'
import { runInNewContext } from 'node:vm'

const read = (path) => readFileSync(path, 'utf8')
const luminance = (hex) => {
  const values = hex.replace('#', '').match(/../g).map(v => parseInt(v, 16) / 255).map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
  return values[0] * 0.2126 + values[1] * 0.7152 + values[2] * 0.0722
}

test('early bootstrap provides compact fallback for the main module, without reacting to analytics errors', () => {
  const dataset = {}, listeners = new Map()
  runInNewContext(read('public/theme.js'), {
    localStorage: { getItem: () => null }, matchMedia: () => ({ matches: false }),
    document: { documentElement: { dataset }, addEventListener(name, listener, capture) {
      assert.equal(capture, true)
      listeners.set(name, listener)
    } },
  })
  assert.equal(dataset.enhancement, 'pending')
  listeners.get('error')({ target: { tagName: 'SCRIPT', src: 'https://static.cloudflareinsights.com/beacon.min.js' } })
  assert.equal(dataset.enhancement, 'pending')
  listeners.get('error')({ target: { tagName: 'SCRIPT', src: 'https://strr.tech/assets/main-test1234.js' } })
  assert.equal(dataset.enhancement, 'failed')
})

test('primary labels meet normal-text contrast in both themes', () => {
  const css = read('src/styles.css')
  for (const [, color] of css.matchAll(/--primary-fill:\s*(#[a-f0-9]{6})/g)) {
    const contrast = 1.05 / (luminance(color) + 0.05)
    assert.ok(contrast >= 4.5, `${color} on white: ${contrast.toFixed(2)}:1, requires 4.5:1`)
  }
})

test('build has all pages, a real 404, only exact hash-authorized bootstrap code, and security contact', () => {
  for (const file of ['index.html', 'privacy.html', 'terms.html', '404.html', 'theme.js', '_headers', '.well-known/security.txt', 'robots.txt', 'sitemap.xml', 'og-image.png']) assert.ok(existsSync('dist/' + file), `Missing dist/${file}`)
  for (const file of ['index.html', 'privacy.html', 'terms.html', '404.html']) {
    const html = read('dist/' + file)
    for (const [, code] of html.matchAll(/<script\b(?![^>]*\bsrc=)(?![^>]*type="application\/ld\+json")[^>]*>([\s\S]*?)<\/script>/gi)) {
      assert.equal(file, 'index.html')
      assert.ok([read('dist/theme.js').replace(/\r\n/g, '\n').trim(), statusBootstrapSource()].includes(code), `${file}: unexpected inline executable script`)
      const hash = createHash('sha256').update(code).digest('base64')
      assert.ok(read('dist/_headers').includes(`'sha256-${hash}'`), `${file}: inline executable script violates CSP`)
    }
    for (const [, url] of html.matchAll(/(?:src|href)="([^"#]+)"/g)) {
      if (/^(?:https?:|mailto:)/.test(url)) continue
      const local = url.split('#')[0]
      const target = resolve('dist', local.startsWith('/') ? local.slice(1) : local)
      assert.ok(existsSync(target) || existsSync(target + '.html'), `${file}: broken local resource ${url}`)
    }
  }
})

test('availability starts before deferred hydration with one exact CSP-authorized bootstrap', () => {
  const html = read('dist/index.html')
  assert.equal((html.match(/id="strr-status-bootstrap"/g) || []).length, 1)
  assert.equal(html.match(/<script id="strr-status-bootstrap">([\s\S]*?)<\/script>/)?.[1], statusBootstrapSource())
  assert.ok(html.indexOf('id="strr-status-bootstrap"') > html.indexOf('as="font"'))
  for (const page of ['privacy', 'terms', '404']) assert.ok(!read(`dist/${page}.html`).includes('strr-status-bootstrap'))
})

test('critical theme selection requires no blocking request and remains protected by an exact CSP hash', () => {
  const html = read('dist/index.html')
  assert.ok(!/<script[^>]*src="\.\/theme\.js"/.test(html))
  const code = html.match(/<script>([\s\S]*?)<\/script>/)?.[1]
  assert.equal(code, read('dist/theme.js').replace(/\r\n/g, '\n').trim())
  assert.ok(read('dist/_headers').includes(`'sha256-${createHash('sha256').update(code).digest('base64')}'`))
})

test('CSS font and image references exist in the deployment', () => {
  for (const file of readdirSync('dist/assets').filter(n => n.endsWith('.css'))) {
    const css = read('dist/assets/' + file)
    for (const [, url] of css.matchAll(/url\(["']?([^"')]+)["']?\)/g)) {
      if (/^(?:data:|https?:|#)/.test(url)) continue
      assert.ok(existsSync(resolve(dirname('dist/assets/' + file), url)), `${file}: missing ${url}`)
    }
  }
})

test('homepage styling paints without a stylesheet round trip and authorizes only its exact CSS', () => {
  const html = read('dist/index.html')
  const head = html.split('</head>')[0]
  const css = head.match(/<style id="strr-styles">([\s\S]*?)<\/style>/)?.[1]
  assert.ok(css, 'The homepage must contain its original compiled styles before paint')
  assert.ok(!/rel="stylesheet"/.test(head), 'Do not fetch the same homepage styles again')
  const hash = createHash('sha256').update(css).digest('base64')
  assert.ok(read('dist/_headers').includes(`style-src 'self' 'sha256-${hash}'`))
  assert.ok(!/style-src [^;]*'unsafe-inline'/.test(read('dist/_headers')))
  for (const [, url] of css.matchAll(/url\(["']?([^"')]+)["']?\)/g)) {
    if (/^(?:data:|https?:|#)/.test(url)) continue
    assert.ok(url.startsWith('/assets/'), `Inline CSS must resolve assets from the page: ${url}`)
    assert.ok(existsSync(resolve('dist', url.slice(1))), `Missing inline CSS resource: ${url}`)
  }
  assert.ok(head.indexOf('as="font"') < head.indexOf('<script type="module"'), 'Discover critical fonts before the application bundle')
})

test('deployment enforces script, framing, and transport policies', () => {
  const headers = read('dist/_headers')
  for (const value of ["script-src 'self'", "object-src 'none'", "frame-ancestors 'none'", "form-action 'none'", 'Strict-Transport-Security: max-age=31536000', 'X-Content-Type-Options: nosniff']) assert.ok(headers.includes(value), `Missing ${value}`)
  assert.ok(!/script-src[^;\n]*unsafe-(?:inline|eval)/.test(headers))
})

test('deployment contains no source maps, credentials, or source tree', () => {
  const files = readdirSync('dist', { recursive: true })
  assert.ok(!files.some(n => /(?:^|[\\/])(?:\.env(?:\.|$)|\.git|node_modules|src)(?:[\\/]|$)|\.(?:map|pem|key)$/.test(n)))
  for (const file of files.filter(n => /\.(?:js|html|json)$/.test(n))) {
    assert.ok(!/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----|\bAKIA[A-Z0-9]{16}\b|\bghp_[A-Za-z0-9]{30,}\b|\bsk-proj-[A-Za-z0-9_-]{32,}\b/.test(read('dist/' + file)), `Credential pattern in ${file}`)
  }
})
