import {
  WebGLRenderer, Scene, PerspectiveCamera, Fog, Color, Group, Object3D, Vector2, Vector3, Euler, Quaternion,
  BoxGeometry, PlaneGeometry, SphereGeometry, InstancedMesh, Mesh, MeshStandardMaterial, MeshBasicMaterial,
  HemisphereLight, DirectionalLight, CanvasTexture, SRGBColorSpace, DoubleSide,
  BufferGeometry, Line, LineBasicMaterial, QuadraticBezierCurve3, Sprite, SpriteMaterial, DynamicDrawUsage,
} from 'three'
import { yieldForScene, disposeScene, createSceneResize } from '../sceneScheduling.js'

// "Code in, subdomain out": real LetItSync code and loose modules at the start,
// built into a three-layer app, shipped to its subdomain, then synced across phones.
// Driven by setProgress(0..1) from the page scroll.

const MONO = '"JetBrains Mono Variable", ui-monospace, Menlo, monospace'
const SANS = '"Inter Variable", system-ui, sans-serif'
const textureCanvas = (width, height) => {
  const canvas = globalThis.document ? document.createElement('canvas') : new OffscreenCanvas(width, height)
  canvas.width = width; canvas.height = height
  return canvas
}

// Real lines from LetItSync (public/app.js and server.js), lightly trimmed.
const SNIPPETS = [
  ['app.js', ['const Clock = {', '  offset: 0, rtt: null,', '  now() { return performance.now() + this.offset },', '  ping() {', "    S.ws.send(JSON.stringify({ type: 'ping',", '      t0: performance.now() }))', '  },']],
  ['app.js', ['function roomPosition() {', '  const p = S.playback', '  if (!S.current) return 0', '  return clamp(p.playing', '    ? (Clock.now() - p.startedAt) / 1000', '    : p.pos, 0, dur)', '}']],
  ['app.js', ['const e = a.currentTime - pos', '// + = we are ahead of the room', 'this.errs.push(e - this.cum)', 'if (this.errs.length > 80)', '  this.errs.shift()', '// last ~8 s of readings']],
  ['server.js', ['function changed(room) {', '  persist(room)', '  broadcast(room, stateMsg(room))', '}', '', "broadcast(room, { type: 'members',", '  members: membersList(room) })']],
  ['app.js', ['const ws = new WebSocket(url)', 'ws.onopen = () => {', '  S.connected = true', '  Clock.burst(12)', '  sendStatus()', '}']],
]

const KW = /\b(const|function|return|if|new|this|let|await|async)\b/g
const STR = /('[^']*'|`[^`]*`)/g
const NUM = /\b\d+\b/g

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

// Paints one line with simple highlighting: keywords, strings, numbers, comments.
function paintLine(ctx, text, x, y) {
  if (text.trim().startsWith('//')) { ctx.fillStyle = '#8e8b82'; ctx.fillText(text, x, y); return }
  const marks = new Array(text.length).fill('#ece9e2')
  for (const [re, col] of [[NUM, '#5db8a6'], [KW, '#e0906f'], [STR, '#e8a55a']]) {
    re.lastIndex = 0
    let m
    while ((m = re.exec(text))) for (let i = m.index; i < m.index + m[0].length; i++) marks[i] = col
  }
  let cx = x
  const advance = ctx.measureText('M').width
  for (let i = 0; i < text.length; i++) {
    ctx.fillStyle = marks[i]
    ctx.fillText(text[i], cx, y)
    cx += advance
  }
}

function codeTexture([file, lines]) {
  const W = 1024, H = 600
  const c = textureCanvas(W, H)
  const ctx = c.getContext('2d')
  roundRect(ctx, 4, 4, W - 8, H - 8, 34)
  ctx.fillStyle = 'rgba(31, 30, 27, 0.94)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(250, 249, 245, 0.12)'
  ctx.lineWidth = 3
  ctx.stroke()
  ctx.font = `500 26px ${MONO}`
  ctx.fillStyle = '#a09d96'
  ctx.fillText(file, 44, 64)
  ctx.fillStyle = 'rgba(250, 249, 245, 0.08)'
  ctx.fillRect(4, 92, W - 8, 2)
  ctx.font = `400 30px ${MONO}`
  lines.forEach((ln, i) => {
    ctx.fillStyle = '#5b5852'
    ctx.fillText(String(i + 1).padStart(2, ' '), 44, 150 + i * 56)
    paintLine(ctx, ln, 110, 150 + i * 56)
  })
  const t = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace
  t.anisotropy = 4
  return t
}

function labelTexture(text, { bg = 'rgba(37, 35, 32, 0.92)', fg = '#faf9f5', accent = null, size = 44 } = {}) {
  const c = textureCanvas(1, 1)
  const ctx = c.getContext('2d')
  ctx.font = `500 ${size}px ${MONO}`
  const w = Math.ceil(ctx.measureText(text).width) + 72 + (accent ? 44 : 0)
  c.width = w; c.height = size + 52
  ctx.font = `500 ${size}px ${MONO}`
  roundRect(ctx, 2, 2, w - 4, c.height - 4, 18)
  ctx.fillStyle = bg
  ctx.fill()
  let x = 36
  if (accent) {
    ctx.fillStyle = accent
    ctx.beginPath(); ctx.arc(x + 8, c.height / 2, 9, 0, Math.PI * 2); ctx.fill()
    x += 44
  }
  ctx.fillStyle = fg
  ctx.textBaseline = 'middle'
  ctx.fillText(text, x, c.height / 2 + 2)
  const t = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace
  return { tex: t, aspect: w / c.height }
}

const clamp01 = (v) => Math.min(1, Math.max(0, v))
const ramp = (v, a, b) => clamp01((v - a) / (b - a))
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)
const mulberry = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }

export async function createBuildScene(canvas, { reducedMotion = false, signal, viewport } = {}) {
  try { await (globalThis.document?.fonts || globalThis.fonts).load(`30px ${MONO}`) } catch {}
  await yieldForScene(signal)

  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
  // Shader-log queries synchronously wait on the GPU; retain them in development.
  renderer.debug.checkShaderErrors = !import.meta.env.PROD
  const resizeBuffer = createSceneResize(renderer)
  const scene = new Scene()
  let initialized = false
  let released = false
  const release = () => {
    if (released) return
    released = true
    disposeScene(renderer, scene)
  }
  signal?.addEventListener('abort', release, { once: true })
  try {
  scene.fog = new Fog(0x000000, 14, 30)
  const camera = new PerspectiveCamera(34, 1, 0.1, 80)

  scene.add(new HemisphereLight(0xfaf3e8, 0x2a2520, 1.6))
  const sun = new DirectionalLight(0xffffff, 2.2)
  sun.position.set(4, 8, 6)
  scene.add(sun)
  const rim = new DirectionalLight(0xcc785c, 1.4)
  rim.position.set(-6, 2, -4)
  scene.add(rim)

  const world = new Group()
  scene.add(world)
  const rand = mulberry(7)

  // ---- modules: 3 layers of 12 x 8 blocks ----
  const COLS = 12, ROWS = 8, LAYERS = 3, N = COLS * ROWS * LAYERS, GAP = 0.3
  const LAYER_Y = [-0.55, 0.2, 0.95]
  const LAYER_COL = [new Color('#3b3732'), new Color('#cc785c'), new Color('#efe9de')]
  const HOT = new Color('#ffb08f')
  const boxGeo = new BoxGeometry(0.25, 0.25, 0.25)
  const boxMat = new MeshStandardMaterial({ roughness: 0.5, metalness: 0.08 })
  const boxes = new InstancedMesh(boxGeo, boxMat, N)
  world.add(boxes)
  const chaos = [], target = [], rot0 = [], delay = [], base = [], heat = new Float32Array(N), bob = []
  for (let i = 0; i < N; i++) {
    const L = Math.floor(i / (COLS * ROWS))
    const k = i % (COLS * ROWS)
    const col = k % COLS, row = Math.floor(k / COLS)
    target.push(new Vector3((col - (COLS - 1) / 2) * GAP, LAYER_Y[L], (row - (ROWS - 1) / 2) * GAP))
    const a = rand() * Math.PI * 2, r = 2.2 + rand() * 5.2
    chaos.push(new Vector3(Math.cos(a) * r * 1.25, -1.6 + rand() * 5, Math.sin(a) * r * 0.7 - 1))
    rot0.push(new Quaternion().setFromEuler(new Euler(rand() * 6, rand() * 6, rand() * 6)))
    delay.push(L * 0.14 + rand() * 0.22)
    base.push(LAYER_COL[L].clone().offsetHSL(0, 0, (rand() - 0.5) * 0.06))
    bob.push(rand() * Math.PI * 2)
    boxes.setColorAt(i, base[i])
  }
  boxes.instanceMatrix.setUsage(DynamicDrawUsage)
  boxes.instanceColor.setUsage(DynamicDrawUsage)
  await yieldForScene(signal)

  // ---- code panels ----
  const panels = []
  for (const [i, s] of SNIPPETS.entries()) {
    const mat = new MeshBasicMaterial({ map: codeTexture(s), transparent: true, side: DoubleSide, toneMapped: false, depthWrite: false })
    const m = new Mesh(new PlaneGeometry(3.3, 1.93), mat)
    const ang = -0.9 + (i / (SNIPPETS.length - 1)) * 1.8
    m.userData.home = new Vector3(Math.sin(ang) * 5.2, 1.3 + (i % 2) * 1.2, Math.cos(ang) * 1.6 + 0.2)
    m.userData.rotY = -ang * 0.55
    m.renderOrder = 10
    world.add(m)
    panels.push(m)
    await yieldForScene(signal)
  }

  // ---- layer labels (visible once built) ----
  const layerNames = ['server', 'logic', 'interface']
  const layerLabels = layerNames.map((n, L) => {
    const { tex, aspect } = labelTexture(n, { size: 40 })
    const s = new Sprite(new SpriteMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false }))
    s.scale.set(0.42 * aspect, 0.42, 1)
    s.position.set(2.75 + 0.21 * aspect, LAYER_Y[L], 0)
    s.material.opacity = 0
    world.add(s)
    return s
  })

  // ---- the address plate ----
  const plateTex = labelTexture('project.strr.tech',{ accent: '#5db872', size: 48 })
  const plate = new Sprite(new SpriteMaterial({ map: plateTex.tex, transparent: true, depthWrite: false, toneMapped: false }))
  plate.scale.set(0.001, 0.001, 1)
  plate.position.set(0, 2.25, 0)
  world.add(plate)

  // ---- devices, links and pulses ----
  const DEV = 4
  const devices = [], links = [], pulses = []
  // Where each phone sits and how big it is. The nearest one is modest; the ones
  // off to the sides and behind are pushed far back and made smaller still.
  const DEVICE_SPOTS = [
    { pos: [1.3, -0.6, 3.4], size: 0.62 },   // nearest the viewer
    { pos: [-6.4, 0.0, 0.4], size: 0.42 },  // far left
    { pos: [5.0, 0.3, -2.8], size: 0.42 },   // far right
    { pos: [-1.8, 0.4, -5.8], size: 0.36 },  // far behind
  ]
  const SCREEN_IDLE = '#2e2b27'
  const SCREEN_LIT = '#a97662' // the coral flash at 70% brightness
  const screenIdle = new Color(SCREEN_IDLE), screenLit = new Color(SCREEN_LIT)
  const bodyMat = new MeshStandardMaterial({ color: '#141413', roughness: 0.35, metalness: 0.3 })
  const bodyGeo = new BoxGeometry(0.62, 1.2, 0.08)
  const screenGeo = new PlaneGeometry(0.52, 1.06)
  const pulseGeo = new SphereGeometry(0.06, 16, 12)
  const pulseMat = new MeshBasicMaterial({ color: '#ffd2bf', toneMapped: false })
  for (let d = 0; d < DEV; d++) {
    const spot = DEVICE_SPOTS[d]
    const g = new Group()
    const body = new Mesh(bodyGeo, bodyMat)
    const screen = new Mesh(screenGeo, new MeshBasicMaterial({ color: SCREEN_IDLE, toneMapped: false }))
    screen.position.z = 0.045
    // The glow stays inside the screen: only the screen itself lights up.
    g.add(body, screen)
    g.position.set(...spot.pos)
    g.scale.setScalar(0.001)
    g.userData = { screen, flash: 0, size: spot.size }
    world.add(g)
    devices.push(g)

    const from = new Vector3(0, 1.95, 0)
    const to = g.position.clone().add(new Vector3(0, 0.62 * spot.size, 0))
    const mid = from.clone().lerp(to, 0.5).add(new Vector3(0, 1.6, 0))
    const curve = new QuadraticBezierCurve3(from, mid, to)
    const pts = curve.getPoints(48)
    const lg = new BufferGeometry().setFromPoints(pts)
    lg.setDrawRange(0, 0)
    const line = new Line(lg, new LineBasicMaterial({ color: '#cc785c', transparent: true, opacity: 0.75 }))
    world.add(line)
    links.push({ line, curve })
    const p = new Mesh(pulseGeo, pulseMat)
    p.visible = false
    world.add(p)
    pulses.push(p)
  }
  await yieldForScene(signal)
  const pulseState = Array.from({ length: DEV }, () => ({ u: 0, dur: 0.9 + Math.random() * 1.1, wait: Math.random() * 2 }))

  // ---- interaction ----
  const ndc = new Vector2(-9, -9)
  let pointerActive = false
  const look = { x: 0, y: 0, tx: 0, ty: 0 }
  const focus = { x: 0, y: 0, tx: 0, ty: 0 }
  const prog = { cur: reducedMotion ? 1 : 0, target: reducedMotion ? 1 : 0 }

  const dummy = new Object3D()
  const q0 = new Quaternion(), q1 = new Quaternion(), tmp = new Vector3(), tmpC = new Color()
  const spinAxis = new Vector3(0.3, 1, 0.2).normalize()

  // Frame-rate independent smoothing: moves `cur` toward `to` at `rate` per second.
  const damp = (cur, to, rate, dt) => cur + (to - cur) * (1 - Math.exp(-rate * dt))
  const easeOut = (x) => 1 - (1 - x) ** 3
  const proj = new Vector3()

  function update(t, dt) {
    prog.cur = damp(prog.cur, prog.target, 3.5, dt)
    const p = prog.cur
    const sBuild = ramp(p, 0.18, 0.5)
    const sShip = ramp(p, 0.52, 0.72)
    // Opening fade: blocks grow in one by one over the first ~2 s.
    const intro = reducedMotion ? 10 : t

    look.x = damp(look.x, look.tx, 3, dt)
    look.y = damp(look.y, look.ty, 3, dt)
    focus.x = damp(focus.x, focus.tx, 6, dt)
    focus.y = damp(focus.y, focus.ty, 6, dt)

    // Camera: close on the loose code, then back and round to see the whole deploy.
    // It no longer drifts on its own; only the scroll moves it.
    const dist = 11.5 + sShip * 3.2
    const orbit = -0.18 + ease(sBuild) * 0.5 + sShip * 0.25
    camera.position.set(Math.sin(orbit) * dist + focus.x, 2.6 + sShip * 1.4 + focus.y, Math.cos(orbit) * dist)
    camera.lookAt(focus.x * 0.9, 0.55 + sShip * 0.2 + focus.y, 0)
    // The scene leans away from the pointer and eases back when it leaves.
    world.rotation.y = -look.x * 0.16
    world.rotation.x = look.y * 0.07
    camera.updateMatrixWorld()
    // Projection needs this group's matrix; rendering updates its children later.
    world.updateWorldMatrix(true, false)

    const hoverOn = pointerActive && sShip < 0.9
    for (let i = 0; i < N; i++) {
      const k = ease(clamp01((sBuild - delay[i]) / 0.5))
      const drift = reducedMotion ? 0 : (1 - k)
      tmp.copy(chaos[i]).lerp(target[i], k)
      tmp.y += Math.sin(Math.PI * k) * 0.9 + Math.sin(t * 0.8 + bob[i]) * 0.12 * drift

      // Hover: measured on the block's resting spot (before any lift), in screen
      // space with a soft falloff, so lifting a block never moves it out from
      // under the pointer. No flicker at the edges.
      let want = 0
      if (hoverOn) {
        proj.copy(tmp).applyMatrix4(world.matrixWorld).project(camera)
        const dx = (proj.x - ndc.x) * camera.aspect, dy = proj.y - ndc.y
        const d = Math.sqrt(dx * dx + dy * dy)
        want = 1 - clamp01((d - 0.03) / 0.14)
        want = want * want * (3 - 2 * want)
      }
      heat[i] = damp(heat[i], want, want > heat[i] ? 10 : 2.5, dt)

      tmp.y += heat[i] * 0.22
      dummy.position.copy(tmp)
      q0.copy(rot0[i])
      if (!reducedMotion) q0.multiply(q1.setFromAxisAngle(spinAxis, t * 0.4 * drift))
      q1.identity()
      dummy.quaternion.copy(q0).slerp(q1, k)
      dummy.scale.setScalar(Math.max(0.001, easeOut(clamp01((intro - 0.2 - bob[i] * 0.16) / 0.9))))
      dummy.updateMatrix()
      boxes.setMatrixAt(i, dummy.matrix)
      boxes.setColorAt(i, tmpC.copy(base[i]).lerp(HOT, heat[i] * 0.85))
    }
    boxes.instanceMatrix.needsUpdate = true
    if (boxes.instanceColor) boxes.instanceColor.needsUpdate = true

    // Code panels float, then get pulled into the build. They tilt away from
    // the pointer and settle back when it leaves; no spinning on their own.
    const panelIn = easeOut(clamp01((intro - 0.1) / 1.4))
    panels.forEach((m, i) => {
      const k = ease(clamp01((sBuild * 1.35 - i * 0.07) / 0.75))
      const h = m.userData.home
      const rise = (1 - panelIn) * 0.6
      m.position.set(h.x * (1 - k), h.y * (1 - k) + 0.3 * k - rise + (reducedMotion ? 0 : Math.sin(t * 0.6 + i) * 0.06 * (1 - k)), h.z * (1 - k))
      m.rotation.set(look.y * 0.22 * (1 - k), m.userData.rotY * (1 - k) - look.x * 0.28 * (1 - k), 0)
      m.scale.setScalar(Math.max(0.001, 1 - k))
      m.material.opacity = (1 - k * k) * panelIn
      m.visible = k < 0.999
    })

    const labelsOn = ramp(sBuild, 0.85, 1) * (1 - ramp(sShip, 0, 0.4))
    layerLabels.forEach((s) => { s.material.opacity = labelsOn })

    const plateK = ease(ramp(sShip, 0.05, 0.45))
    plate.scale.set(Math.max(0.001, 0.62 * plateTex.aspect * plateK), Math.max(0.001, 0.62 * plateK), 1)

    devices.forEach((g, d) => {
      const k = ease(ramp(sShip, 0.3 + d * 0.08, 0.7 + d * 0.08))
      const ud = g.userData
      g.scale.setScalar(Math.max(0.001, k * ud.size))
      // Every phone turns its screen toward the camera, so each one is seen lighting up.
      g.lookAt(camera.position)
      ud.flash = damp(ud.flash, 0, 4, dt)
      ud.screen.material.color.copy(screenIdle).lerp(screenLit, Math.min(1, ud.flash))
    })

    links.forEach(({ line }, d) => {
      const k = ramp(sShip, 0.45 + d * 0.05, 0.85 + d * 0.05)
      line.geometry.setDrawRange(0, Math.floor(49 * k))
    })

    // Pulses: each phone gets its own, at random moments and random speeds,
    // so they arrive independently rather than together.
    const live = sShip > 0.95
    pulses.forEach((pm, d) => {
      const s = pulseState[d]
      if (!live) { pm.visible = false; return }
      if (reducedMotion) { pm.visible = false; return }
      if (s.wait > 0) {
        s.wait -= dt
        pm.visible = false
        return
      }
      s.u += dt / s.dur
      if (s.u >= 1) {
        devices[d].userData.flash = 1
        Object.assign(s, { u: 0, dur: 0.9 + Math.random() * 1.1, wait: 0.2 + Math.random() * 2.4 })
        pm.visible = false
        return
      }
      pm.visible = true
      links[d].curve.getPoint(s.u, pm.position)
    })
  }

  function resize() {
    const w = viewport?.width ?? canvas.clientWidth, h = viewport?.height ?? canvas.clientHeight
    if (!resizeBuffer(w, h, Math.min(viewport?.pixelRatio ?? window.devicePixelRatio ?? 1, 2))) return false
    camera.aspect = w / h
    camera.fov = w / h < 0.8 ? 58 : w / h < 1.3 ? 44 : 34
    camera.updateProjectionMatrix()
    // Tall phone screens: shrink the scene and lift it clear of the caption.
    const narrow = w / h < 0.8
    world.scale.setScalar(narrow ? 0.8 : 1)
    world.position.y = narrow ? 1.1 : 0
    return true
  }

  function setColors({ bg }) {
    const c = new Color(bg)
    renderer.setClearColor(c, 1)
    scene.fog.color.copy(c)
    if (!running) renderOnce()
  }

  function setPointer(nx, ny) {
    if (nx === null) { pointerActive = false; look.tx = look.ty = 0; return }
    ndc.set(nx, ny)
    pointerActive = true
    look.tx = nx * 0.6
    look.ty = ny * 0.4
  }

  function setFocus(nx, ny = 0) {
    const halfH = 12 * Math.tan((camera.fov * Math.PI) / 360)
    focus.tx = -nx * halfH * camera.aspect * 0.9
    focus.ty = -ny * halfH * 0.7
    if (!running) { focus.x = focus.tx; focus.y = focus.ty; renderOnce() }
  }

  function setProgress(v) {
    prog.target = reducedMotion ? 1 : v
    if (!running) { prog.cur = prog.target; renderOnce() }
  }

  let raf = 0, running = false, visible = viewport?.visible ?? true, userPaused = false, last = performance.now()
  let lastT = reducedMotion ? 10 : 0
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000)
    last = now
    lastT = (now - start) / 1000
    update(lastT, dt)
    renderer.render(scene, camera)
    raf = requestAnimationFrame(frame)
  }
  function renderOnce() { update(lastT, 1 / 30); renderer.render(scene, camera) }
  function play() {
    if (running || reducedMotion || userPaused || !visible || globalThis.document?.hidden) return
    running = true
    last = performance.now()
    raf = requestAnimationFrame(frame)
  }
  function pause() { running = false; cancelAnimationFrame(raf) }

  // Compile the same shaders asynchronously instead of blocking the first frame.
  resize()
  await renderer.compileAsync(scene, camera)
  await yieldForScene(signal)
  const start = performance.now()
  const ro = viewport ? null : new ResizeObserver(() => { if (resize() && !running) renderOnce() })
  ro?.observe(canvas)
  const io = viewport ? null : new IntersectionObserver(([e]) => { visible = e.isIntersecting; visible ? play() : pause() })
  io?.observe(canvas)
  const onVis = () => (document.hidden ? pause() : play())
  if (!viewport) document.addEventListener('visibilitychange', onVis)

  renderOnce()
  play()

  initialized = true
  return {
    setColors, setPointer, setFocus, setProgress,
    setViewport(next) { if (viewport) { Object.assign(viewport, next); if (resize() && !running) renderOnce() } },
    setVisible(value) { visible = value; visible ? play() : pause() },
    setPaused(p) { userPaused = p; p ? pause() : play() },
    dispose() {
      pause(); ro?.disconnect(); io?.disconnect()
      if (!viewport) document.removeEventListener('visibilitychange', onVis)
      release()
    },
  }
  } finally {
    signal?.removeEventListener('abort', release)
    if (!initialized) release()
  }
}
