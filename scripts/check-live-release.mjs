// Public smoke checks; no hosting/account mutations or synthetic geo headers.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'

const hash = value => createHash('sha256').update(value).digest('base64')
export function checkHTML(response, html, { path, version, production = true }) {
  assert.equal(response.status, 200, `${path}: expected 200`)
  assert.match(response.headers.get('content-type') || '', /text\/html/i)
  assert.match(response.headers.get('cache-control') || '', /private.*no-store/)
  assert.match(response.headers.get('strict-transport-security') || '', /max-age=31536000/)
  const csp = response.headers.get('content-security-policy') || ''
  assert.match(csp, /script-src 'self'/)
  assert.ok(!/script-src[^;]*unsafe-(?:inline|eval)/.test(csp))
  assert.ok(csp.includes("object-src 'none'") && csp.includes("frame-ancestors 'none'"))
  const nonce = csp.match(/'nonce-([^']+)'/)?.[1]
  assert.ok(nonce, `${path}: missing response nonce`)
  for (const [, attrs, code] of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)) {
    if (/\bsrc=|type="application\/ld\+json"/.test(attrs)) continue
    assert.ok(attrs.includes(`nonce="${nonce}"`) || csp.includes(`'sha256-${hash(code)}'`), `${path}: unauthorized inline script`)
  }
  for (const [, code] of html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)) assert.ok(csp.includes(`'sha256-${hash(code)}'`), `${path}: unauthorized inline style`)
  if (production && path === '/') {
    assert.ok(!/noindex/i.test(response.headers.get('x-robots-tag') || '') && !/<meta\b(?=[^>]*name="robots")(?=[^>]*content="[^"]*noindex)[^>]*>/i.test(html), 'Production homepage is noindex')
  }
  const beaconCount = [...html.matchAll(/src="https:\/\/static.cloudflareinsights.com\/beacon\.min\.js"/g)].length
  assert.ok(beaconCount <= 1, 'Duplicate analytics beacon')
  if (path === '/') {
    assert.ok(html.includes('id="about"') && html.includes('id="projects"') && html.includes('id="team"'), 'Missing prerendered content')
    assert.equal(html.match(/name="application-version" content="([^"]+)/)?.[1], version, 'Wrong deployed version')
  }
  return { nonce, beaconCount }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const origin = new URL(process.env.STRR_RELEASE_ORIGIN || 'https://strr.tech/').origin
  const version = process.env.STRR_EXPECTED_VERSION
  assert.ok(version, 'Set STRR_EXPECTED_VERSION to the release you intend to verify')
  const rows = []
  let identity = null
  const get = url => fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(20_000) })
  for (const path of ['/', '/privacy', '/terms']) {
    const response = await get(origin + path), html = await response.text()
    const result = checkHTML(response, html, { path, version, production: origin === 'https://strr.tech' })
    if (path === '/') {
      const second = await get(origin + path)
      const secondResult = checkHTML(second, await second.text(), { path, version, production: origin === 'https://strr.tech' })
      assert.notEqual(secondResult.nonce, result.nonce, 'Reused homepage nonce')
      if (process.env.STRR_EXPECTED_BUILD) {
        const local = await readFile(`${process.env.STRR_EXPECTED_BUILD}/index.html`, 'utf8')
        if (local.includes('name="source-fingerprint"')) {
          const expected = JSON.parse(await readFile(`${process.env.STRR_EXPECTED_BUILD}/release.json`, 'utf8'))
          const metadata = await get(origin + '/release.json')
          assert.equal(metadata.status, 200, 'Missing deployed release identity')
          assert.match(metadata.headers.get('cache-control') || '', /no-store/, 'Cacheable release identity')
          identity = await metadata.json()
          assert.deepEqual(identity, expected, 'Wrong deployed source identity')
          assert.equal(html.match(/name="source-fingerprint" content="([^"]+)/)?.[1], identity.sourceFingerprint, 'HTML and release identity disagree')
          if (identity.sourceRevision) assert.equal(html.match(/name="source-revision" content="([^"]+)/)?.[1], identity.sourceRevision)
        }
        const main = text => text.match(/<script type="module"[^>]+src="([^"]+)"/)?.[1]
        const liveURL = new URL(main(html), origin), localURL = new URL(main(local), origin)
        assert.equal(liveURL.pathname, localURL.pathname, 'Wrong deployed main module')
        const asset = await get(liveURL); assert.equal(asset.status, 200)
        const bytes = Buffer.from(await asset.arrayBuffer())
        assert.equal(hash(bytes), hash(await readFile(process.env.STRR_EXPECTED_BUILD + localURL.pathname)), 'Deployed main module differs from tested build')
      }
    }
    const workerVersion = response.headers.get('x-strr-worker-version')
    if (process.env.STRR_EXPECTED_WORKER_VERSION) assert.equal(workerVersion, process.env.STRR_EXPECTED_WORKER_VERSION, 'Wrong live Worker version')
    rows.push({ path, status: response.status, beaconCount: result.beaconCount, workerVersion })
  }
  assert.equal((await get(origin + '/missing-strr-release-smoke')).status, 404)
  for (const path of ['/_worker.js', '/.git/config', '/.env', '/src/main.jsx']) assert.equal((await get(origin + path)).status, 404, `Public private file: ${path}`)
  if (origin === 'https://strr.tech') {
    for (const url of ['http://strr.tech/', 'https://www.strr.tech/']) {
      const response = await get(url)
      assert.equal(response.status, 301)
      assert.equal(response.headers.get('location'), 'https://strr.tech/')
    }
  }
  const response = await get(origin + '/api/project-status'); assert.equal(response.status, 200)
  const status = await response.json(); assert.ok(['online', 'offline', 'unknown'].includes(status.status))
  await mkdir('audit/ci', { recursive: true })
  await writeFile('audit/ci/live-smoke.json', JSON.stringify({ checkedAt: new Date().toISOString(), origin, version, build: process.env.STRR_EXPECTED_BUILD || null, identity, rows, status }, null, 2))
  console.log(`PASS live smoke ${origin}, version ${version}; real geo/ingestion and UI are separate checks`)
}
