import test from 'node:test'
import assert from 'node:assert/strict'
import { createHeroScene } from '../src/components/heroScene.js'

function fixture() {
  const previous = Object.fromEntries(['Worker', 'window', 'document', 'ResizeObserver', 'IntersectionObserver'].map(key => [key, globalThis[key]]))
  const listeners = new Map(), observers = []
  let instance, transferred = 0
  class FakeWorker {
    messages = []; terminated = false
    constructor() { instance = this; queueMicrotask(() => this.emit({ type: 'supported', value: true })) }
    emit(data) { this.onmessage({ data }) }
    postMessage(message, transfers) { this.messages.push({ message, transfers }) }
    terminate() { this.terminated = true }
  }
  class Observer {
    disconnected = false
    constructor(callback) { this.callback = callback; observers.push(this) }
    observe() {}
    disconnect() { this.disconnected = true }
  }
  globalThis.Worker = FakeWorker
  globalThis.ResizeObserver = globalThis.IntersectionObserver = Observer
  globalThis.window = { devicePixelRatio: 1.75 }
  globalThis.document = { hidden: false, addEventListener: (name, fn) => listeners.set(name, fn), removeEventListener: name => listeners.delete(name) }
  const offscreen = {}
  const canvas = { clientWidth: 412, clientHeight: 600, transferControlToOffscreen() { transferred++; return offscreen } }
  return { canvas, offscreen, observers, listeners, worker: () => instance, transferred: () => transferred, restore() {
    for (const [key, value] of Object.entries(previous)) value === undefined ? delete globalThis[key] : globalThis[key] = value
  } }
}

test('hero worker preserves scene commands, dimensions, pause and visibility; disposal disconnects observers', async () => {
  const f = fixture()
  try {
    const pending = createHeroScene(f.canvas)
    await Promise.resolve()
    const worker = f.worker()
    assert.equal(f.transferred(), 1)
    assert.deepEqual(worker.messages[0], { message: { type: 'init', canvas: f.offscreen, viewport: { width: 412, height: 600, pixelRatio: 1.75, visible: true } }, transfers: [f.offscreen] })
    worker.emit({ type: 'ready' })
    const api = await pending
    api.setProgress(.82); api.setPointer(.3, -.2); api.setFocus(.1, .4); api.setColors({ bg: '#141413' }); api.setPaused(true)
    assert.deepEqual(worker.messages.slice(1).map(x => x.message), [
      { type: 'setProgress', args: [.82] }, { type: 'setPointer', args: [.3, -.2] },
      { type: 'setFocus', args: [.1, .4] }, { type: 'setColors', args: [{ bg: '#141413' }] }, { type: 'setPaused', args: [true] },
    ])
    // Native ResizeObserver supplies measured content sizes; do not read layout again.
    Object.defineProperties(f.canvas, {
      clientWidth: { get() { throw new Error('Unexpected resize layout read') } },
      clientHeight: { get() { throw new Error('Unexpected resize layout read') } },
    })
    f.observers[0].callback([{ target: f.canvas, contentRect: { width: 600.4, height: 480.4 } }])
    assert.deepEqual(worker.messages.at(-1).message, { type: 'setViewport', args: [{ width: 600, height: 480, pixelRatio: 1.75 }] })
    f.observers[1].callback([{ isIntersecting: false }])
    assert.deepEqual(worker.messages.at(-1).message, { type: 'setVisible', args: [false] })
    globalThis.document.hidden = true; f.observers[1].callback([{ isIntersecting: true }]); f.listeners.get('visibilitychange')()
    assert.deepEqual(worker.messages.at(-1).message, { type: 'setVisible', args: [false] })
    api.dispose(); api.dispose()
    assert.ok(worker.terminated && f.observers.every(o => o.disconnected))
    assert.equal(f.listeners.size, 0)
    const count = worker.messages.length
    api.setProgress(1)
    assert.equal(worker.messages.length, count)
  } finally { f.restore() }
})

test('aborting worker initialization rejects and terminates without leaving timers or listeners', async () => {
  const f = fixture(), controller = new AbortController()
  try {
    const pending = createHeroScene(f.canvas, { signal: controller.signal })
    await Promise.resolve()
    controller.abort()
    await assert.rejects(pending, { name: 'AbortError' })
    assert.ok(f.worker().terminated)
    assert.equal(f.listeners.size, 0)
  } finally { f.restore() }
})

test('a worker failure after canvas transfer rejects; context loss after readiness invokes the existing fallback', async () => {
  const f = fixture()
  try {
    const pending = createHeroScene(f.canvas)
    await Promise.resolve()
    f.worker().emit({ type: 'failed' })
    await assert.rejects(pending, /Hero renderer unavailable/)
    assert.ok(f.worker().terminated)
    let lost = 0
    const ready = createHeroScene(f.canvas, { onContextLost: () => lost++ })
    await Promise.resolve()
    f.worker().emit({ type: 'ready' })
    await ready
    f.worker().emit({ type: 'context-lost' })
    assert.equal(lost, 1)
    assert.ok(f.worker().terminated)
  } finally { f.restore() }
})
