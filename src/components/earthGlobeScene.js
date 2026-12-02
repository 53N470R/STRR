import * as THREE from 'three'
import { createSceneResize } from '../sceneScheduling.js'

export function mountEarthGlobe(host, { compact = false } = {}) {
  let disposed = false, contextLost = false, frame = 0, previous = 0, drag = null
  let state = { visible: false, reduced: true, paused: false, view: 'surface' }
  const life = new AbortController()
  const on = (target, name, fn) => target.addEventListener(name, fn, { signal: life.signal })
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' })
  renderer.setClearColor(0, 0)
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.15
  const canvas = renderer.domElement
  canvas.setAttribute('aria-hidden', 'true')
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(36, 1, .1, 20)
  camera.position.z = 3.7
  scene.add(new THREE.AmbientLight(0xc9e3f1, 1.4))
  const sun = new THREE.DirectionalLight(0xffffff, 2.8)
  sun.position.set(-3, 3, 5); scene.add(sun)
  const root = new THREE.Group(), axis = new THREE.Group()
  axis.rotation.z = THREE.MathUtils.degToRad(23.4)
  root.add(axis); scene.add(root)
  const material = new THREE.MeshPhongMaterial({ color: 0xffffff, shininess: 8, specular: 0x142c3c })
  const geometry = new THREE.SphereGeometry(1, compact ? 40 : 64, compact ? 28 : 48)
  const globe = new THREE.Mesh(geometry, material)
  globe.rotation.y = -.8; axis.add(globe)
  const atmosphereGeometry = new THREE.SphereGeometry(1.025, 40, 28)
  const atmosphereMaterial = new THREE.ShaderMaterial({
    vertexShader: 'varying vec3 n; void main(){n=normalize(normalMatrix*normal); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader: 'varying vec3 n; void main(){float a=pow(1.0-abs(normalize(n).z),3.0)*0.32; gl_FragColor=vec4(0.28,0.65,0.86,a);}',
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  })
  axis.add(new THREE.Mesh(atmosphereGeometry, atmosphereMaterial))
  let texture
  const draw = () => { if (!disposed && !contextLost) renderer.render(scene, camera) }
  const canSpin = () => !contextLost && state.visible && !state.reduced && !state.paused && !document.hidden
  const tick = now => {
    const dt = previous ? Math.min((now - previous) / 1000, .05) : 0
    previous = now
    if (!drag) globe.rotation.y += dt * .22
    draw(); frame = requestAnimationFrame(tick)
  }
  const resume = () => {
    cancelAnimationFrame(frame); previous = 0
    const active = canSpin()
    host.dataset.animationRunning = String(active)
    if (active) frame = requestAnimationFrame(tick)
    else draw()
  }
  const resize = createSceneResize(renderer)
  const observer = new ResizeObserver(() => {
    const w = host.clientWidth, h = host.clientHeight
    if (!w || !h) return
    resize(w, h, Math.min(window.devicePixelRatio || 1, 2))
    camera.aspect = w / h
    // Keep the same diameter on wide preview stages and square logo frames.
    camera.position.z = (1.18 / Math.tan(THREE.MathUtils.degToRad(18))) / Math.min(1, camera.aspect)
    camera.updateProjectionMatrix(); draw()
  })
  observer.observe(host)
  const release = event => {
    if (!drag || (event && event.pointerId !== drag.id)) return
    const id = drag.id; drag = null; host.dataset.dragging = 'false'
    if (host.hasPointerCapture(id)) host.releasePointerCapture(id)
    resume()
  }
  on(host, 'pointerdown', e => {
    // Preserve native vertical touch scrolling and browser wheel behaviour.
    if (e.pointerType !== 'mouse' || e.button !== 0 || !texture) return
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY }
    host.setPointerCapture(e.pointerId); host.dataset.dragging = 'true'; host.focus({ preventScroll: true })
  })
  on(host, 'pointermove', e => {
    if (!drag || drag.id !== e.pointerId) return
    globe.rotation.y += (e.clientX - drag.x) * .012
    root.rotation.x = THREE.MathUtils.clamp(root.rotation.x + (e.clientY - drag.y) * .008, -1.2, 1.2)
    drag.x = e.clientX; drag.y = e.clientY; draw()
  })
  on(host, 'pointerup', release); on(host, 'pointercancel', release); on(host, 'lostpointercapture', release)
  on(host, 'keydown', e => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return
    e.preventDefault()
    globe.rotation.y += e.key === 'ArrowLeft' ? -.15 : e.key === 'ArrowRight' ? .15 : 0
    root.rotation.x = THREE.MathUtils.clamp(root.rotation.x + (e.key === 'ArrowUp' ? -.1 : e.key === 'ArrowDown' ? .1 : 0), -1.2, 1.2)
    draw()
  })
  on(document, 'visibilitychange', () => { if (document.hidden) release(); resume() })
  on(canvas, 'webglcontextlost', e => {
    e.preventDefault(); contextLost = true; cancelAnimationFrame(frame)
    host.dataset.renderer = 'fallback'; host.dataset.animationRunning = 'false'
  })
  on(canvas, 'webglcontextrestored', () => {
    contextLost = false; host.dataset.renderer = texture ? 'webgl' : 'fallback'; resume()
  })
  const pendingTexture = new THREE.TextureLoader().load('/projects/earth-surface.jpg', loaded => {
    if (disposed) { loaded.dispose(); return }
    texture = loaded; texture.colorSpace = THREE.SRGBColorSpace
    texture.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 4)
    material.map = texture; material.needsUpdate = true
    host.append(canvas); host.dataset.renderer = 'webgl'; resume()
  }, undefined, () => { host.dataset.renderer = 'fallback' })
  return {
    update(next) {
      state = next
      material.color.set(next.view === 'climate' ? 0xe0c7a9 : next.view === 'weather' ? 0xdceeff : 0xffffff)
      resume()
    },
    dispose() {
      disposed = true; cancelAnimationFrame(frame); life.abort(); observer.disconnect()
      pendingTexture.dispose(); geometry.dispose(); material.dispose()
      atmosphereGeometry.dispose(); atmosphereMaterial.dispose()
      renderer.dispose(); renderer.forceContextLoss(); canvas.remove()
    },
  }
}
