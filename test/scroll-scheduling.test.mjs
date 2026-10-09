import test from 'node:test'
import assert from 'node:assert/strict'

test('smooth scroll schedules frames only during movement and preserves options and return values', async () => {
  const { scheduleSmoothScroll } = await import('../src/scrollScheduling.js')
  const callbacks = new Map(); let next = 0, steps = 0, received
  const lenis = {
    isScrolling: false,
    scrollTo(...args) { received = args; this.isScrolling = 'smooth'; return 'result' },
    raf() { if (this.isScrolling === 'smooth') { steps++; if (steps === 3) this.isScrolling = false } },
  }
  const original = lenis.scrollTo
  const stop = scheduleSmoothScroll(lenis, callback => { callbacks.set(++next, callback); return next }, id => callbacks.delete(id))
  assert.equal(callbacks.size, 0, 'Idle pages must not run a scroll loop')
  const options = { lerp: 0.1, offset: -72 }
  assert.equal(lenis.scrollTo('#projects', options), 'result')
  assert.deepEqual(received, ['#projects', options])
  lenis.scrollTo('#projects', options)
  assert.equal(callbacks.size, 1, 'Repeated input must share one animation loop')
  for (const time of [100, 116, 132]) {
    const [id, callback] = callbacks.entries().next().value
    callbacks.delete(id); callback(time)
  }
  assert.equal(steps, 3)
  assert.equal(callbacks.size, 0)
  lenis.scrollTo(100)
  stop()
  assert.equal(callbacks.size, 0)
  assert.equal(lenis.scrollTo, original)
})

test('starting after idle refreshes the clock before animation and reentrant input shares the next frame', async () => {
  const { scheduleSmoothScroll } = await import('../src/scrollScheduling.js')
  const callbacks = new Map(), calls = []; let next = 0, reenter = false
  const lenis = {
    isScrolling: false,
    scrollTo() { calls.push('start'); this.isScrolling = 'smooth' },
    raf(time) {
      calls.push(time)
      if (reenter) { reenter = false; this.scrollTo(200) }
    },
  }
  const stop = scheduleSmoothScroll(lenis, callback => { callbacks.set(++next, callback); return next }, id => callbacks.delete(id), () => 1000)
  lenis.scrollTo(100)
  assert.deepEqual(calls, [1000, 'start'])
  reenter = true
  const [id, callback] = callbacks.entries().next().value
  callbacks.delete(id); callback(1016)
  assert.deepEqual(calls, [1000, 'start', 1016, 'start'])
  assert.equal(callbacks.size, 1)
  stop()
  assert.equal(callbacks.size, 0)
})
