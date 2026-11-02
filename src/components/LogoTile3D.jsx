import * as motion from 'motion/react-m'
import { useEffect, useRef } from 'react'
import { useMotionValue, useSpring, useTransform } from 'motion/react'
import { useReducedMotion } from '../useReducedMotion.js'

// The LetItSync app icon, unchanged, but built from stacked layers so it can
// move in 3D: the tile at the back (with a few layers behind it for thickness),
// the two tin cans floating above it, and the string in front. It drifts on its
// own, leans toward the pointer, and the string vibrates now and then.

const VB = '0 0 512 512'
// The string, as drawn in the original icon (two full waves between the cans).
const WAVE = 'M166,256L169,248.9L172,242.2L175,236L178,230.7L181,226.6L184,223.7L187,222.2L190,222.2L193,223.7L196,226.6L199,230.7L202,236L205,242.2L208,248.9L211,256L214,263.1L217,269.8L220,276L223,281.3L226,285.4L229,288.3L232,289.8L235,289.8L238,288.3L241,285.4L244,281.3L247,276L250,269.8L253,263.1L256,256L259,248.9L262,242.2L265,236L268,230.7L271,226.6L274,223.7L277,222.2L280,222.2L283,223.7L286,226.6L289,230.7L292,236L295,242.2L298,248.9L301,256L304,263.1L307,269.8L310,276L313,281.3L316,285.4L319,288.3L322,289.8L325,289.8L328,288.3L331,285.4L334,281.3L337,276L340,269.8L343,263.1L346,256'

// Same wave, but its phase shifts over time so it travels left to right.
// Amplitude, length and the two full waves match the original exactly; the
// ends are eased to zero so the string stays tied to both cans.
const X0 = 166, X1 = 346, AMP = 33.8, PERIOD = 90
function wavePath(phase) {
  let d = ''
  for (let x = X0; x <= X1; x += 3) {
    const u = (x - X0) / (X1 - X0)
    const tie = Math.min(1, Math.sin(Math.PI * u) * 2.2) // pinned at both cans
    const y = 256 - AMP * tie * Math.sin((2 * Math.PI * (x - X0)) / PERIOD - phase)
    d += (x === X0 ? 'M' : 'L') + x + ',' + y.toFixed(1)
  }
  return d
}

export default function LogoTile3D({ size = 72, label }) {
  const ref = useRef(null)
  const waveRef = useRef(null)
  const reduce = useReducedMotion()

  // Keep the wave travelling, one full wavelength every 1.3 s, while on screen.
  useEffect(() => {
    const wave = waveRef.current, element = ref.current
    if (reduce || !wave) return
    let raf = 0, visible = false
    const start = performance.now()
    const tick = (now) => {
      wave.setAttribute('d', wavePath(((now - start) / 1300) * Math.PI * 2))
      raf = visible && !document.hidden ? requestAnimationFrame(tick) : 0
    }
    const resume = () => {
      cancelAnimationFrame(raf)
      if (element) element.style.animationPlayState = visible && !document.hidden ? 'running' : 'paused'
      raf = visible && !document.hidden ? requestAnimationFrame(tick) : 0
    }
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting
      resume()
    })
    io.observe(wave)
    document.addEventListener('visibilitychange', resume)
    return () => { cancelAnimationFrame(raf); io.disconnect(); document.removeEventListener('visibilitychange', resume); if (element) element.style.animationPlayState = '' }
  }, [reduce])
  const px = useMotionValue(0)
  const py = useMotionValue(0)
  const rotateY = useSpring(useTransform(px, [-0.5, 0.5], [-34, 34]), { stiffness: 170, damping: 22 })
  const rotateX = useSpring(useTransform(py, [-0.5, 0.5], [28, -28]), { stiffness: 170, damping: 22 })

  // Follow the pointer anywhere over the surrounding card, not just the icon,
  // so the icon turns to face it as you move around the project.
  useEffect(() => {
    const el = ref.current
    const area = el?.closest('.product') || el
    if (!area || reduce) return
    const onMove = (e) => {
      if (e.pointerType === 'touch') return
      const r = el.parentElement.getBoundingClientRect()
      px.set(Math.max(-0.5, Math.min(0.5, (e.clientX - (r.left + r.width / 2)) / 900)))
      py.set(Math.max(-0.5, Math.min(0.5, (e.clientY - (r.top + r.height / 2)) / 600)))
    }
    const reset = () => { px.set(0); py.set(0) }
    area.addEventListener('pointermove', onMove)
    area.addEventListener('pointerleave', reset)
    return () => { area.removeEventListener('pointermove', onMove); area.removeEventListener('pointerleave', reset) }
  }, [reduce, px, py])

  return (
    <span className="lt3d-zone" role={label ? 'img' : undefined} aria-label={label}>
      <span className="lt3d-scene" style={{ width: size, height: size }} aria-hidden="true">
        <motion.span ref={ref} className={`lt3d${reduce ? '' : ' is-idle'}`} style={{ rotateX: reduce ? 0 : rotateX, rotateY: reduce ? 0 : rotateY }}>
          {/* thickness: darker copies of the tile, stepped back */}
          {[3, 2, 1].map((k) => (
            <svg key={k} className="lt3d-layer lt3d-edge" viewBox={VB} style={{ transform: `translateZ(${-k * 2.2}px)`, opacity: 1 - k * 0.12 }}>
              <rect width="512" height="512" rx="112" fill="#cfc9bd" />
            </svg>
          ))}
          <svg className="lt3d-layer" viewBox={VB} style={{ transform: 'translateZ(0px)' }}>
            <rect width="512" height="512" rx="112" fill="#f6f5f2" />
          </svg>
          <svg className="lt3d-layer lt3d-cans" viewBox={VB} style={{ transform: 'translateZ(14px)' }}>
            <polygon points="150,188 150,324 64,298 64,214" fill="#ff6a3d" />
            <ellipse cx="150" cy="256" rx="15" ry="68" fill="#d9481f" />
            <polygon points="362,188 362,324 448,298 448,214" fill="#ff6a3d" />
            <ellipse cx="362" cy="256" rx="15" ry="68" fill="#d9481f" />
          </svg>
          <svg className="lt3d-layer" viewBox={VB} style={{ transform: 'translateZ(22px)' }}>
            <g className="lt3d-wave">
              <path ref={waveRef} d={WAVE} fill="none" stroke="#16161a" strokeWidth="13" strokeLinecap="round" strokeLinejoin="round" />
            </g>
          </svg>
        </motion.span>
      </span>
    </span>
  )
}
