// Adapted from WeekCode's floatingSymbols background. Coordinates and listeners
// belong to this card; no account data, app scripts or external requests are used.
export function createWeekCodeSymbols(canvas) {
  const g = canvas.getContext('2d')
  if (!g) return null
  const card = canvas.closest('.weekcode-project')
  const glyphs = ['{', '}', '<', '>', '(', ')', '[', ']', ':', '=', '#', '+']
  let w = 0, h = 0, ratio = 0, parts = [], frameId = 0, last = null
  let visible = false, reduced = false, disposed = false
  let mx = -999, my = -999

  function draw(dt = 0) {
    const step = dt * 60
    const positionBlend = -Math.expm1(-8 * dt)
    const colorBlend = -Math.expm1(-10 * dt)
    g.clearRect(0, 0, w, h)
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
    const count = Math.min(160, Math.round(w * h / 9000))
    parts = Array.from({ length: count }, (_, i) => ({
      x: Math.random() * w, y: Math.random() * h, ox: 0, oy: 0, heat: 0,
      v: .15 + Math.random() * .35, z: .5 + Math.random() * .9, s: glyphs[i % glyphs.length],
    }))
    draw()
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
  document.addEventListener('visibilitychange', schedule)
  resize()

  return {
    update(settings) {
      visible = settings.visible; reduced = settings.reduced
      if (reduced) {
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
      document.removeEventListener('visibilitychange', schedule)
    },
  }
}
