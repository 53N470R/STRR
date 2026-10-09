import test from 'node:test'
import assert from 'node:assert/strict'
import { runInNewContext } from 'node:vm'
import { startStatusRequest, statusBootstrapSource } from '../src/statusRequest.js'

test('early availability uses the fixed credential-free request and handles errors without unhandled rejections', async () => {
  const value = { status: 'online', checkedAt: new Date().toISOString() }
  let calls = 0
  const request = startStatusRequest(async (url, options) => {
    calls++
    assert.equal(url, '/api/project-status')
    assert.equal(options.credentials, 'omit')
    assert.equal(options.cache, 'no-store')
    assert.equal(options.redirect, 'error')
    assert.ok(options.signal instanceof AbortSignal)
    return Response.json(value)
  })
  assert.deepEqual(await request.result, value)
  assert.deepEqual(await request.result, value)
  assert.equal(calls, 1)
  for (const fetcher of [() => { throw new Error('Network failure') }, () => new Response('', { status: 503 }), () => new Response('Invalid JSON')]) {
    assert.equal(await startStatusRequest(fetcher).result, null)
  }
})

test('availability cancellation aborts the in-flight request', async () => {
  let signal
  const request = startStatusRequest((_url, options) => new Promise((_resolve, reject) => {
    signal = options.signal
    signal.addEventListener('abort', () => reject(signal.reason), { once: true })
  }))
  request.cancel()
  assert.equal(signal.aborted, true)
  assert.equal(await request.result, null)
})

test('the exact HTML bootstrap starts once for visible online visitors and skips hidden or offline pages', async () => {
  for (const [hidden, online] of [[false, true], [true, true], [false, false]]) {
    const window = {}
    let calls = 0
    runInNewContext(statusBootstrapSource(), {
      window, document: { hidden }, navigator: { onLine: online },
      AbortController, setTimeout, clearTimeout,
      fetch: async () => { calls++; return Response.json({ status: 'unknown' }) },
    })
    if (window.__strrStatusRequest) await window.__strrStatusRequest.result
    assert.equal(calls, !hidden && online ? 1 : 0)
  }
})
