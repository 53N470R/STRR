import * as motion from 'motion/react-m'
import { useRef } from 'react'
import { useScroll, useTransform } from 'motion/react'
import { useReducedMotion } from '../useReducedMotion.js'

const TEXT =
  'Founded on 22 September 2026, STRR is an independent technology venture building practical digital products. We pick a problem we actually have, build the smallest thing that fixes it, and put it online at its own address. If people keep using it, it gets more of our time.'

// Words brighten on scroll while remaining readable before they animate.
function Word({ children, progress, range }) {
  const opacity = useTransform(progress, range, [0.65, 1])
  return <motion.span className="mw" style={{ opacity }}>{children} </motion.span>
}

export default function Manifesto() {
  const ref = useRef(null)
  const reduce = useReducedMotion()
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 0.85', 'end 0.45'] })
  const words = TEXT.split(' ')

  return (
    <section id="about" className="band-soft" aria-label="About STRR">
      <div className="wrap manifesto">
        <p ref={ref} className="display-md manifesto-text">
          {reduce
            ? TEXT
            : words.map((w, i) => (
                <Word key={i} progress={scrollYProgress} range={[i / words.length, (i + 1) / words.length]}>
                  {w}
                </Word>
              ))}
        </p>
      </div>
    </section>
  )
}
