import test from 'node:test'
import assert from 'node:assert/strict'
import { checkHTML } from '../scripts/check-live-release.mjs'

const html = '<meta name="application-version" content="1.0.6"><div id="about"></div><div id="projects"></div><div id="team"></div>'
const response = (extra = {}) => new Response(html, { headers: { 'Content-Type': 'text/html', 'Cache-Control': 'private, no-store', 'Strict-Transport-Security': 'max-age=31536000', 'Content-Security-Policy': "script-src 'self' 'nonce-unique'; object-src 'none'; frame-ancestors 'none'", ...extra } })

test('live sign-off rejects the wrong release, cacheable HTML and unauthorized inline scripts', () => {
  assert.equal(checkHTML(response(), html, { path: '/', version: '1.0.6' }).nonce, 'unique')
  assert.throws(() => checkHTML(response(), html, { path: '/', version: '1.0.5' }), /Wrong deployed version/)
  assert.throws(() => checkHTML(response({ 'Cache-Control': 'public, max-age=3600' }), html, { path: '/', version: '1.0.6' }))
  assert.throws(() => checkHTML(response(), html + '<script>untrusted()</script>', { path: '/', version: '1.0.6' }), /unauthorized inline/)
  assert.throws(() => checkHTML(response(), html + '<meta name="robots" content="noindex">', { path: '/', version: '1.0.6' }), /noindex/)
  assert.equal(checkHTML(response({ 'X-Robots-Tag': 'noindex' }), html, { path: '/', version: '1.0.6', production: false }).nonce, 'unique')
})
