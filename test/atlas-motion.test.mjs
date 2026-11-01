import test from 'node:test'
import assert from 'node:assert/strict'
import { advanceSpring, springSettled } from '../src/components/atlasMotion.js'

test('Atlas drag response has the same position and velocity at 30, 60 and 120 Hz', () => {
  const results = [30, 60, 120].map(rate => {
    const spring = { position: -.4, velocity: 1.7 }
    for (let i = 0; i < rate; i++) advanceSpring(spring, 1.2, 1 / rate)
    return spring
  })
  for (const result of results.slice(1)) {
    assert.ok(Math.abs(result.position - results[0].position) < 1e-10)
    assert.ok(Math.abs(result.velocity - results[0].velocity) < 1e-10)
  }
})

test('Atlas spring accepts a changed target during a gesture without a positional jump', () => {
  const spring = { position: .4, velocity: 2 }
  advanceSpring(spring, 1, .08)
  const previous = { ...spring }
  advanceSpring(spring, -.7, 0)
  assert.deepEqual(spring, previous)
  advanceSpring(spring, -.7, .001)
  assert.ok(Math.abs(spring.position - previous.position) < .01)
  for (let i = 0; i < 240; i++) advanceSpring(spring, -.7, 1 / 120)
  assert.ok(springSettled(spring, -.7))
})

test('Atlas drag momentum decays into an exactly stable rest state', () => {
  const spring = { position: 0, velocity: 2.4 }
  assert.equal(springSettled(spring, .5), false)
  for (let i = 0; i < 180; i++) advanceSpring(spring, .5, 1 / 60)
  assert.ok(springSettled(spring, .5))
  assert.ok(Math.abs(spring.position - .5) < .0005)
  assert.ok(Math.abs(spring.velocity) < .002)
})
