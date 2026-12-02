// Adapted from WeekCode's floatingSymbols background. Coordinates and listeners
// belong to this card; no account data, app scripts or external requests are used.
export function createWeekCodeSymbols(canvas, emissionCanvas) {
  const g = canvas.getContext('2d')
  if (!g) return null
  const ink = emissionCanvas?.getContext('2d') || g
  const card = canvas.closest('.weekcode-project')
  const mark = card.querySelector('.weekcode-mark')
  const glyphs = ['{', '}', '<', '>', '(', ')', '[', ']', ':', '=', '#', '+']
  let w = 0, h = 0, ratio = 0, parts = [], frameId = 0, last = null
  let visible = false, reduced = false, disposed = false
  let mx = -999, my = -999
  let sparks = [], hovering = false, elapsed = 0, nextIdle = 4, emission = 0, hoverAge = 0
  let origin = { x: 0, y: 0 }

  function measureOrigin() {
    if (!mark) return
    const box = canvas.getBoundingClientRect(), logo = mark.getBoundingClientRect()
    origin = { x: logo.left - box.left + logo.width / 2, y: logo.top - box.top + logo.height / 2 }
  }

  function emit(count) {
    if (reduced || !visible || document.hidden || !mark) return
    for (let i = 0; i < count && sparks.length < 64; i++) {
      const angle = Math.random() * Math.PI * 2
      const buildup = Math.min(hoverAge / 1.5, 1)
      const speed = .8 + 3.2 * buildup * buildup * (3 - 2 * buildup)
      sparks.push({ x: origin.x, y: origin.y, angle, radius: 2 + Math.random() * 4, speed, travel: 0, age: 0, life: 1.8 + Math.random() * .8,
        size: 12 + Math.random() * 7, s: glyphs[Math.floor(Math.random() * glyphs.length)] })
    }
  }

  function enter(e) {
    if (e.pointerType === 'touch' || reduced) return
    measureOrigin(); hovering = true; hoverAge = 0; emission = 0; emit(5); draw()
  }
  function exit() { hovering = false; hoverAge = 0; emission = 0 }

  function draw(dt = 0) {
    const step = dt * 60
    const positionBlend = -Math.expm1(-8 * dt)
    const colorBlend = -Math.expm1(-10 * dt)
    g.clearRect(0, 0, w, h)
    if (ink !== g) ink.clearRect(0, 0, w, h)
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    for (const p of parts) {
      p.y -= p.v * step
      if (p.y < -20) { p.y = h + 20; p.x = Math.random() * w }
      // Target the resting position, so repulsion doesn't feed back into itself.
      const dx = p.x - mx, dy = p.y - my
      const distance = Math.hypot(dx, dy), radius = 110
      const near = reduced ? 0 : Math.max(0, 1 - distance / radius)
      const push = near * near * 42
      const targetX = distance > 0 ? dx / distance * push : 0
      const targetY = distance > 0 ? dy / distance * push : 0
      p.ox += (targetX - p.ox) * positionBlend
      p.oy += (targetY - p.oy) * positionBlend
      p.heat += (near - p.heat) * colorBlend
      const baseAlpha = .07 + p.z * .06
      g.font = `${Math.round(12 * p.z + 6)}px Menlo, Consolas, monospace`
      g.globalAlpha = baseAlpha + (.95 - baseAlpha) * p.heat
      g.fillStyle = `rgb(${Math.round(239 + 16 * p.heat)}, ${Math.round(241 - 80 * p.heat)}, ${Math.round(246 - 224 * p.heat)})`
      g.fillText(p.s, p.x + p.ox, p.y + p.oy)
    }
    g.globalAlpha = 1
    elapsed += dt
    if (hovering) {
      hoverAge += dt
      const progress = Math.min(hoverAge / 1.5, 1)
      const buildup = progress * progress * (3 - 2 * progress)
      emission += dt * (3 + 29 * buildup)
      const count = Math.floor(emission)
      if (count) { emission -= count; emit(count) }
    } else if (elapsed >= nextIdle) {
      measureOrigin(); emit(8); nextIdle = elapsed + 6 + Math.random() * 3
    }
    ink.textAlign = 'center'
    ink.textBaseline = 'middle'
    sparks = sparks.filter(p => p.age < p.life)
    for (const p of sparks) {
      p.age += dt
      p.travel += dt * p.speed
      const ease = 1 - Math.exp(-p.travel)
      const radius = p.radius + (105 - p.radius) * ease
      p.x = origin.x + Math.cos(p.angle) * radius
      p.y = origin.y + Math.sin(p.angle) * radius - p.age * 8
      const progress = Math.min(p.age / p.life, 1)
      ink.globalAlpha = (1 - progress) * .62
      ink.fillStyle = '#ffa116'; ink.font = `${p.size}px Menlo, Consolas, monospace`
      ink.fillText(p.s, p.x, p.y)
    }
    g.globalAlpha = 1
    ink.globalAlpha = 1
  }

  function loop(now) {
    frameId = 0
    // Paint every display frame; elapsed time keeps drift and damping consistent
    // at 60/120 Hz without the uneven frame skips of a separate fps threshold.
    draw(last === null ? 1 / 60 : Math.min((now - last) / 1000, .05))
    last = now
    frameId = requestAnimationFrame(loop)
  }

  function schedule() {
    if (disposed) return
    const running = visible && !reduced && !document.hidden
    canvas.dataset.animationRunning = String(running)
    if (!running) { cancelAnimationFrame(frameId); frameId = 0; last = null }
    else if (!frameId) { last = null; frameId = requestAnimationFrame(loop) }
  }

  function resize() {
    const width = canvas.clientWidth, height = canvas.clientHeight
    const dpr = Math.min(devicePixelRatio || 1, 2)
    if (!width || !height || (width === w && height === h && ratio === dpr)) return
    w = width; h = height; ratio = dpr
    canvas.width = Math.round(w * ratio); canvas.height = Math.round(h * ratio)
    g.setTransform(ratio, 0, 0, ratio, 0, 0)
    if (emissionCanvas && ink !== g) {
      emissionCanvas.width = canvas.width; emissionCanvas.height = canvas.height
      ink.setTransform(ratio, 0, 0, ratio, 0, 0)
    }
    const count = Math.min(160, Math.round(w * h / 9000))
    parts = Array.from({ length: count }, (_, i) => ({
      x: Math.random() * w, y: Math.random() * h, ox: 0, oy: 0, heat: 0,
      v: .15 + Math.random() * .35, z: .5 + Math.random() * .9, s: glyphs[i % glyphs.length],
    }))
    draw()
    measureOrigin()
  }

  function pointer(event) {
    if (reduced || event.pointerType === 'touch') return
    const box = canvas.getBoundingClientRect()
    mx = event.clientX - box.left; my = event.clientY - box.top
  }
  function leave() { mx = -999; my = -999 }
  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  card.addEventListener('pointermove', pointer, { passive: true })
  card.addEventListener('pointerleave', leave)
  mark?.addEventListener('pointerenter', enter, { passive: true })
  mark?.addEventListener('pointerleave', exit)
  document.addEventListener('visibilitychange', schedule)
  resize()

  return {
    update(settings) {
      visible = settings.visible; reduced = settings.reduced
      if (reduced) {
        sparks = []; hovering = false; hoverAge = 0; emission = 0
        leave()
        for (const p of parts) { p.ox = 0; p.oy = 0; p.heat = 0 }
        draw()
      }
      schedule()
    },
    dispose() {
      disposed = true
      cancelAnimationFrame(frameId)
      observer.disconnect()
      card.removeEventListener('pointermove', pointer)
      card.removeEventListener('pointerleave', leave)
      mark?.removeEventListener('pointerenter', enter)
      mark?.removeEventListener('pointerleave', exit)
      document.removeEventListener('visibilitychange', schedule)
    },
  }
}
