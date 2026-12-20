import * as motion from 'motion/react-m'
import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, useMotionValueEvent, useScroll } from 'motion/react'
import { ArrowDown, List, Moon, Sun, X } from '@phosphor-icons/react'
import Brand from './Brand.jsx'
import { useReducedMotion } from '../useReducedMotion.js'

// In page order, so the highlight moves down the list as you scroll.
const LINKS = [
  ['#about', 'About'],
  ['#projects', 'Projects'],
  ['#team', 'Team'],
]

// Which section is under the middle of the screen. Keeps the address bar
// in step (/#about, /#projects, /#team) without adding history entries.
function useActiveSection() {
  const [active, setActive] = useState('')
  useEffect(() => {
    const ids = LINKS.map(([h]) => h.slice(1))
    const els = ids.map((id) => document.getElementById(id)).filter(Boolean)
    const seen = new Map()
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => seen.set(e.target.id, e.isIntersecting))
      const cur = ids.find((id) => seen.get(id)) || ''
      setActive(cur)
      const url = cur ? `#${cur}` : location.pathname + location.search
      if (location.hash !== (cur ? `#${cur}` : '')) history.replaceState(null, '', url)
    }, { rootMargin: '-45% 0px -50% 0px' })
    els.forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [])
  return active
}

function ThemeToggle() {
  const [theme, setTheme] = useState('light')
  useEffect(() => { setTheme(document.documentElement.dataset.theme || 'light') }, [])
  const dark = theme === 'dark'
  const reduce = useReducedMotion()
  function toggle() {
    const next = dark ? 'light' : 'dark'
    document.documentElement.dataset.theme = next
    try { localStorage.setItem('strr-theme', next) } catch {}
    setTheme(next)
  }
  return (
    <button type="button" className="icon-btn" onClick={toggle} aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'}>
      {reduce ? (dark ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />) : <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={theme}
          style={{ display: 'grid' }}
          initial={{ rotate: -90, opacity: 0, scale: 0.55 }}
          animate={{ rotate: 0, opacity: 1, scale: 1 }}
          exit={{ rotate: 90, opacity: 0, scale: 0.55 }}
          transition={{ type: 'spring', stiffness: 340, damping: 22 }}
        >
          {dark ? <Sun size={18} weight="regular" /> : <Moon size={18} weight="regular" />}
        </motion.span>
      </AnimatePresence>}
    </button>
  )
}

export default function Nav() {
  const reduce = useReducedMotion()
  const { scrollY } = useScroll()
  const [scrolled, setScrolled] = useState(false)
  const [open, setOpen] = useState(false)
  const menuRef = useRef(null)
  const openerRef = useRef(null)
  const destinationRef = useRef(null)
  function navigate(href) {
    destinationRef.current = document.querySelector(href)
    setOpen(false)
  }
  const active = useActiveSection()
  useMotionValueEvent(scrollY, 'change', (y) => setScrolled(y > 8))

  useEffect(() => {
    if (!open) return
    const dialog = menuRef.current
    const opener = openerRef.current
    const previousOverflow = document.body.style.overflow
    dialog.showModal()
    dialog.querySelector('[aria-label="Close menu"]').focus()
    document.body.style.overflow = 'hidden'
    const desktop = matchMedia('(min-width: 861px)')
    const onResize = () => { if (desktop.matches) setOpen(false) }
    desktop.addEventListener('change', onResize)
    return () => {
      desktop.removeEventListener('change', onResize)
      dialog.close()
      document.body.style.overflow = previousOverflow
      const destination = destinationRef.current
      destinationRef.current = null
      if (destination) {
        destination.setAttribute('tabindex', '-1')
        destination.focus({ preventScroll: true })
      } else opener?.focus({ preventScroll: true })
    }
  }, [open])

  return (
    <>
      <header className={`nav${scrolled ? ' is-scrolled' : ''}`}>
        <div className="wrap nav-inner">
          <Brand />
          <nav className="nav-links" aria-label="Main">
            {LINKS.map(([href, label]) => {
              const on = active === href.slice(1)
              return (
                <a key={href} href={href} className={on ? 'is-active' : undefined} aria-current={on ? 'location' : undefined}>
                  {label}
                  {on && <motion.span className="nav-mark" layoutId={reduce ? undefined : 'nav-mark'} transition={{ type: 'spring', stiffness: 420, damping: 30 }} />}
                </a>
              )
            })}
          </nav>
          <div className="nav-right">
            <ThemeToggle />
            <a className="btn btn-primary btn-sm nav-cta" href="#projects">
              See Projects <ArrowDown size={16} weight="bold" aria-hidden="true" />
            </a>
            <button ref={openerRef} type="button" className="icon-btn nav-menu-btn" onClick={() => setOpen(true)} aria-label="Open menu" aria-expanded={open} aria-controls={open ? 'mobile-menu' : undefined}>
              <List size={20} />
            </button>
          </div>
        </div>
      </header>

        {open && (
          <motion.dialog
            ref={menuRef}
            id="mobile-menu"
            className="sheet"
            data-lenis-prevent
            role="dialog"
            aria-modal="true"
            aria-label="Menu"
            onCancel={(e) => { e.preventDefault(); setOpen(false) }}
            onKeyDown={(e) => {
              if (e.key !== 'Tab') return
              const controls = [...e.currentTarget.querySelectorAll('a[href], button:not([disabled])')]
              const first = controls[0], last = controls.at(-1)
              if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
              else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
            }}
            initial={reduce ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.2 }}
          >
            <div className="sheet-top">
              <Brand onClick={() => setOpen(false)} />
              <button type="button" className="icon-btn" onClick={() => setOpen(false)} aria-label="Close menu" autoFocus>
                <X size={20} />
              </button>
            </div>
            <nav aria-label="Mobile">
              {LINKS.map(([href, label], i) => (
                <motion.a
                  key={href}
                  href={href}
                  onClick={() => navigate(href)}
                  initial={reduce ? false : { opacity: 0, y: 24 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.05 + i * 0.06, type: 'spring', stiffness: 300, damping: 25 }}
                >
                  {label}
                </motion.a>
              ))}
            </nav>
            <a className="btn btn-primary" href="#projects" onClick={() => navigate('#projects')}>
              See Projects <ArrowDown size={16} weight="bold" aria-hidden="true" />
            </a>
          </motion.dialog>
        )}
    </>
  )
}
