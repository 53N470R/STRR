import * as motion from 'motion/react-m'
import { useRef } from 'react'
import { useMotionValue, useSpring } from 'motion/react'
import { useReducedMotion } from '../useReducedMotion.js'

// Pulls its child a few pixels toward the pointer, then springs back.
export default function Magnetic({ children, strength = 0.42 }) {
  const ref = useRef(null)
  const reduce = useReducedMotion()
  const x = useSpring(useMotionValue(0), { stiffness: 260, damping: 23, mass: 0.45 })
  const y = useSpring(useMotionValue(0), { stiffness: 260, damping: 23, mass: 0.45 })

  function onMove(e) {
    if (reduce || e.pointerType === 'touch') return
    const r = ref.current.getBoundingClientRect()
    x.set((e.clientX - (r.left + r.width / 2)) * strength)
    y.set((e.clientY - (r.top + r.height / 2)) * strength)
  }
  function reset() { x.set(0); y.set(0) }

  return (
    <span ref={ref} className="magnetic" onPointerMove={onMove} onPointerLeave={reset}>
      <motion.span className="magnetic-content" style={{ x: reduce ? 0 : x, y: reduce ? 0 : y }}>
        {children}
      </motion.span>
    </span>
  )
}
