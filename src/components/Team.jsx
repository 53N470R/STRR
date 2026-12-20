import { useEffect, useRef } from 'react'
import { useReducedMotion } from '../useReducedMotion.js'
import { EnvelopeSimple, GithubLogo, LinkedinLogo } from '@phosphor-icons/react'
import { MAIL_DOMAIN, team } from '../data.js'

function Member({ m }) {
  const email = m.email ? (m.email.includes('@') ? m.email : [m.email, MAIL_DOMAIN].join('@')) : ''

  const links = [
    m.github && { href: m.github, label: `${m.name} on GitHub`, Icon: GithubLogo, text: 'GitHub' },
    m.linkedin && { href: m.linkedin, label: `${m.name} on LinkedIn`, Icon: LinkedinLogo, text: 'LinkedIn' },
  ].filter(Boolean)

  return (
    <li className="member-slot">
      <article className={`member${m.photo ? ' has-photo' : ''}`}>
        {m.photo ? (
          <img
            className={`member-photo${m.photoCrop ? ' member-photo-crop' : ''}`}
            src={m.photoCrop ? './team/kushal-portrait.webp' : m.photo}
            alt={`Portrait of ${m.name}`}
            width={m.photoCrop ? 400 : 1080}
            height={m.photoCrop ? 600 : 1080}
            loading="lazy"
            decoding="async"
            style={m.photoPos ? { objectPosition: m.photoPos } : undefined}
          />
        ) : <span className="member-initial" aria-hidden="true">{m.name[0]}</span>}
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
      </article>
    </li>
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
    if (reduce) return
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
    if (e.pointerType === 'touch' || !canvasRef.current || !apiRef.current) return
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
          <div className="section-head">
            <h2 id="team-title" className="display-lg">The team</h2>
            <p className="lede">Meet the people behind the projects on STRR.</p>
          </div>
          <ul className="members">
            {team.map(m => <Member key={m.name} m={m} />)}
          </ul>
        </div>
      </div>
    </section>
  )
}
