import test from 'node:test'
import assert from 'node:assert/strict'
import worker from '../public/_worker.js'

const policy = "default-src 'self'; script-src 'self' 'sha256-themeHash'; style-src 'self' 'sha256-styleHash'; object-src 'none'; frame-ancestors 'none'"
const html = '<!doctype html><script>existingTheme()</script><main>STRR</main>'
const headers = {
  'Content-Type': 'text/html; charset=utf-8',
  'Content-Security-Policy': policy,
  'Cache-Control': 'public, max-age=0, must-revalidate',
  ETag: '"static-build"', 'Last-Modified': 'Fri, 09 Oct 2026 00:00:00 GMT',
  'Strict-Transport-Security': 'max-age=31536000',
  'X-Frame-Options': 'DENY', 'X-Content-Type-Options': 'nosniff',
  'X-Robots-Tag': 'noindex',
}

test('HTML exposes only a valid runtime Worker version and retains its security policy', async () => {
  const id = '9088a807-44fe-42ab-b09e-78275b1cc00b'
  for (const path of ['/', '/privacy', '/terms']) {
    for (const value of [id, undefined, 'a'.repeat(36), '<invalid>']) {
      const response = await worker.fetch(new Request('https://strr.tech' + path), {
        ASSETS: { fetch: () => new Response(html, { headers }) }, CF_VERSION_METADATA: { id: value },
      })
      assert.equal(response.headers.get('X-STRR-Worker-Version'), value === id ? id : null)
      assert.match(response.headers.get('Content-Security-Policy'), /'nonce-/)
      assert.equal(response.headers.get('Cache-Control'), 'private, no-store')
      assert.equal(await response.text(), html)
    }
  }
})

test('HTML receives fresh 128-bit CSP nonces without changing its body or existing security policy', async () => {
  const nonces = new Set()
  for (const path of ['/', '/privacy', '/terms', '/']) {
    const asset = new Response(html, { headers })
    const response = await worker.fetch(new Request('https://strr.tech' + path), { ASSETS: { fetch: () => asset } })
    const csp = response.headers.get('Content-Security-Policy')
    const nonce = csp.match(/ 'nonce-([A-Za-z0-9+/]+={0,2})'/)?.[1]
    assert.ok(nonce, 'Cloudflare needs a response-header nonce to authorize its injected bot script')
    assert.equal(Buffer.from(nonce, 'base64').length, 16)
    assert.equal(csp.replace(` 'nonce-${nonce}'`, ''), policy)
    assert.equal(await response.text(), html)
    assert.equal(response.headers.get('Cache-Control'), 'private, no-store')
    assert.equal(response.headers.get('ETag'), null)
    assert.equal(response.headers.get('Last-Modified'), null)
    for (const name of ['Strict-Transport-Security', 'X-Frame-Options', 'X-Content-Type-Options', 'X-Robots-Tag']) {
      assert.equal(response.headers.get(name), headers[name])
    }
    assert.equal(asset.headers.get('Content-Security-Policy'), policy, 'do not mutate a shared asset response')
    nonces.add(nonce)
  }
  assert.equal(nonces.size, 4, 'a nonce must never be reused across responses')
})

test('conditional HTML requests cannot reuse a cached nonce, including HEAD requests', async () => {
  for (const method of ['GET', 'HEAD']) {
    let forwarded
    const request = new Request('https://strr.tech/?campaign=test', {
      method, headers: { 'If-None-Match': '"static-build"', 'If-Modified-Since': headers['Last-Modified'], Accept: 'text/html' },
    })
    const response = await worker.fetch(request, { ASSETS: { fetch(value) {
      forwarded = value
      if (value.headers.has('If-None-Match') || value.headers.has('If-Modified-Since')) return new Response(null, { status: 304 })
      return new Response(method === 'HEAD' ? null : html, { headers })
    } } })
    assert.equal(response.status, 200)
    assert.match(response.headers.get('Content-Security-Policy'), /'nonce-/)
    assert.equal(forwarded.url, request.url)
    assert.equal(forwarded.method, method)
    assert.equal(forwarded.headers.get('Accept'), 'text/html')
    assert.equal(request.headers.get('If-None-Match'), '"static-build"')
    assert.equal(await response.text(), method === 'HEAD' ? '' : html)
  }
})

test('asset caching, redirects, errors and non-GET methods retain their original behavior', async () => {
  const cases = [
    ['/assets/main.js', 'GET', new Response('js', { headers: { 'Content-Type': 'application/javascript', 'Cache-Control': 'public, max-age=31536000, immutable' } })],
    ['/privacy', 'GET', new Response(null, { status: 301, headers: { Location: '/terms' } })],
    ['/terms', 'GET', new Response('missing', { status: 404, headers })],
    ['/', 'POST', new Response('method', { status: 405, headers })],
    ['/', 'GET', new Response('text', { headers: { 'Content-Type': 'text/plain' } })],
  ]
  for (const [path, method, asset] of cases) {
    const response = await worker.fetch(new Request('https://strr.tech' + path, { method }), { ASSETS: { fetch: () => asset } })
    assert.equal(response, asset)
    assert.doesNotMatch(response.headers.get('Content-Security-Policy') || '', /'nonce-/)
  }
})
