import * as motion from 'motion/react-m'
import { useRef } from 'react'
import { useInView } from 'motion/react'
import { useReducedMotion } from '../useReducedMotion.js'
import Brand from './Brand.jsx'
import { SURFACE_EASE } from './motionPresets.js'
import { CONTACT_EMAIL, LETITSYNC_URL, cioAtlas, weekcode, earthOS } from '../data.js'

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
            initial={reduce ? false : { y: '115%' }}
            animate={inView || reduce ? { y: '0%' } : { y: '115%' }}
            transition={{ duration: 1.1, ease: SURFACE_EASE, delay: i * 0.045 }}
          >
            {ch}
          </motion.span>
        </span>
      ))}
    </p>
  )
}

export default function Footer() {
  return (
    <footer className="footer">
      <div className="wrap">
        <div className="footer-grid">
          <div>
            <Brand />
            <p className="footer-about">Independent software projects, built by a small team.</p>
            {CONTACT_EMAIL && <a className="portfolio-link" href={`mailto:${CONTACT_EMAIL}`}>Get in touch</a>}
          </div>
          <div>
            <h2 className="footer-h">Projects</h2>
            <ul>
              <li><a href={LETITSYNC_URL} target="_blank" rel="noopener noreferrer">LetItSync</a></li>
              <li><a href={cioAtlas.url} target="_blank" rel="noopener noreferrer">{cioAtlas.name}</a></li>
              <li><a href={weekcode.url} target="_blank" rel="noopener noreferrer">{weekcode.name}</a></li>
              <li><a href={earthOS.url} target="_blank" rel="noopener noreferrer">{earthOS.name}</a></li>
            </ul>
          </div>
          <div>
            <h2 className="footer-h">Site</h2>
            <ul>
              <li><a href="#top">Back to top</a></li>
              <li><a href="#about">About</a></li>
              <li><a href="#projects">Projects</a></li>
              <li><a href="/project">Project directory</a></li>
              <li><a href="#team">Team</a></li>
              
            </ul>
          </div>
          <div>
            <h2 className="footer-h">Legal</h2>
            <ul>
              <li><a href="/privacy">Privacy</a></li>
              <li><a href="/terms">Terms</a></li>
            </ul>
          </div>
        </div>
        <div className="footer-base">
          <span class="strr-product-credit">© 2026 · an <a href="https://strr.tech/"><strong>strr</strong></a> product</span>
          <span className="love">
            Presented with love
            {/* Heart in the site's orange, with a cream dot under it */}
            <svg className="love-mark" viewBox="0 0 24 32" aria-hidden="true">
              <path d="M12 21.5 C11.4 21 4 15.6 2.6 11.6 C1.4 8.2 3.3 4.6 6.7 4.2 C9 3.9 10.8 5.1 12 7 C13.2 5.1 15 3.9 17.3 4.2 C20.7 4.6 22.6 8.2 21.4 11.6 C20 15.6 12.6 21 12 21.5 Z" fill="var(--primary)" />
              <circle cx="12" cy="28" r="2.8" fill="#faf9f5" />
            </svg>
          </span>
        </div>
      </div>
      <Wordmark />
    </footer>
  )
}
