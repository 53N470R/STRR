// The STRR logo: three layers of cubes (server, logic, interface) seen from a
// low camera swung to the left. Pure function returning SVG markup for a
// 100 x 100 viewBox, so the site, the favicon and the exported GIF/MP4 all
// draw the exact same thing.
//
// Animation (when `animated`): each cube gets class "cw" and a delay, and the
// CSS keyframes in styles.css (or the export page) run a diagonal ripple across
// each layer, handed up from bottom to top. One full loop is LOOP seconds.

export const LOOP = 3.6

const ELEV = (14 * Math.PI) / 180 // camera height
const YAW = (30 * Math.PI) / 180 // 45 would be centred; lower swings the camera left
const SIZE = 0.8
const LAYER_GAP = 1.05

// [top, left face, right face]
const CREAM = ['#f7f2e9', '#dcd3c3', '#b3a998']
const CORAL = ['#ea9c81', '#cc785c', '#9d523a']
const DARK_ON_DARK = ['#5c5751', '#3b3732', '#26231f']
const DARK_ON_LIGHT = ['#46413b', '#2d2a26', '#1b1916']
// Bottom layer follows the page theme on the site (see --stack-* in styles.css).
const DARK_THEMED = ['var(--stack-top, #46413b)', 'var(--stack-left, #2d2a26)', 'var(--stack-right, #1b1916)']

const proj = (x, y, z) => [
  x * Math.cos(YAW) - z * Math.sin(YAW),
  -y * Math.cos(ELEV) + (x * Math.sin(YAW) + z * Math.cos(YAW)) * Math.sin(ELEV),
]

/**
 * @param {object} o
 * @param {'themed'|'dark'|'light'} [o.bottom] colour of the server layer
 * @param {number} [o.cols] cubes per layer, across
 * @param {number} [o.rows] cubes per layer, deep
 * @param {boolean} [o.animated]
 * @param {number} [o.pad] empty space around the stack, in viewBox units
 * @param {string} [o.symbolPrefix] unique per SVG; reuse its three cube shapes
 */
export function stackMarkup({ bottom = 'themed', cols = 8, rows = 6, animated = true, pad = 4, symbolPrefix } = {}) {
  const low = bottom === 'dark' ? DARK_ON_DARK : bottom === 'light' ? DARK_ON_LIGHT : DARK_THEMED
  const layers = [low, CORAL, CREAM]
  const depth = (i, j) => i * Math.sin(YAW) + j * Math.cos(YAW)
  const cells = []
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) cells.push([i, j])
  cells.sort((p, q) => depth(p[0], p[1]) - depth(q[0], q[1]))

  const cubes = []
  layers.forEach((pal, li) => {
    const y0 = li * (SIZE + LAYER_GAP)
    for (const [i, j] of cells) {
      const x0 = i, x1 = i + SIZE, z0 = j, z1 = j + SIZE, y1 = y0 + SIZE
      cubes.push({
        li, i, j, pal,
        front: [proj(x0, y0, z1), proj(x1, y0, z1), proj(x1, y1, z1), proj(x0, y1, z1)],
        side: [proj(x1, y0, z0), proj(x1, y0, z1), proj(x1, y1, z1), proj(x1, y1, z0)],
        top: [proj(x0, y1, z0), proj(x1, y1, z0), proj(x1, y1, z1), proj(x0, y1, z1)],
      })
    }
  })

  // Fit into the box.
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity
  for (const c of cubes) for (const f of [c.front, c.side, c.top]) for (const [x, y] of f) {
    if (x < minX) minX = x
    if (x > maxX) maxX = x
    if (y < minY) minY = y
    if (y > maxY) maxY = y
  }
  const s = (100 - pad * 2) / Math.max(maxX - minX, maxY - minY)
  const ox = 50 - ((minX + maxX) / 2) * s
  const oy = 50 - ((minY + maxY) / 2) * s
  const pts = (f) => f.map(([x, y]) => `${(x * s + ox).toFixed(2)},${(y * s + oy).toFixed(2)}`).join(' ')

  // Wave timing scales with grid size so a small favicon grid still spans the loop.
  const step = 0.055 * (14 / (cols + rows))
  if (symbolPrefix) {
    // Orthographic projection gives every cube the same three face shapes.
    // Keep the existing paint order and per-cube ripple, sharing only geometry.
    const defs = layers.map((pal, li) => {
      const c = cubes.find(cube => cube.li === li)
      const [x0, y0] = c.front[0]
      const relative = face => face.map(([x, y]) => `${((x - x0) * s).toFixed(4)},${((y - y0) * s).toFixed(4)}`).join(' ')
      return `<g id="${symbolPrefix}-${li}"><polygon points="${relative(c.front)}" fill="${pal[1]}"/><polygon points="${relative(c.side)}" fill="${pal[2]}"/><polygon points="${relative(c.top)}" fill="${pal[0]}"/></g>`
    }).join('')
    const instances = cubes.map(c => {
      const attrs = animated
        ? ` class="cw" style="animation-delay:${(c.li * 0.85 + (c.i + (rows - 1 - c.j)) * step).toFixed(3)}s"`
        : ''
      const [x, y] = c.front[0]
      return `<use href="#${symbolPrefix}-${c.li}" x="${(x * s + ox).toFixed(4)}" y="${(y * s + oy).toFixed(4)}"${attrs}/>`
    }).join('')
    return `<defs>${defs}</defs>${instances}`
  }
  return cubes.map((c) => {
    const attrs = animated
      ? ` class="cw" style="animation-delay:${(c.li * 0.85 + (c.i + (rows - 1 - c.j)) * step).toFixed(3)}s"`
      : ''
    return `<g${attrs}><polygon points="${pts(c.front)}" fill="${c.pal[1]}"/><polygon points="${pts(c.side)}" fill="${c.pal[2]}"/><polygon points="${pts(c.top)}" fill="${c.pal[0]}"/></g>`
  }).join('')
}

// The ripple keyframes, shared by the site stylesheet and the export page.
export const RIPPLE_CSS = `
.cw { animation: strr-ripple ${LOOP}s cubic-bezier(.37,0,.63,1) infinite; }
@keyframes strr-ripple {
  0%, 30%, 100% { transform: translateY(0); filter: brightness(1); }
  9% { transform: translateY(-2.6px); filter: brightness(1.2); }
  18% { transform: translateY(.3px); filter: brightness(1.02); }
  24% { transform: translateY(0); filter: brightness(1); }
}`
