import test from 'node:test'
import assert from 'node:assert/strict'
import { stackMarkup } from '../src/components/logoStack.js'

function readInstances(markup) {
  const shapes = new Map([...markup.matchAll(/<g id="([^"]+)">([\s\S]*?)<\/g>/g)].map(([, id, body]) => [id,
    [...body.matchAll(/<polygon points="([^"]+)" fill="([^"]+)"/g)].map(([, points, fill]) => ({
      points: points.split(' ').map(point => point.split(',').map(Number)), fill,
    })),
  ]))
  return [...markup.matchAll(/<use([^>]+)\/>/g)].map(([, attributes]) => {
    const get = name => attributes.match(new RegExp(`(?:^| )${name}="([^"]+)"`))?.[1]
    const shape = shapes.get(get('href').slice(1))
    assert.ok(shape, 'Every instance must reference a shape in the same SVG')
    const x = Number(get('x')), y = Number(get('y'))
    return { delay: get('style')?.match(/animation-delay:([\d.]+)s/)?.[1],
      faces: shape.map(face => ({ fill: face.fill, points: face.points.map(([px, py]) => [px + x, py + y]) })) }
  })
}

test('reused brand cubes keep the original geometry, palette, depth order and ripple delays', () => {
  const markup = stackMarkup({ symbolPrefix: 'brand-a' })
  const cubes = readInstances(markup)
  assert.equal(cubes.length, 144, 'All 144 visible cubes must remain')
  assert.equal((markup.match(/<polygon /g) || []).length, 9, 'Three faces are shared once per color layer')
  const fixtures = [
    [0, '0.275', 'var(--stack-left, #2d2a26)', [[27.82, 62.12], [34.42, 63.04], [34.42, 55.64], [27.82, 54.72]]],
    [1, '0.330', 'var(--stack-left, #2d2a26)', [[36.07, 63.27], [42.68, 64.19], [42.68, 56.79], [36.07, 55.87]]],
    [47, '0.385', 'var(--stack-left, #2d2a26)', [[61.76, 80.17], [68.37, 81.09], [68.37, 73.69], [61.76, 72.77]]],
    [48, '1.125', '#cc785c', [[27.82, 45.01], [34.42, 45.93], [34.42, 38.54], [27.82, 37.61]]],
    [96, '1.975', '#dcd3c3', [[27.82, 27.91], [34.42, 28.83], [34.42, 21.43], [27.82, 20.51]]],
    [143, '2.085', '#dcd3c3', [[61.76, 45.96], [68.37, 46.88], [68.37, 39.48], [61.76, 38.56]]],
  ]
  for (const [index, delay, fill, points] of fixtures) {
    assert.equal(cubes[index].delay, delay)
    assert.equal(cubes[index].faces[0].fill, fill)
    assert.equal(cubes[index].faces.length, 3)
    points.forEach((point, vertex) => point.forEach((coordinate, axis) => {
      assert.ok(Math.abs(cubes[index].faces[0].points[vertex][axis] - coordinate) <= 0.011,
        `Cube ${index}, vertex ${vertex}, axis ${axis} must retain its position`)
    }))
  }
  assert.deepEqual(cubes[0].faces.map(face => face.fill), [
    'var(--stack-left, #2d2a26)', 'var(--stack-right, #1b1916)', 'var(--stack-top, #46413b)',
  ])
  assert.deepEqual(cubes[48].faces.map(face => face.fill), ['#cc785c', '#9d523a', '#ea9c81'])
  assert.deepEqual(cubes[96].faces.map(face => face.fill), ['#dcd3c3', '#b3a998', '#f7f2e9'])
})

test('each compact logo references its own shapes and still supports a still one-cube grid', () => {
  for (const symbolPrefix of ['header-brand', 'footer-brand', 'menu-brand']) {
    const markup = stackMarkup({ symbolPrefix, cols: 1, rows: 1, animated: false })
    const references = [...markup.matchAll(/href="#([^"]+)"/g)].map(([, id]) => id)
    assert.equal(references.length, 3)
    assert.ok(references.every(id => id.startsWith(symbolPrefix + '-')))
    assert.ok(!markup.includes('animation-delay'))
    assert.equal(readInstances(markup).length, 3)
  }
})

test('standalone logo exports keep their existing self-contained polygon markup', () => {
  const markup = stackMarkup({ animated: false })
  assert.equal((markup.match(/<polygon /g) || []).length, 432)
  assert.ok(!markup.includes('<use') && !markup.includes('animation-delay'))
})
