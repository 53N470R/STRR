import { useEffect, useRef } from 'react'
import { useInView } from 'motion/react'
import { useReducedMotion } from '../useReducedMotion.js'

export default function EarthOSBackground() {
  const ref = useRef(null)
  const visible = useInView(ref)
  const reduced = useReducedMotion()
  useEffect(() => {
    const canvas = ref.current, ctx = canvas.getContext('2d')
    if (!ctx) return
    const card = canvas.closest('.earth-project')
    let width = 0, height = 0, frame = 0, last = 0, time = 0
    let pointer = null, follow = null
    const draw = (dt = 0) => {
      time += dt
      if (pointer) {
        follow ||= { ...pointer }
        const mix = 1 - Math.exp(-dt * 9)
        follow.x += (pointer.x - follow.x) * mix
        follow.y += (pointer.y - follow.y) * mix
      } else follow = null
      ctx.clearRect(0, 0, width, height)
      const point = (x, y) => {
        const wave = Math.sin(x * .008 + time * .22) * Math.cos(y * .009 - time * .18)
        const dx = follow ? x - follow.x : 0, dy = follow ? y - follow.y : 0
        const distance = follow ? Math.hypot(dx, dy) : 1000
        const heat = Math.max(0, 1 - distance / 180)
        const push = heat * heat * 16 / Math.max(distance, 1)
        return [x + dx * push, y + wave * 9 + dy * push, heat]
      }
      for (let y = -48; y <= height + 48; y += 48) {
        ctx.beginPath()
        for (let x = -48; x <= width + 48; x += 16) {
          const p = point(x, y)
          if (x === -48) ctx.moveTo(p[0], p[1]); else ctx.lineTo(p[0], p[1])
        }
        ctx.strokeStyle = 'rgba(112,183,200,.065)'; ctx.lineWidth = .7; ctx.stroke()
      }
      for (let x = 0; x <= width; x += 48) for (let y = 0; y <= height; y += 48) {
        const p = point(x, y)
        ctx.fillStyle = `rgba(112,183,200,${.12 + p[2] * .55})`
        ctx.beginPath(); ctx.arc(p[0], p[1], 1 + p[2] * 1.5, 0, Math.PI * 2); ctx.fill()
      }
      if (follow) {
        const glow = ctx.createRadialGradient(follow.x, follow.y, 0, follow.x, follow.y, 200)
        glow.addColorStop(0, 'rgba(49,140,158,.13)'); glow.addColorStop(1, 'rgba(49,140,158,0)')
        ctx.fillStyle = glow; ctx.fillRect(0, 0, width, height)
      }
    }
    const tick = now => { draw(last ? Math.min((now - last) / 1000, .05) : 0); last = now; frame = requestAnimationFrame(tick) }
    const schedule = () => {
      cancelAnimationFrame(frame); last = 0
      const running = visible && !reduced && !document.hidden
      canvas.dataset.animationRunning = String(running)
      if (running) frame = requestAnimationFrame(tick); else { pointer = null; draw() }
    }
    const resize = () => {
      width = canvas.clientWidth; height = canvas.clientHeight
      const ratio = Math.min(devicePixelRatio || 1, 2)
      canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio)
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0); draw()
    }
    const move = e => {
      if (reduced || e.pointerType === 'touch') return
      const box = card.getBoundingClientRect()
      pointer = { x: e.clientX - box.left, y: e.clientY - box.top }
    }
    const leave = () => { pointer = null }
    const observer = new ResizeObserver(resize)
    observer.observe(canvas); resize(); schedule()
    card.addEventListener('pointermove', move, { passive: true })
    card.addEventListener('pointerleave', leave)
    document.addEventListener('visibilitychange', schedule)
    return () => { cancelAnimationFrame(frame); observer.disconnect(); card.removeEventListener('pointermove', move); card.removeEventListener('pointerleave', leave); document.removeEventListener('visibilitychange', schedule) }
  }, [visible, reduced])
  return <canvas ref={ref} className="earth-card-background" aria-hidden="true" data-animation-running="false" />
}
