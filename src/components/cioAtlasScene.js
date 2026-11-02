import {
  WebGLRenderer, Scene, PerspectiveCamera, Color, Group, Vector3, Mesh, Line, LineSegments,
  BufferGeometry, Float32BufferAttribute, SphereGeometry, TorusGeometry, CylinderGeometry,
  CircleGeometry, BoxGeometry, EdgesGeometry, MeshStandardMaterial, DynamicDrawUsage,
  MeshBasicMaterial, LineBasicMaterial, HemisphereLight, DirectionalLight,
} from 'three'
import { createSceneResize, disposeScene } from '../sceneScheduling.js'
import { cioAtlas } from '../data.js'
import { advanceSpring, springSettled } from './atlasMotion.js'
import './cioAtlasScene.css'

const clamp = (value, min = 0, max = 1) => Math.max(min, Math.min(max, value))
const smooth = value => { const p = clamp(value); return p * p * (3 - 2 * p) }
const spring = position => ({ position, velocity: 0 })
const LENSES = [
  { pitch: -.14, yaw: .18, nodes: [[-1.72, 1.05, .55], [1.72, 1.05, -.25], [-1.72, -1.05, -.35], [1.72, -1.05, .6]] },
  { pitch: .13, yaw: .72, nodes: [[-1.74, .98, -.15], [1.70, 1.12, .55], [-1.70, -1.08, .55], [1.76, -.98, -.2]] },
  { pitch: -.1, yaw: -.46, nodes: [[-1.7, 1.1, .35], [1.8, .98, -.1], [-1.76, -.98, .1], [1.7, -1.1, .5]] },
]

// A finite assembly sequence and input-driven springs; no ambient render loop.
export function createAtlasScene(host, settings, onFailure) {
  const renderer = new WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' })
  const canvas = renderer.domElement
  canvas.setAttribute('aria-hidden', 'true'); canvas.dataset.animating = 'false'
  host.appendChild(canvas)
  const scene = new Scene(), root = new Group(), camera = new PerspectiveCamera(38, 1, .1, 40)
  camera.position.z = 6.2
  scene.add(root, new HemisphereLight(0xffffff, 0x46575f, 2))
  const key = new DirectionalLight(0xffffff, 3)
  key.position.set(-3, 4, 5); scene.add(key)
  const gold = new MeshStandardMaterial({ metalness: .62, roughness: .3 })
  const panel = new MeshStandardMaterial({ metalness: .18, roughness: .55 })
  const wire = new LineBasicMaterial({ transparent: true, opacity: .36 })
  const glass = new MeshBasicMaterial({ transparent: true, opacity: .1, depthWrite: false })
  const signalMaterial = new MeshBasicMaterial()
  root.add(new Mesh(new SphereGeometry(1.12, 32, 20), glass))
  const circlePoints = []
  for (let i = 0; i <= 96; i++) {
    const a = i / 96 * Math.PI * 2
    circlePoints.push(new Vector3(Math.cos(a) * 1.13, Math.sin(a) * 1.13, 0))
  }
  const circleGeometry = new BufferGeometry().setFromPoints(circlePoints)
  for (let i = 0; i < 4; i++) {
    const line = new Line(circleGeometry, wire)
    line.rotation.y = i * Math.PI / 4; root.add(line)
  }
  for (const latitude of [-.58, 0, .58]) {
    const line = new Line(circleGeometry, wire)
    line.rotation.x = Math.PI / 2; line.position.y = latitude
    line.scale.setScalar(Math.sqrt(1 - (latitude / 1.13) ** 2)); root.add(line)
  }
  const rings = [1.3, 1.46, 1.6].map((radius, i) => {
    const group = new Group()
    group.add(new Mesh(new TorusGeometry(radius, i === 2 ? .012 : .018, 8, 128), gold))
    group.rotation.set(.55 + i * .67, .25 + i * .62, i * .42)
    root.add(group)
    return { group, angle: spring(group.rotation.x), base: group.rotation.x }
  })
  const hub = new Group(), coin = new Mesh(new CylinderGeometry(.64, .64, .16, 64), gold)
  coin.rotation.x = Math.PI / 2; hub.add(coin)
  const face = new Mesh(new CircleGeometry(.60, 64), panel)
  face.position.z = .086; hub.add(face); scene.add(hub)
  const nodeGeometry = new BoxGeometry(1.38, .5, .1), edgeGeometry = new EdgesGeometry(nodeGeometry)
  const signalGeometry = new SphereGeometry(.035, 10, 8)
  const nodes = LENSES[0].nodes.map(position => {
    const group = new Group(), material = new LineBasicMaterial({ transparent: true, opacity: .6 })
    group.add(new Mesh(nodeGeometry, panel), new LineSegments(edgeGeometry, material))
    group.position.set(...position); scene.add(group)
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new Float32BufferAttribute(new Float32Array(33 * 3), 3).setUsage(DynamicDrawUsage))
    const route = new Line(geometry, material), signal = new Mesh(signalGeometry, signalMaterial)
    signal.visible = false; scene.add(route, signal)
    return { group, geometry, material, signal, start: group.position.clone(), target: group.position.clone(), focus: spring(0) }
  })
  const labels = [...host.querySelectorAll('.atlas-label')], projected = new Vector3()
  const yaw = spring(.18), pitch = spring(-.14), born = performance.now()
  const resizeBuffer = createSceneResize(renderer), events = new AbortController()
  let config = settings, index = -1, frame = 0, disposed = false, burst = -10000, previous = 0
  let width = 1, height = 1, targetYaw = .18, targetPitch = -.14, orbitYaw = .18, orbitPitch = -.14
  let drag = null, focused = -1, intro = true, pointerX = 0, pointerY = 0
  function colors() {
    const style = getComputedStyle(host), color = name => style.getPropertyValue(`--cio-${name}`).trim()
    gold.color.set(color('accent')); panel.color.set(color('panel')); glass.color.set(color('panel'))
    wire.color.set(color('accent')); signalMaterial.color.set(color('accent'))
    nodes.forEach(node => node.material.color.set(color('accent')))
    renderer.setClearColor(new Color(color('panel')), 0); wake()
  }
  function advance(state, target, delta) {
    if (config.reduce) { state.position = target; state.velocity = 0 }
    else advanceSpring(state, target, delta)
  }
  function routePoint(out, end, t, arc) {
    out.set(end.x * t, end.y * t, end.z * t + Math.sin(t * Math.PI) * arc)
  }
  function render(time = performance.now()) {
    frame = 0
    if (disposed || !config.enabled) { canvas.dataset.animating = 'false'; return }
    const delta = clamp((time - previous) / 1000, .001, .05); previous = time
    advance(yaw, targetYaw, delta); advance(pitch, targetPitch, delta)
    const age = config.reduce ? 3 : Math.max(0, (time - burst) / 1000)
    const assembly = smooth(age / 1.1)
    root.rotation.set(pitch.position, yaw.position, 0)
    const arrivalAge = config.reduce ? 3 : Math.max(0, (time - born) / 1000)
    root.scale.setScalar(.8 + .2 * smooth(arrivalAge / 1.1))
    hub.rotation.set(-.07 + pointerY * .025, .08 + pointerX * .025, 0)
    hub.position.z = 1.65 + Math.sin(assembly * Math.PI) * .04
    key.position.set(-3 + pointerX * .7, 4 - pointerY * .5, 5)
    let moving = !springSettled(yaw, targetYaw) || !springSettled(pitch, targetPitch), signals = 0
    rings.forEach((ring, i) => {
      const target = ring.base + [0, .42, -.35][Math.max(index, 0)] * (i % 2 ? -1 : 1)
      advance(ring.angle, target, delta)
      ring.group.rotation.x = ring.angle.position
      ring.group.scale.setScalar(.72 + .28 * smooth((arrivalAge - i * .06) / .9))
      moving ||= !springSettled(ring.angle, target)
    })
    nodes.forEach((node, i) => {
      const progress = smooth((age - i * .065) / .78), targetFocus = !config.reduce && focused === i ? 1 : 0
      advance(node.focus, targetFocus, delta)
      node.group.position.lerpVectors(node.start, node.target, progress)
      node.group.position.z += Math.sin(progress * Math.PI) * .2 + node.focus.position * .18
      node.group.scale.setScalar(.8 + .2 * smooth((arrivalAge - i * .065) / .78) + node.focus.position * .025)
      node.group.rotation.set(-pitch.position * .15, Math.sin(yaw.position) * -.1, 0)
      const arc = .48 + i * .07 + Math.max(index, 0) * .12
      for (let j = 0; j <= 32; j++) {
        routePoint(projected, node.group.position, j / 32, arc)
        node.geometry.attributes.position.setXYZ(j, projected.x, projected.y, projected.z)
      }
      node.geometry.attributes.position.needsUpdate = true
      node.geometry.setDrawRange(0, Math.ceil(33 * smooth((age - .12 - i * .065) / .55)))
      const travel = (age - .34 - i * .075) / .65
      node.signal.visible = !config.reduce && travel > 0 && travel < 1
      if (node.signal.visible) {
        routePoint(node.signal.position, node.group.position, 1 - smooth(travel), arc)
        signals++
      }
      node.material.opacity = .52 + node.focus.position * .45
      labels[i].dataset.focused = String(targetFocus === 1)
      moving ||= !springSettled(node.focus, targetFocus)
    })
    camera.updateMatrixWorld(); renderer.render(scene, camera)
    nodes.forEach((node, i) => {
      node.group.getWorldPosition(projected).project(camera)
      labels[i].style.left = `${(projected.x * .5 + .5) * width}px`
      labels[i].style.top = `${(-projected.y * .5 + .5) * height}px`
    })
    moving = !config.reduce && (moving || age < 1.35)
    canvas.dataset.orientation = `${pitch.position.toFixed(4)},${yaw.position.toFixed(4)}`
    canvas.dataset.signals = String(signals)
    canvas.dataset.phase = age < 1.35 ? 'assembling' : 'settled'
    canvas.dataset.animating = String(moving)
    if (moving) frame = requestAnimationFrame(render)
  }
  function wake() {
    if (!disposed && config.enabled && !frame) {
      previous = performance.now(); frame = requestAnimationFrame(render)
    }
  }
  function resize() {
    // Perspective transforms must not change the buffer or projection dimensions.
    width = host.clientWidth; height = host.clientHeight
    host.style.setProperty('--atlas-hub-size', `${height * .4}px`)
    if (resizeBuffer(width, height, Math.min(devicePixelRatio || 1, 3))) {
      camera.aspect = width / height; camera.updateProjectionMatrix(); wake()
    }
  }
  const observer = new ResizeObserver(resize); observer.observe(host)
  window.addEventListener('resize', resize, { signal: events.signal })
  const theme = new MutationObserver(colors)
  theme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
  host.addEventListener('pointerdown', event => {
    if (config.reduce) return
    const time = event.timeStamp
    drag = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, yaw: targetYaw, pitch: targetPitch, previousX: event.clientX, time, velocity: 0 }
    host.setPointerCapture(event.pointerId)
    canvas.dataset.dragging = 'true'; host.dataset.dragging = 'true'
  }, { signal: events.signal })
  host.addEventListener('pointermove', event => {
    if (config.reduce || (!drag && event.pointerType === 'touch')) return
    const box = host.getBoundingClientRect()
    pointerX = clamp((event.clientX - box.left) / box.width * 2 - 1, -1, 1)
    pointerY = clamp((event.clientY - box.top) / box.height * 2 - 1, -1, 1)
    if (drag) {
      const elapsed = Math.max(.008, (event.timeStamp - drag.time) / 1000)
      const velocity = (event.clientX - drag.previousX) / box.width * 2.9 / elapsed
      drag.velocity = clamp(drag.velocity * .6 + velocity * .4, -2.8, 2.8)
      drag.previousX = event.clientX; drag.time = event.timeStamp
      targetYaw = drag.yaw + (event.clientX - drag.x) / box.width * 2.9
      targetPitch = clamp(drag.pitch + (event.clientY - drag.y) / box.height, -.65, .65)
    } else {
      targetYaw = orbitYaw + pointerX * .26
      targetPitch = clamp(orbitPitch + pointerY * .15, -.65, .65)
    }
    wake()
  }, { signal: events.signal })
  function release(event) {
    if (drag) {
      const fresh = event.timeStamp - drag.time < 100
      orbitYaw = targetYaw + (event.type === 'pointerup' && fresh ? drag.velocity * .18 : 0)
      orbitPitch = targetPitch; targetYaw = orbitYaw
    }
    drag = null; canvas.dataset.dragging = 'false'; host.dataset.dragging = 'false'; wake()
  }
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) host.addEventListener(event, release, { signal: events.signal })
  host.addEventListener('pointerleave', () => {
    if (!drag) { pointerX = 0; pointerY = 0; focused = -1; targetYaw = orbitYaw; targetPitch = orbitPitch; wake() }
  }, { signal: events.signal })
  host.addEventListener('pointerover', event => {
    const label = event.target instanceof Element ? event.target.closest('.atlas-label') : null
    if (label && !config.reduce) { focused = Number(label.dataset.node); wake() }
  }, { signal: events.signal })
  host.addEventListener('pointerout', event => {
    const next = event.relatedTarget instanceof Element ? event.relatedTarget.closest('.atlas-label') : null
    if (!next) { focused = -1; wake() }
  }, { signal: events.signal })
  canvas.addEventListener('webglcontextlost', event => { event.preventDefault(); onFailure() }, { signal: events.signal })
  colors(); resize()
  return {
    update(next) {
      config = next
      if (index !== next.active) {
        intro = index < 0; index = next.active
        const lens = LENSES[index]
        orbitYaw = lens.yaw; orbitPitch = lens.pitch; targetYaw = orbitYaw; targetPitch = orbitPitch
        nodes.forEach((node, i) => {
          node.start.copy(node.group.position)
          node.target.set(...lens.nodes[i])
          if (intro) node.start.set(node.target.x * .4, node.target.y * .4, -.6)
        })
        focused = -1; burst = performance.now(); canvas.dataset.lens = cioAtlas.lenses[index].id
      }
      if (next.reduce) {
        const pointer = drag?.pointerId
        focused = -1; pointerX = 0; pointerY = 0; drag = null
        canvas.dataset.dragging = 'false'; host.dataset.dragging = 'false'
        if (pointer !== undefined && host.hasPointerCapture(pointer)) host.releasePointerCapture(pointer)
      }
      if (!next.enabled) { cancelAnimationFrame(frame); frame = 0; canvas.dataset.animating = 'false' }
      else wake()
    },
    dispose() {
      disposed = true; cancelAnimationFrame(frame); events.abort(); observer.disconnect(); theme.disconnect()
      disposeScene(renderer, scene); renderer.forceContextLoss(); canvas.remove()
    },
  }
}
