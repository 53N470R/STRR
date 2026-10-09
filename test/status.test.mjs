import test from 'node:test'
import assert from 'node:assert/strict'
import { probeLetItSync, createStatusService, handleStatusRequest } from '../public/_worker.js'
import { validateStatus } from '../src/status.js'

const time = Date.parse('2026-10-08T12:00:00Z')
const app = () => new Response('<!doctype html><title>LetItSync — Listen to Music Together in Sync</title>', { headers: { 'Content-Type': 'text/html' } })

test('only a successful LetItSync HTML page is reported online', async () => {
  const result = await probeLetItSync(async (url, options) => {
    assert.equal(url, 'https://letitsync.strr.tech/')
    assert.equal(options.redirect, 'manual')
    assert.equal(options.headers.Cookie, undefined)
    return app()
  }, () => time)
  assert.deepEqual(result, { status: 'online', checkedAt: new Date(time).toISOString() })
})

test('error pages, challenges, wrong content and network failures cannot report online', async () => {
  for (const [response, expected] of [
    [new Response('unavailable', { status: 503 }), 'offline'],
    [new Response('missing', { status: 404 }), 'offline'],
    [new Response('challenge', { status: 403 }), 'unknown'],
    [new Response('rate limited', { status: 429 }), 'unknown'],
    [new Response('LetItSync', { headers: { 'Content-Type': 'application/json' } }), 'unknown'],
    [new Response('<title>Welcome</title>', { headers: { 'Content-Type': 'text/html' } }), 'unknown'],
  ]) assert.equal((await probeLetItSync(async () => response, () => time)).status, expected)
  assert.equal((await probeLetItSync(async () => { throw new Error('network failure') }, () => time)).status, 'unknown')
})

test('redirects cannot turn the checker into an arbitrary URL fetcher', async () => {
  let calls = 0
  const result = await probeLetItSync(async () => {
    calls++
    return new Response(null, { status: 302, headers: { Location: 'http://127.0.0.1/private' } })
  }, () => time)
  assert.equal(result.status, 'unknown')
  assert.equal(calls, 1)
})

test('same-origin HTTPS redirects are bounded and checked', async () => {
  let calls = 0
  assert.equal((await probeLetItSync(async () => ++calls === 1 ? new Response(null, { status: 302, headers: { Location: '/app' } }) : app(), () => time)).status, 'online')
  calls = 0
  assert.equal((await probeLetItSync(async () => { calls++; return new Response(null, { status: 302, headers: { Location: '/' } }) }, () => time)).status, 'unknown')
  assert.ok(calls <= 4)
})

test('response reading is bounded; an app title beyond the limit is not accepted', async () => {
  const html = ' '.repeat(32_768) + '<title>LetItSync</title>'
  assert.equal((await probeLetItSync(async () => new Response(html, { headers: { 'Content-Type': 'text/html' } }), () => time)).status, 'unknown')
})

test('a stuck upstream request times out rather than hanging the visitor', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const pending = probeLetItSync(async (_url, { signal }) => new Promise((_resolve, reject) => {
    signal.addEventListener('abort', () => reject(new Error('timeout')), { once: true })
  }), () => time)
  t.mock.timers.tick(8_001)
  assert.equal((await pending).status, 'unknown')
})

test('shared edge-cache status is reused and a broken cache does not prevent checking', async () => {
  let calls = 0, writes = 0
  const value = { status: 'online', checkedAt: new Date(time).toISOString() }
  const fetcher = async () => { calls++; return app() }
  const service = createStatusService({ fetcher, now: () => time, cache: { match: async () => Response.json(value) } })
  assert.deepEqual(await service(), value)
  assert.equal(calls, 0)
  const broken = createStatusService({ fetcher, now: () => time, cache: { match: async () => { throw new Error('cache failure') }, put: async () => { writes++; throw new Error('cache failure') } } })
  assert.equal((await broken()).status, 'online')
  assert.equal(calls, 1)
  assert.equal(writes, 1)
})

test('concurrent visitors share a check; cached status expires after 30 seconds', async () => {
  let calls = 0, clock = time
  const service = createStatusService({ fetcher: async () => { calls++; return app() }, now: () => clock })
  const [first, second] = await Promise.all([service(), service()])
  assert.deepEqual(first, second)
  assert.equal(calls, 1)
  clock += 29_000
  await service()
  assert.equal(calls, 1)
  clock += 2_000
  await service()
  assert.equal(calls, 2)
})

test('status API accepts read-only methods, ignores target parameters and sets defensive headers', async () => {
  const response = await handleStatusRequest(new Request('https://strr.tech/api/project-status?url=http://localhost'), async () => ({ status: 'online', checkedAt: new Date(time).toISOString() }))
  assert.equal(response.headers.get('Cache-Control'), 'no-store')
  assert.equal(response.headers.get('X-Content-Type-Options'), 'nosniff')
  assert.equal(response.headers.get('X-Robots-Tag'), 'noindex')
  assert.equal(response.headers.get('Access-Control-Allow-Origin'), null)
  assert.equal((await response.json()).status, 'online')
  assert.equal((await handleStatusRequest(new Request('https://strr.tech/api/project-status', { method: 'POST' }), () => { throw new Error('must not run') })).status, 405)
  const head = await handleStatusRequest(new Request('https://strr.tech/api/project-status', { method: 'HEAD' }), async () => ({ status: 'online', checkedAt: new Date(time).toISOString() }))
  assert.equal(await head.text(), '')
})

test('the browser rejects stale, malformed and future status results', () => {
  assert.equal(validateStatus({ status: 'online', checkedAt: new Date(time).toISOString() }, time).status, 'online')
  for (const value of [null, {}, { status: 'online' }, { status: 'online', checkedAt: new Date(time - 91_000).toISOString() }, { status: 'online', checkedAt: new Date(time + 60_000).toISOString() }, { status: '<script>', checkedAt: new Date(time).toISOString() }]) assert.equal(validateStatus(value, time).status, 'unknown')
})
