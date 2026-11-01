import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import worker from '../public/_worker.js'

test('Workers deployment serves built content and routes availability checks to the existing handler', () => {
  const config = JSON.parse(readFileSync('wrangler.json', 'utf8'))
  assert.equal(config.name, 'strr')
  assert.equal(config.main, 'public/_worker.js')
  assert.equal(config.version_metadata.binding, 'CF_VERSION_METADATA')
  assert.ok(existsSync(config.main))
  assert.equal(config.assets.directory, './dist')
  assert.equal(config.assets.binding, 'ASSETS')
  assert.deepEqual(config.assets.run_worker_first, ['/api/project-status', '/', '/privacy', '/terms'])
  assert.equal(config.assets.html_handling, 'drop-trailing-slash')
  assert.equal(config.assets.not_found_handling, '404-page')
  const ignored = readFileSync('dist/.assetsignore', 'utf8').split(/\r?\n/)
  for (const file of ['_worker.js', '_routes.json']) assert.ok(ignored.includes(file), `${file} must not be published as a static asset`)
  for (const line of readFileSync('dist/_redirects', 'utf8').split(/\r?\n/).filter(line => line.trim() && !line.startsWith('#'))) {
    assert.ok(line.startsWith('/'), 'Workers assets require relative redirect source paths')
  }
})

test('Workers entry point forwards static requests without dropping asset headers or 404 responses', async () => {
  const request = new Request('https://strr.tech/missing-page')
  const assetResponse = new Response('Not found', { status: 404, headers: { 'Content-Security-Policy': "default-src 'self'" } })
  let forwarded
  const response = await worker.fetch(request, { ASSETS: { fetch(value) { forwarded = value; return assetResponse } } })
  assert.equal(forwarded, request)
  assert.equal(response, assetResponse)
  assert.equal(response.status, 404)
  assert.equal(response.headers.get('Content-Security-Policy'), "default-src 'self'")
})
