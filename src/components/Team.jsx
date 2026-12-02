import * as motion from 'motion/react-m'
import { useEffect, useRef } from 'react'
import { useMotionValue, useSpring, useTransform } from 'motion/react'
import { useReducedMotion } from '../useReducedMotion.js'
import { EnvelopeSimple, GithubLogo, LinkedinLogo } from '@phosphor-icons/react'
import { MAIL_DOMAIN, team } from '../data.js'
import { SURFACE_EASE, reveal3d } from './motionPresets.js'

// Each member is a card that tilts in 3D toward the pointer; the initial
// sits on a raised layer so it floats above the card as it tilts.
function Member({ m, i }) {
  const ref = useRef(null)
  const reduce = useReducedMotion()
  const px = useMotionValue(0)
  const py = useMotionValue(0)
  const rotateY = useSpring(useTransform(px, [-0.5, 0.5], [-10, 10]), { stiffness: 160, damping: 20 })
  const rotateX = useSpring(useTransform(py, [-0.5, 0.5], [8, -8]), { stiffness: 160, damping: 20 })
  const glowX = useTransform(px, (v) => `${(v + 0.5) * 100}%`)
  const glowY = useTransform(py, (v) => `${(v + 0.5) * 100}%`)
  // The photo drifts against the tilt, so it reads as a layer behind the card face.
  const photoX = useSpring(useTransform(px, [-0.5, 0.5], [14, -14]), { stiffness: 160, damping: 20 })
  const photoY = useSpring(useTransform(py, [-0.5, 0.5], [10, -10]), { stiffness: 160, damping: 20 })

  function onMove(e) {
    if (reduce || e.pointerType === 'touch') return
    const r = ref.current.parentElement.getBoundingClientRect()
    px.set((e.clientX - r.left) / r.width - 0.5)
    py.set((e.clientY - r.top) / r.height - 0.5)
  }
  function reset() { px.set(0); py.set(0) }

  // Put together only in the browser, when the card is drawn.
  const email = m.email ? (m.email.includes('@') ? m.email : [m.email, MAIL_DOMAIN].join('@')) : ''

  const links = [
    m.github && { href: m.github, label: `${m.name} on GitHub`, Icon: GithubLogo, text: 'GitHub' },
    m.linkedin && { href: m.linkedin, label: `${m.name} on LinkedIn`, Icon: LinkedinLogo, text: 'LinkedIn' },
  ].filter(Boolean)

  return (
    <motion.li
      className="member-slot"
      initial={{ opacity: 0, y: 60 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.3 }}
      transition={{ duration: 1, ease: SURFACE_EASE, delay: i * 0.1 }}
    >
    <motion.div
      ref={ref}
      className={`member${m.photo ? ' has-photo' : ''}`}
      style={{ rotateX, rotateY, transformPerspective: 900, '--gx': glowX, '--gy': glowY }}
      onPointerMove={onMove}
      onPointerLeave={reset}
    >
      {m.photo ? (
        <>
          {m.photoCrop ? (
            <motion.svg className="member-photo" viewBox={m.photoCrop} preserveAspectRatio="xMidYMin meet" role="img" aria-label={`Portrait of ${m.name}`} style={{ x: photoX, y: photoY }}>
              {/* Frame the supplied photo without modifying its pixels. */}
              <foreignObject x="0" y="0" width="960" height="1280">
                <img src={m.photo} alt="" width="960" height="1280" loading="lazy" style={{ width: '100%', height: '100%', maxWidth: 'none' }} />
              </foreignObject>
            </motion.svg>
          ) : (
            <motion.img className="member-photo" src={m.photo} alt={`Portrait of ${m.name}`} width="1080" height="1080" loading="lazy" style={{ x: photoX, y: photoY, objectPosition: m.photoPos }} />
          )}
          <span className="member-shade" aria-hidden="true" />
        </>
      ) : (
        <span className="member-initial" aria-hidden="true">{m.name[0]}</span>
      )}
      <div className="member-body">
        <div className="member-id">
          <h3 className="member-name" translate="no">{m.name}</h3>
          {m.role && <p className="member-role">{m.role}</p>}
          {email && (
            <a className="member-mail" href={`mailto:${email}`} aria-label={`Email ${m.name} at ${email}`} translate="no">
              <EnvelopeSimple size={16} weight="regular" aria-hidden="true" /> {email}
            </a>
          )}
        </div>
        {links.length === 0 && !m.email && <p className="member-soon">Links coming soon</p>}
        {links.length > 0 && (
          <div className="member-links">
            {links.map(({ href, label, Icon, text }) => (
              <a key={text} className="member-link" href={href} target="_blank" rel="noopener noreferrer" aria-label={label}>
                <Icon size={18} weight="regular" aria-hidden="true" /> {text}
              </a>
            ))}
          </div>
        )}
      </div>
    </motion.div>
    </motion.li>
  )
}

function readInk() {
  return { ink: getComputedStyle(document.documentElement).getPropertyValue('--ink').trim() }
}

// The live network behind the panel: loaded only when the section is near.
function useTeamScene(sectionRef, canvasRef) {
  const reduce = useReducedMotion()
  const apiRef = useRef(null)
  useEffect(() => {
    let disposed = false
    let observer
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return
      io.disconnect()
      import('./teamScene.js').then(({ createTeamScene }) => {
        if (disposed || !canvasRef.current) return
        try {
          apiRef.current = createTeamScene(canvasRef.current, { reducedMotion: !!reduce })
        } catch {
          return
        }
        apiRef.current.setColors(readInk())
        observer = new MutationObserver(() => apiRef.current?.setColors(readInk()))
        observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
      }).catch(() => { /* Decorative network: keep the team cards available. */ })
    }, { rootMargin: '400px' })
    io.observe(sectionRef.current)
    return () => {
      disposed = true
      io.disconnect()
      observer?.disconnect()
      apiRef.current?.dispose()
      apiRef.current = null
    }
  }, [reduce]) // eslint-disable-line react-hooks/exhaustive-deps

  function onPointerMove(e) {
    if (e.pointerType === 'touch' || !canvasRef.current) return
    const r = canvasRef.current.getBoundingClientRect()
    apiRef.current?.setPointer(((e.clientX - r.left) / r.width) * 2 - 1, -(((e.clientY - r.top) / r.height) * 2 - 1))
  }
  return { onPointerMove, onPointerLeave: () => apiRef.current?.setPointer(null) }
}

export default function Team() {
  const sectionRef = useRef(null)
  const canvasRef = useRef(null)
  const pointer = useTeamScene(sectionRef, canvasRef)
  return (
    <section id="team" ref={sectionRef} className="section team-section" aria-labelledby="team-title" {...pointer}>
      <canvas ref={canvasRef} className="team-canvas" aria-hidden="true" />
      <div className="wrap">
        {/* A still, bordered panel; the network moves only outside it. */}
        <div className="team-panel">
          <motion.div className="section-head" {...reveal3d}>
            <h2 id="team-title" className="display-lg">The team</h2>
            <p className="lede">Three people build and ship everything on strr.tech.</p>
          </motion.div>
          <ul className="members">
            {team.map((m, i) => <Member key={m.name} m={m} i={i} />)}
          </ul>
        </div>
      </div>
    </section>
  )
}
