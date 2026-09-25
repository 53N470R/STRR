import { useEffect, useState } from 'react'
import { AnimatePresence, motion, useMotionValueEvent, useScroll } from 'motion/react'
import { ArrowDown, List, Moon, Sun, X } from '@phosphor-icons/react'
import Brand from './Brand.jsx'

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
  const [theme, setTheme] = useState(() => document.documentElement.dataset.theme || 'light')
  const dark = theme === 'dark'
  function toggle() {
    const next = dark ? 'light' : 'dark'
    document.documentElement.dataset.theme = next
    try { localStorage.setItem('strr-theme', next) } catch {}
    setTheme(next)
  }
  return (
    <button type="button" className="icon-btn" onClick={toggle} aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'}>
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={theme}
          style={{ display: 'grid' }}
          initial={{ rotate: -60, opacity: 0, scale: 0.6 }}
          animate={{ rotate: 0, opacity: 1, scale: 1 }}
          exit={{ rotate: 60, opacity: 0, scale: 0.6 }}
          transition={{ type: 'spring', stiffness: 400, damping: 24 }}
        >
          {dark ? <Sun size={18} weight="regular" /> : <Moon size={18} weight="regular" />}
        </motion.span>
      </AnimatePresence>
    </button>
  )
}

export default function Nav() {
  const { scrollY } = useScroll()
  const [scrolled, setScrolled] = useState(false)
  const [open, setOpen] = useState(false)
  const active = useActiveSection()
  useMotionValueEvent(scrollY, 'change', (y) => setScrolled(y > 8))

  useEffect(() => {
    if (!open) return
    const onKey = (e) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = '' }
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
                  {on && <motion.span className="nav-mark" layoutId="nav-mark" transition={{ type: 'spring', stiffness: 380, damping: 32 }} />}
                </a>
              )
            })}
          </nav>
          <div className="nav-right">
            <ThemeToggle />
            <a className="btn btn-primary btn-sm nav-cta" href="#projects">
              See Projects <ArrowDown size={16} weight="bold" aria-hidden="true" />
            </a>
            <button type="button" className="icon-btn nav-menu-btn" onClick={() => setOpen(true)} aria-label="Open menu" aria-expanded={open}>
              <List size={20} />
            </button>
          </div>
        </div>
      </header>

      <AnimatePresence>
        {open && (
          <motion.div
            className="sheet"
            data-lenis-prevent
            role="dialog"
            aria-modal="true"
            aria-label="Menu"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            <div className="sheet-top">
              <Brand />
              <button type="button" className="icon-btn" onClick={() => setOpen(false)} aria-label="Close menu" autoFocus>
                <X size={20} />
              </button>
            </div>
            <nav aria-label="Mobile">
              {LINKS.map(([href, label], i) => (
                <motion.a
                  key={href}
                  href={href}
                  onClick={() => setOpen(false)}
                  initial={{ opacity: 0, y: 24 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.05 + i * 0.06, type: 'spring', stiffness: 260, damping: 26 }}
                >
                  {label}
                </motion.a>
              ))}
            </nav>
            <a className="btn btn-primary" href="#projects" onClick={() => setOpen(false)}>
              See Projects <ArrowDown size={16} weight="bold" aria-hidden="true" />
            </a>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
