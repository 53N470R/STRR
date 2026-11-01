import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { yieldForScene, disposeScene } from '../src/sceneScheduling.js'
import * as sceneScheduling from '../src/sceneScheduling.js'

test('scene buffers resize once per size or pixel-ratio change, never for duplicate observer notifications', () => {
  assert.equal(typeof sceneScheduling.createSceneResize, 'function')
  const allocations = []
  const resize = sceneScheduling.createSceneResize({ setDrawingBufferSize: (...args) => allocations.push(args) })
  assert.equal(resize(0, 600, 2), false)
  assert.equal(resize(800, 600, 2), true)
  assert.equal(resize(800, 600, 2), false)
  assert.equal(resize(800, 600, 1.75), true)
  assert.equal(resize(600, 800, 1.75), true)
  assert.deepEqual(allocations, [[800, 600, 2], [800, 600, 1.75], [600, 800, 1.75]])
})

test('critical JavaScript, CSS and fonts stay within the measured release budgets', () => {
  const html = readFileSync('dist/index.html', 'utf8')
  const script = html.match(/<script type="module"[^>]+src="([^"]+)"/)[1]
  assert.ok(gzipSync(readFileSync('dist/' + script.replace(/^\.?\//, ''))).length <= 120_000, 'Initial JS exceeds 120 KB gzip')
  for (const css of readdirSync('dist/assets').filter(file => file.endsWith('.css'))) assert.ok(gzipSync(readFileSync('dist/assets/' + css)).length <= 8_000, 'CSS exceeds 8 KB gzip')
  const fonts = readdirSync('dist/assets').filter(file => file.endsWith('.woff2'))
  assert.equal(fonts.length, 3)
  assert.ok(fonts.reduce((total, file) => total + readFileSync('dist/assets/' + file).length, 0) <= 150_000, 'Fonts exceed 150 KB')
  assert.ok(fonts.some(file => file.startsWith('newsreader-latin-400-opsz-')))
})

test('the initially requested monospace font is discovered before hydration', () => {
  const html = readFileSync('dist/index.html', 'utf8')
  const preload = html.match(/<link rel="preload"[^>]+jetbrains-mono[^>]+>/)
  assert.ok(preload, 'The monospace font must not wait for CSS font discovery')
  assert.ok(html.indexOf(preload[0]) < html.indexOf('<script type="module"'))
  assert.match(preload[0], /as="font"/)
  assert.match(preload[0], /crossorigin/)
})

test('aborted asynchronous scene initialization stops at task boundaries', async () => {
  const controller = new AbortController()
  const pending = yieldForScene(controller.signal)
  controller.abort()
  await assert.rejects(pending, { name: 'AbortError' })
  await assert.rejects(yieldForScene(controller.signal), { name: 'AbortError' })
})

test('shared GPU resources are disposed once, including material arrays', () => {
  let geometryCalls = 0, materialCalls = 0, textureCalls = 0, rendererCalls = 0, instanceCalls = 0
  const geometry = { dispose: () => geometryCalls++ }
  const texture = { dispose: () => textureCalls++ }
  const material = { map: texture, dispose: () => materialCalls++ }
  const instance = { isInstancedMesh: true, geometry, material, dispose: () => instanceCalls++ }
  disposeScene({ dispose: () => rendererCalls++ }, { traverse: visit => {
    visit(instance); visit(instance)
    visit({ geometry, material }); visit({ geometry, material: [material] })
  } })
  assert.deepEqual([geometryCalls, materialCalls, textureCalls, rendererCalls, instanceCalls], [1, 1, 1, 1, 1])
})
