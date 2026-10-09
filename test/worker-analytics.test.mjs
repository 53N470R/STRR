import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import worker, { analyticsAllowed } from '../public/_worker.js'

function request(cf, url = 'https://strr.tech/', method = 'GET', headers) {
  const value = new Request(url, { method, headers })
  if (cf !== undefined) Object.defineProperty(value, 'cf', { value: cf })
  return value
}

test('analytics is restricted to the production hostname and known non-EU geography', () => {
  for (const country of ['US', 'IN', 'GB', 'CA', 'AU', 'JP']) assert.equal(analyticsAllowed(request({ country })), true, country)
  for (const host of ['localhost', '127.0.0.1', 'strr.example.workers.dev', 'strr.pages.dev', 'letitsync.strr.tech', 'www.strr.tech']) {
    assert.equal(analyticsAllowed(request({ country: 'US' }, 'https://' + host + '/')), false, host)
  }
})

test('all EU members remain excluded even if the EU flag is absent or inconsistent', () => {
  for (const country of 'AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE'.split(' ')) {
    for (const isEUCountry of [undefined, false, '1']) assert.equal(analyticsAllowed(request({ country, isEUCountry })), false, country)
  }
  for (const isEUCountry of ['1', true]) assert.equal(analyticsAllowed(request({ country: 'US', isEUCountry })), false)
})

test('unknown geography fails closed and client headers cannot override the exclusion', () => {
  for (const cf of [undefined, {}, { country: null }, ...['', 'XX', 'ZZ', 'T1', 'us', 'USA'].map(country => ({ country }))]) {
    assert.equal(analyticsAllowed(request(cf)), false, JSON.stringify(cf))
  }
  const headers = { 'CF-IPCountry': 'US', 'X-Country': 'US' }
  assert.equal(analyticsAllowed(request(undefined, undefined, 'GET', headers)), false)
  assert.equal(analyticsAllowed(request({ country: 'DE' }, undefined, 'GET', headers)), false)
})

test('eligible HTML permits only the exact beacon and reporting paths and retains nonce protections', async () => {
  const policy = "default-src 'self'; script-src 'self' 'sha256-theme'; style-src 'self' 'sha256-style'; connect-src 'self'; frame-ancestors 'none'"
  const response = await worker.fetch(request({ country: 'US' }, undefined, 'HEAD'), { ASSETS: { fetch: () => new Response(null, {
    headers: { 'Content-Type': 'text/html', 'Content-Security-Policy': policy, 'X-Frame-Options': 'DENY' },
  }) } })
  const csp = response.headers.get('Content-Security-Policy')
  assert.match(csp, /script-src 'self' 'sha256-theme' 'nonce-[^']+' https:\/\/static\.cloudflareinsights\.com\/beacon\.min\.js;/)
  assert.match(csp, /connect-src 'self' https:\/\/cloudflareinsights\.com\/cdn-cgi\/rum;/)
  assert.doesNotMatch(csp, /unsafe-inline|unsafe-eval|\*/)
  assert.equal(response.headers.get('Cache-Control'), 'private, no-store')
  assert.equal(response.headers.get('X-Frame-Options'), 'DENY')
  assert.equal(await response.text(), '')
})

test('excluded HTML receives no analytics permissions and static builds cannot bypass geography', async () => {
  const policy = "default-src 'self'; script-src 'self'; connect-src 'self'"
  for (const cf of [{ country: 'DE' }, undefined]) {
    const response = await worker.fetch(request(cf), { ASSETS: { fetch: () => new Response('<body>STRR</body>', {
      headers: { 'Content-Type': 'text/html', 'Content-Security-Policy': policy },
    }) } })
    assert.doesNotMatch(response.headers.get('Content-Security-Policy'), /cloudflareinsights/)
    assert.equal(await response.text(), '<body>STRR</body>')
  }
  for (const page of ['index', 'privacy', 'terms', '404']) {
    assert.doesNotMatch(readFileSync(`dist/${page}.html`, 'utf8'), /static\.cloudflareinsights\.com|data-cf-beacon/)
  }
})
