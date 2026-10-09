import test from 'node:test'
import assert from 'node:assert/strict'

test('a waveform that leaves view before its animation module loads never starts', async () => {
  const { startWaveform } = await import('../src/components/waveformAnimation.js')
  let resolveModule, starts = 0
  const stop = startWaveform({ current: [] }, () => new Promise(resolve => { resolveModule = resolve }))
  stop()
  resolveModule({ animate: () => { starts++; return { stop() {} } } })
  await Promise.resolve()
  assert.equal(starts, 0)
})

test('the deferred waveform retains its original timing, updates all rows and stops on cleanup', async () => {
  const { startWaveform } = await import('../src/components/waveformAnimation.js')
  const rows = [[], [], []]
  const groups = { current: rows.map(row => ({ setAttribute: (...args) => row.push(args) })) }
  let settings, endpoints, stops = 0
  const stop = startWaveform(groups, async () => ({ animate: (from, to, options) => {
    endpoints = [from, to]; settings = options
    return { stop() { stops++ } }
  } }))
  await Promise.resolve()
  assert.deepEqual(endpoints, [0, -240])
  assert.deepEqual([settings.duration, settings.ease, settings.repeat], [3.2, 'linear', Infinity])
  settings.onUpdate(-120)
  for (const row of rows) assert.deepEqual(row, [['transform', 'translate(-120 0)']])
  stop()
  assert.equal(stops, 1)
})
