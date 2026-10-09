import { useRef } from 'react'
import { motion, useMotionValue, useSpring, useTransform } from 'motion/react'
import { useReducedMotion } from '../useReducedMotion.js'
import { ArrowUpRight } from '@phosphor-icons/react'
import { letitsync as p } from '../data.js'
import SyncDemo from './SyncDemo.jsx'
import NextProject from './NextProject.jsx'
import LogoTile3D from './LogoTile3D.jsx'
import { EASE, reveal3d as reveal } from './motionPresets.js'
import { useProjectStatus, statusText, statusDotStyle } from '../ProjectStatus.jsx'

// The real app, in a phone that leans toward the pointer.
function Phone() {
  const ref = useRef(null)
  const reduce = useReducedMotion()
  const px = useMotionValue(0)
  const py = useMotionValue(0)
  const rotateY = useSpring(useTransform(px, [-0.5, 0.5], [-14, 14]), { stiffness: 150, damping: 18 })
  const rotateX = useSpring(useTransform(py, [-0.5, 0.5], [10, -10]), { stiffness: 150, damping: 18 })

  function onMove(e) {
    if (reduce || e.pointerType === 'touch') return
    const r = ref.current.getBoundingClientRect()
    px.set((e.clientX - r.left) / r.width - 0.5)
    py.set((e.clientY - r.top) / r.height - 0.5)
  }

  return (
    <div className="phone-stage" ref={ref} onPointerMove={onMove} onPointerLeave={() => { px.set(0); py.set(0) }}>
      <motion.div
        className="phone"
        style={{ rotateX, rotateY }}
        initial={reduce ? false : { opacity: 0, y: 60, rotateZ: -4 }}
        whileInView={{ opacity: 1, y: 0, rotateZ: 0 }}
        viewport={{ once: true, amount: 0.3 }}
        transition={{ duration: 1, ease: EASE, delay: 0.1 }}
      >
        <div className="phone-screen" role="img" aria-label="LetItSync join screen: enter your name and a room code, or create a new room.">
          <span className="phone-notch" aria-hidden="true" />
          <img className="shot-dark" src={p.shots.dark} alt="" width="560" height="963" loading="lazy" decoding="async" />
          <img className="shot-light" src={p.shots.light} alt="" width="560" height="963" loading="lazy" decoding="async" />
        </div>
      </motion.div>
    </div>
  )
}

// A soft coral light follows the pointer around the card's edge.
function spot(e) {
  const el = e.currentTarget
  const r = el.getBoundingClientRect()
  el.style.setProperty('--mx', `${e.clientX - r.left}px`)
  el.style.setProperty('--my', `${e.clientY - r.top}px`)
  el.style.setProperty('--spot', 1)
}

// Keep availability refreshes out of the phone, logo and waveform render paths.
function ProjectAvailability() {
  const { status, checkedAt } = useProjectStatus()
  return (
    <span className="product-status mono" aria-live="polite" title={checkedAt ? `Website availability checked ${checkedAt}` : 'Website availability is not yet confirmed'}>
      <span className="live-dot" data-status={status} style={statusDotStyle(status)} aria-hidden="true" /> {statusText(status)} at {p.host}
    </span>
  )
}

export default function Projects() {
  return (
    <section id="projects" className="section" aria-labelledby="projects-title">
      <div className="wrap">
        <motion.div className="section-head" {...reveal}>
          <h2 id="projects-title" className="display-lg">Projects</h2>
          <p className="lede">Everything we have running. Each one opens on its own subdomain.</p>
        </motion.div>

        <motion.article className="product" {...reveal} aria-labelledby="lis-title" onPointerMove={spot} onPointerLeave={(e) => e.currentTarget.style.setProperty('--spot', 0)}>
          <div className="product-grid">
            <div>
              <div className="product-id">
                <LogoTile3D size={64} />
                <div>
                  <h3 id="lis-title">{p.name}</h3>
                  <ProjectAvailability />
                </div>
              </div>
              <p className="product-blurb">{p.blurb}</p>
              <ul className="facts">
                {p.facts.map(([title, text], i) => (
                  <motion.li
                    key={title}
                    initial={{ opacity: 0, y: 16 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.5 }}
                    transition={{ duration: 0.6, ease: EASE, delay: i * 0.07 }}
                  >
                    <h4>{title}</h4>
                    <p>{text}</p>
                  </motion.li>
                ))}
              </ul>
              <div className="product-actions">
                <a className="btn btn-primary" href={p.url} target="_blank" rel="noopener noreferrer">
                  Open LetItSync <ArrowUpRight size={16} weight="bold" aria-hidden="true" />
                </a>
              </div>
            </div>
            <Phone />
          </div>

          <div className="product-demo">
            <div className="demo-head">
              <h4>What the sync engine fixes</h4>
              <span className="mono" style={{ color: 'var(--on-dark-soft)' }}>Illustration</span>
            </div>
            <SyncDemo />
          </div>
        </motion.article>

        <NextProject />
      </div>
    </section>
  )
}
