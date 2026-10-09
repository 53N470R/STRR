import {
  WebGLRenderer, Scene, PerspectiveCamera, Color, Group, Vector3, BufferGeometry, BufferAttribute,
  Points, PointsMaterial, LineSegments, LineBasicMaterial, CanvasTexture, AdditiveBlending,
} from 'three'
import { createSceneResize } from '../sceneScheduling.js'

// Background for the team section: a slow 3D network. Three coral hubs (one per
// teammate) sit among many small nodes; sparks travel along the links between
// them. Nodes near the pointer light up and reach out to it. Everything sits
// behind a solid panel, so only the edges of the network show around it.

const N = 170 // ordinary nodes
const HUBS = 3
const LINK_DIST = 3.1
const MAX_POINTER_LINKS = 10
const SPARKS = 26

const mulberry = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
const damp = (cur, to, rate, dt) => cur + (to - cur) * (1 - Math.exp(-rate * dt))

function dotTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const x = c.getContext('2d')
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32)
  g.addColorStop(0, 'rgba(255,255,255,1)')
  g.addColorStop(0.45, 'rgba(255,255,255,.9)')
  g.addColorStop(0.6, 'rgba(255,255,255,.25)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  x.fillStyle = g
  x.fillRect(0, 0, 64, 64)
  return new CanvasTexture(c)
}

export function createTeamScene(canvas, { reducedMotion = false } = {}) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' })
  renderer.debug.checkShaderErrors = !import.meta.env.PROD
  const resizeBuffer = createSceneResize(renderer)
  renderer.setClearColor(0x000000, 0)
  const scene = new Scene()
  const camera = new PerspectiveCamera(50, 1, 0.1, 100)
  camera.position.set(0, 0, 16)
  const world = new Group()
  scene.add(world)
  const rand = mulberry(11)
  const tex = dotTexture()

  // ---- nodes: spread in a wide slab so they fill the space around the panel ----
  const home = [], phase = []
  for (let i = 0; i < N; i++) {
    home.push(new Vector3((rand() - 0.5) * 30, (rand() - 0.5) * 16, (rand() - 0.5) * 8 - 1))
    phase.push(rand() * Math.PI * 2)
  }
  // Hubs sit in the margins: left, right and above-right of where the panel is.
  const hubHome = [new Vector3(-11.5, 2.5, 0.5), new Vector3(11, -2.2, 0.8), new Vector3(6.5, 6.4, -0.5)]
  const all = home.concat(hubHome)
  const pos = all.map((v) => v.clone())

  const nodeGeo = new BufferGeometry()
  const nodeArr = new Float32Array(N * 3)
  const nodeCol = new Float32Array(N * 3)
  nodeGeo.setAttribute('position', new BufferAttribute(nodeArr, 3))
  nodeGeo.setAttribute('color', new BufferAttribute(nodeCol, 3))
  const nodeMat = new PointsMaterial({ size: 0.36, map: tex, vertexColors: true, transparent: true, depthWrite: false, sizeAttenuation: true })
  world.add(new Points(nodeGeo, nodeMat))

  const hubGeo = new BufferGeometry()
  const hubArr = new Float32Array(HUBS * 3)
  hubGeo.setAttribute('position', new BufferAttribute(hubArr, 3))
  const hubMat = new PointsMaterial({ size: 1.1, map: tex, color: '#cc785c', transparent: true, depthWrite: false })
  world.add(new Points(hubGeo, hubMat))
  const haloMat = new PointsMaterial({ size: 2.2, map: tex, color: '#cc785c', transparent: true, opacity: 0.32, depthWrite: false, blending: AdditiveBlending })
  world.add(new Points(hubGeo, haloMat))

  // ---- links between neighbours (fixed pairs, positions follow the drift) ----
  const pairs = []
  for (let a = 0; a < all.length; a++) for (let b = a + 1; b < all.length; b++) {
    const d = all[a].distanceTo(all[b])
    if (d < (a >= N || b >= N ? LINK_DIST * 1.9 : LINK_DIST)) pairs.push([a, b, d])
  }
  const linkGeo = new BufferGeometry()
  const linkArr = new Float32Array(pairs.length * 6)
  linkGeo.setAttribute('position', new BufferAttribute(linkArr, 3))
  const linkMat = new LineBasicMaterial({ transparent: true, opacity: 0.13, depthWrite: false })
  world.add(new LineSegments(linkGeo, linkMat))

  // Pointer links: drawn from a point under the pointer to the nearest nodes.
  const ptrGeo = new BufferGeometry()
  const ptrArr = new Float32Array(MAX_POINTER_LINKS * 6)
  ptrGeo.setAttribute('position', new BufferAttribute(ptrArr, 3))
  const ptrMat = new LineBasicMaterial({ color: '#cc785c', transparent: true, opacity: 0, depthWrite: false })
  world.add(new LineSegments(ptrGeo, ptrMat))

  // ---- sparks: travel hub to hub along a path of links, like work passed between people ----
  const adj = all.map(() => [])
  pairs.forEach(([a, b]) => { adj[a].push(b); adj[b].push(a) })
  const sparkGeo = new BufferGeometry()
  const sparkArr = new Float32Array(SPARKS * 3)
  sparkGeo.setAttribute('position', new BufferAttribute(sparkArr, 3))
  const sparkMat = new PointsMaterial({ size: 0.34, map: tex, color: '#f2a88c', transparent: true, depthWrite: false, blending: AdditiveBlending })
  world.add(new Points(sparkGeo, sparkMat))
  const sparks = []
  const newSpark = (s) => {
    // Start at a hub and walk from node to node, preferring steps toward another hub.
    const from = N + Math.floor(rand() * HUBS)
    let goal = N + Math.floor(rand() * HUBS)
    if (goal === from) goal = N + ((goal - N + 1) % HUBS)
    const path = [from]
    let cur = from
    for (let k = 0; k < 40 && cur !== goal; k++) {
      const opts = adj[cur].filter((n) => !path.includes(n))
      if (!opts.length) break
      opts.sort((p, q) => all[p].distanceTo(all[goal]) - all[q].distanceTo(all[goal]))
      cur = opts[Math.min(opts.length - 1, Math.floor(rand() * 1.6))]
      path.push(cur)
    }
    Object.assign(s, { path, seg: 0, t: rand(), speed: 1.4 + rand() * 1.2 })
  }
  for (let i = 0; i < SPARKS; i++) { const s = {}; newSpark(s); sparks.push(s) }

  // ---- interaction ----
  const pointer = { x: 0, y: 0, tx: 0, ty: 0, active: false, strength: 0 }
  const ptrWorld = new Vector3()
  const heat = new Float32Array(N)
  const base = new Color(), hot = new Color('#cc785c'), tmp = new Vector3()

  function setColors({ ink }) {
    base.set(ink)
    linkMat.color.set(ink)
  }

  function update(t, dt) {
    pointer.x = damp(pointer.x, pointer.tx, 4, dt)
    pointer.y = damp(pointer.y, pointer.ty, 4, dt)
    pointer.strength = damp(pointer.strength, pointer.active ? 1 : 0, 4, dt)
    // The network leans away from the pointer and turns very slowly on its own.
    world.rotation.y = -pointer.x * 0.18 + (reducedMotion ? 0 : Math.sin(t * 0.05) * 0.08)
    world.rotation.x = pointer.y * 0.1

    for (let i = 0; i < all.length; i++) {
      const h = all[i], p = pos[i]
      const w = reducedMotion ? 0 : 1
      const ph = i < N ? phase[i] : i * 2.1
      p.set(h.x + Math.sin(t * 0.3 + ph) * 0.35 * w, h.y + Math.cos(t * 0.25 + ph * 1.3) * 0.3 * w, h.z + Math.sin(t * 0.2 + ph * 0.7) * 0.4 * w)
    }

    // Pointer position on the z = 0 plane, in the world group's space.
    ptrWorld.set(pointer.x, pointer.y, 0.5).unproject(camera)
    tmp.copy(ptrWorld).sub(camera.position).normalize()
    const dist = -camera.position.z / tmp.z
    ptrWorld.copy(camera.position).addScaledVector(tmp, dist)
    world.worldToLocal(ptrWorld)

    // Nodes near the pointer glow; the nearest ones get a line to it.
    const near = []
    for (let i = 0; i < N; i++) {
      const d = pointer.active ? pos[i].distanceTo(ptrWorld) : Infinity
      const want = pointer.active ? Math.max(0, 1 - d / 3.6) : 0
      heat[i] = damp(heat[i], want, want > heat[i] ? 8 : 2, dt)
      if (pointer.active && d < 4.2) near.push([d, i])
      const c = tmp.set(base.r, base.g, base.b).lerp(hot, heat[i])
      nodeCol[i * 3] = c.x; nodeCol[i * 3 + 1] = c.y; nodeCol[i * 3 + 2] = c.z
      nodeArr[i * 3] = pos[i].x; nodeArr[i * 3 + 1] = pos[i].y; nodeArr[i * 3 + 2] = pos[i].z
    }
    near.sort((a, b) => a[0] - b[0])
    for (let k = 0; k < MAX_POINTER_LINKS; k++) {
      const n = near[k]
      const q = n ? pos[n[1]] : ptrWorld
      const offset = k * 6
      ptrArr[offset] = ptrWorld.x; ptrArr[offset + 1] = ptrWorld.y; ptrArr[offset + 2] = ptrWorld.z
      ptrArr[offset + 3] = q.x; ptrArr[offset + 4] = q.y; ptrArr[offset + 5] = q.z
    }
    ptrMat.opacity = 0.55 * pointer.strength

    for (let h = 0; h < HUBS; h++) {
      const p = pos[N + h]
      const offset = h * 3
      hubArr[offset] = p.x; hubArr[offset + 1] = p.y; hubArr[offset + 2] = p.z
    }
    // Hubs breathe gently, out of step with each other.
    haloMat.size = 2.2 + (reducedMotion ? 0 : Math.sin(t * 1.4) * 0.35)

    pairs.forEach(([a, b], k) => {
      const A = pos[a], B = pos[b]
      const offset = k * 6
      linkArr[offset] = A.x; linkArr[offset + 1] = A.y; linkArr[offset + 2] = A.z
      linkArr[offset + 3] = B.x; linkArr[offset + 4] = B.y; linkArr[offset + 5] = B.z
    })

    sparks.forEach((s, k) => {
      if (!reducedMotion) s.t += dt * s.speed
      while (s.t >= 1) {
        s.t -= 1
        s.seg++
        if (s.seg >= s.path.length - 1) { newSpark(s); s.t = 0 }
      }
      const a = pos[s.path[s.seg]], b = pos[s.path[Math.min(s.seg + 1, s.path.length - 1)]]
      tmp.copy(a).lerp(b, s.t)
      const offset = k * 3
      sparkArr[offset] = tmp.x; sparkArr[offset + 1] = tmp.y; sparkArr[offset + 2] = tmp.z
    })

    nodeGeo.attributes.position.needsUpdate = true
    nodeGeo.attributes.color.needsUpdate = true
    hubGeo.attributes.position.needsUpdate = true
    linkGeo.attributes.position.needsUpdate = true
    ptrGeo.attributes.position.needsUpdate = true
    sparkGeo.attributes.position.needsUpdate = true
  }

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight
    if (!resizeBuffer(w, h, Math.min(window.devicePixelRatio || 1, 2))) return false
    camera.aspect = w / h
    // Keep the network's width filling the section on any screen shape.
    camera.position.z = w / h < 1 ? 26 : 16
    camera.updateProjectionMatrix()
    return true
  }

  let raf = 0, running = false, visible = false, last = performance.now(), lastT = 0
  const start = performance.now()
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
    if (running || reducedMotion || !visible || document.hidden) return
    running = true
    last = performance.now()
    raf = requestAnimationFrame(frame)
  }
  function pause() { running = false; cancelAnimationFrame(raf) }

  const ro = new ResizeObserver(() => { if (resize() && !running) renderOnce() })
  ro.observe(canvas)
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; visible ? play() : pause() })
  io.observe(canvas)
  const onVis = () => (document.hidden ? pause() : play())
  document.addEventListener('visibilitychange', onVis)
  resize()
  renderOnce()

  return {
    setColors(c) { setColors(c); if (!running) renderOnce() },
    setPointer(nx, ny) {
      if (nx === null) { pointer.active = false; pointer.tx = pointer.ty = 0; return }
      pointer.active = true
      pointer.tx = nx
      pointer.ty = ny
      if (!running) renderOnce()
    },
    dispose() {
      pause(); ro.disconnect(); io.disconnect()
      document.removeEventListener('visibilitychange', onVis)
      scene.traverse((o) => { o.geometry?.dispose(); o.material?.dispose() })
      tex.dispose()
      renderer.dispose()
    },
  }
}

