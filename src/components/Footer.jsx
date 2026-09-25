import { useRef } from 'react'
import { motion, useInView, useReducedMotion } from 'motion/react'
import Brand from './Brand.jsx'
import { CONTACT_EMAIL, LAST_UPDATED, LETITSYNC_URL } from '../data.js'

const WORD = 'strr.tech'

// The domain, set huge, rising letter by letter as the page ends.
function Wordmark() {
  const reduce = useReducedMotion()
  const ref = useRef(null)
  // Watch the whole line: the letters themselves start clipped out of view.
  const inView = useInView(ref, { once: true, amount: 0.3 })
  return (
    <p className="wordmark" aria-hidden="true" translate="no" ref={ref}>
      {WORD.split('').map((ch, i) => (
        <span className="wm-mask" key={i}>
          <motion.span
            className={ch === '.' ? 'wm-dot' : undefined}
            initial={reduce ? false : { y: '100%' }}
            animate={inView || reduce ? { y: '0%' } : { y: '100%' }}
            transition={{ duration: 1, ease: [0.16, 1, 0.3, 1], delay: i * 0.05 }}
          >
            {ch}
          </motion.span>
        </span>
      ))}
    </p>
  )
}

export default function Footer() {
  const updated = new Date(LAST_UPDATED + 'T00:00:00').toLocaleDateString('en-GB', {
    day: 'numeric', month: 'short', year: 'numeric',
  })
  return (
    <footer className="footer">
      <div className="wrap">
        <div className="footer-grid">
          <div>
            <Brand />
            <p className="footer-about">A small team building apps and prototypes, each on its own subdomain of strr.tech.</p>
          </div>
          <div>
            <h2 className="footer-h">Projects</h2>
            <ul>
              <li><a href={LETITSYNC_URL} target="_blank" rel="noopener noreferrer">LetItSync</a></li>
            </ul>
          </div>
          <div>
            <h2 className="footer-h">Site</h2>
            <ul>
              <li><a href="#about">About</a></li>
              <li><a href="#projects">Projects</a></li>
              <li><a href="#team">Team</a></li>
              {CONTACT_EMAIL && <li><a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a></li>}
            </ul>
          </div>
          <div>
            <h2 className="footer-h">Legal</h2>
            <ul>
              <li><a href="./privacy.html">Privacy</a></li>
              <li><a href="./terms.html">Terms</a></li>
            </ul>
          </div>
        </div>
        <div className="footer-base">
          <span>© {new Date().getFullYear()} STRR</span>
          <span>Last updated {updated}</span>
        </div>
      </div>
      <Wordmark />
    </footer>
  )
}
