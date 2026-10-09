import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useMotionTemplate, useMotionValueEvent, useReducedMotion, useScroll, useTransform } from 'motion/react'
import { ArrowDown, Pause, Play } from '@phosphor-icons/react'
import { LETITSYNC_URL } from '../data.js'
import Magnetic from './Magnetic.jsx'
import { useProjectStatus, statusText, statusDotStyle } from '../ProjectStatus.jsx'

const EASE = [0.16, 1, 0.3, 1]
const TITLE = ['Code in.', 'Subdomain out.']

// Linear map of v from [a, b] to [from, to], held at the ends.
const ramp = (v, a, b, from = 0, to = 1) => from + (to - from) * Math.min(1, Math.max(0, (v - a) / (b - a)))

// Scroll story, as fractions of the pinned section. The stage opens first,
// then the scene runs from loose code to a live app on connected devices.
const OPEN_END = 0.14
const STAGES = [
  { key: 'write', label: 'Write', at: 0, title: 'It starts as code.', text: 'Every project begins as a few files on a laptop.' },
  { key: 'build', label: 'Build', at: 0.3, title: 'Then it becomes an app.', text: 'Interface, logic and server, packed into one build.' },
  { key: 'ship', label: 'Ship', at: 0.58, title: 'It ships to its own subdomain.', text: 'Its own address on strr.tech, with its own code and data.' },
  { key: 'live', label: 'Live', at: 0.82, title: 'And it runs for everyone.', text: 'Every device connects to the same live app.' },
]

function readColors() {
  const s = getComputedStyle(document.documentElement)
  return { bg: s.getPropertyValue('--dark').trim() }
}

export default function Hero() {
  const { status, checkedAt } = useProjectStatus()
  const reduce = useReducedMotion()
  const sectionRef = useRef(null)
  const stageRef = useRef(null)
  const slotRef = useRef(null)
  const canvasRef = useRef(null)
  const apiRef = useRef(null)
  const [ready, setReady] = useState(false)
  const [failed, setFailed] = useState(false)
  const [storyVisible, setStoryVisible] = useState(false)
  const [copyVisible, setCopyVisible] = useState(true)
  const [paused, setPaused] = useState(false)
  const [stage, setStage] = useState(0)
  const [rect, setRect] = useState({ t: 0, r: 0, b: 0, l: 0 })
  const staticMode = !!reduce || failed

  const { scrollYProgress } = useScroll({ target: sectionRef, offset: ['start start', 'end end'] })
  const open = useTransform(scrollYProgress, (v) => ramp(v, 0.01, OPEN_END))
  const story = useTransform(scrollYProgress, (v) => ramp(v, OPEN_END, 0.97))
  const inv = useTransform(open, (v) => 1 - v)
  const t = useTransform(inv, (v) => v * rect.t)
  const r = useTransform(inv, (v) => v * rect.r)
  const b = useTransform(inv, (v) => v * rect.b)
  const l = useTransform(inv, (v) => v * rect.l)
  const round = useTransform(inv, (v) => v * 16)
  const clipPath = useMotionTemplate`inset(${t}px ${r}px ${b}px ${l}px round ${round}px)`
  const copyOpacity = useTransform(scrollYProgress, (v) => ramp(v, 0.01, 0.08, 1, 0))
  const copyY = useTransform(scrollYProgress, (v) => ramp(v, 0, 0.1, 0, -60))
  const uiOpacity = useTransform(scrollYProgress, (v) => ramp(v, OPEN_END - 0.03, OPEN_END + 0.01))
  const bar = useTransform(story, (v) => `${v * 100}%`)
  const uiEvents = useTransform(uiOpacity, (v) => (v > 0.5 ? 'auto' : 'none'))
  const slotUi = useTransform(uiOpacity, (v) => 1 - v)
  const slotEvents = useTransform(uiOpacity, (v) => (v > 0.5 ? 'none' : 'auto'))
  useMotionValueEvent(uiOpacity, 'change', (v) => setStoryVisible(v > 0.5))
  useMotionValueEvent(copyOpacity, 'change', (v) => setCopyVisible(v > 0.05))

  function togglePause() {
    apiRef.current?.setPaused(!paused)
    setPaused(!paused)
  }

  useMotionValueEvent(story, 'change', (v) => {
    apiRef.current?.setProgress(v)
    let s = 0
    STAGES.forEach((st, i) => { if (v >= st.at) s = i })
    setStage(s)
  })

  useLayoutEffect(() => {
    function measure() {
      const s = stageRef.current?.getBoundingClientRect()
      const c = slotRef.current?.getBoundingClientRect()
      if (!s || !c) return
      setRect({ t: c.top - s.top, r: s.right - c.right, b: s.bottom - c.bottom, l: c.left - s.left })
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(stageRef.current)
    ro.observe(slotRef.current)
    return () => ro.disconnect()
  }, [])

  // Keep the scene centred in whatever part of the stage is showing.
  function refocus(v) {
    const s = stageRef.current?.getBoundingClientRect()
    if (!s || !apiRef.current) return
    const nx = ((rect.l + (s.width - rect.r)) / 2 / s.width) * 2 - 1
    const ny = -(((rect.t + (s.height - rect.b)) / 2 / s.height) * 2 - 1)
    apiRef.current.setFocus(nx * (1 - v), ny * (1 - v))
  }
  useMotionValueEvent(open, 'change', refocus)
  useEffect(() => { refocus(open.get()) }, [rect, ready]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    setReady(false)
    setFailed(false)
    setPaused(false)
    if (reduce) return
    let disposed = false, contextLost = false
    let observer
    const canvas = canvasRef.current
    const onContextLost = () => {
      if (disposed) return
      contextLost = true
      observer?.disconnect()
      apiRef.current?.dispose()
      apiRef.current = null
      setReady(false)
      setFailed(true)
    }
    canvas.addEventListener('webglcontextlost', onContextLost)
    import('./buildScene.js').then(async ({ createBuildScene }) => {
      if (disposed || !canvasRef.current) return
      const api = await createBuildScene(canvasRef.current)
      if (disposed || contextLost) { api.dispose(); return }
      apiRef.current = api
      api.setColors(readColors())
      api.setProgress(story.get())
      observer = new MutationObserver(() => apiRef.current?.setColors(readColors()))
      observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
      setReady(true)
    }).catch(() => {
      if (disposed) return
      observer?.disconnect()
      apiRef.current?.dispose()
      apiRef.current = null
      setFailed(true)
    })
    return () => {
      disposed = true
      canvas.removeEventListener('webglcontextlost', onContextLost)
      observer?.disconnect()
      apiRef.current?.dispose()
      apiRef.current = null
    }
  }, [reduce]) // eslint-disable-line react-hooks/exhaustive-deps

  function onPointerMove(e) {
    if (e.pointerType === 'touch') return
    const box = canvasRef.current.getBoundingClientRect()
    apiRef.current?.setPointer(((e.clientX - box.left) / box.width) * 2 - 1, -(((e.clientY - box.top) / box.height) * 2 - 1))
  }

  // Jump the scroll to the start of a story stage.
  function goTo(i) {
    const el = sectionRef.current
    const range = el.offsetHeight - window.innerHeight
    const v = OPEN_END + STAGES[i].at * (0.97 - OPEN_END) + 0.005
    window.scrollTo({ top: el.offsetTop + range * v, behavior: reduce ? 'auto' : 'smooth' })
  }

  const cur = STAGES[stage]

  return (
    <section ref={sectionRef} className={`hero-pin${staticMode ? ' is-static' : ''}`} aria-labelledby="hero-title">
      <div id="top" />
      <div className="hero-sticky" ref={stageRef} onPointerMove={onPointerMove} onPointerLeave={() => apiRef.current?.setPointer(null)}>
        <motion.div
          className="hero-stage"
          style={staticMode ? undefined : { clipPath }}
          initial={reduce ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.8, ease: EASE, delay: 0.25 }}
        >
          <motion.canvas
            ref={canvasRef}
            aria-hidden="true"
            initial={{ opacity: 0, scale: 1.04, filter: 'blur(8px)' }}
            animate={ready ? { opacity: 1, scale: 1, filter: 'blur(0px)' } : { opacity: 0, scale: 1.04, filter: 'blur(8px)' }}
            transition={{ duration: 1.6, ease: EASE }}
          />
        </motion.div>

        <div className="wrap hero-layout">
          <motion.div className="hero-head" style={staticMode ? { opacity: 1, y: 0 } : { opacity: copyOpacity, y: copyY }} inert={!staticMode && !copyVisible} aria-hidden={!staticMode && !copyVisible}>
            <div className="hero-head-main">
              <motion.a
                className="badge"
                href={LETITSYNC_URL}
                target="_blank"
                rel="noopener noreferrer"
                title={checkedAt ? `Website availability checked ${checkedAt}` : 'Website availability is not yet confirmed'}
                initial={reduce ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, ease: EASE }}
              >
                <span className="live-dot" data-status={status} style={statusDotStyle(status)} aria-hidden="true" /> {status === 'online' ? 'LetItSync is live' : `LetItSync · ${statusText(status)}`}
              </motion.a>
              <h1 id="hero-title" className="display-xl hero-title" aria-label={TITLE.join(' ')}>
                {TITLE.map((line, i) => (
                  <span className="line-mask" key={line} aria-hidden="true">
                    <motion.span
                      className="line"
                      initial={reduce ? false : { y: '110%', rotate: 3 }}
                      animate={{ y: '0%', rotate: 0 }}
                      transition={{ duration: 1, ease: EASE, delay: 0.1 + i * 0.12 }}
                    >
                      {i === 1 ? <><em>Subdomain</em> out.</> : line}
                    </motion.span>
                  </span>
                ))}
              </h1>
            </div>
            <motion.div
              className="hero-head-side"
              initial={reduce ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, ease: EASE, delay: 0.45 }}
            >
              <p className="lede">STRR is a small team that builds apps and prototypes. Each one ships to its own address on strr.tech.</p>
              <div className="hero-actions">
                <Magnetic>
                  <a className="btn btn-primary" href="#projects">
                    See Projects <ArrowDown size={16} weight="bold" aria-hidden="true" />
                  </a>
                </Magnetic>
              </div>
            </motion.div>
          </motion.div>

          <div className="hero-slot" ref={slotRef}>
            {staticMode && <div className="hero-fallback" aria-hidden="true"><img src="./favicon.svg" alt="" width="160" height="160" /></div>}
            {!reduce && ready && (
              <motion.button
                type="button"
                className="icon-btn hero-pause"
                style={{ opacity: slotUi, pointerEvents: slotEvents }}
                onClick={togglePause}
                aria-label={paused ? 'Play the animation' : 'Pause the animation'}
                aria-pressed={paused}
                tabIndex={storyVisible ? -1 : 0}
                aria-hidden={storyVisible}
              >
                {paused ? <Play size={16} weight="fill" /> : <Pause size={16} weight="fill" />}
              </motion.button>
            )}
          </div>
        </div>

        {/* Story UI, shown once the stage is full screen */}
        <motion.div className="story-ui" style={{ opacity: uiOpacity, pointerEvents: uiEvents }} inert={staticMode || !ready || !storyVisible} aria-hidden={staticMode || !ready || !storyVisible}>
          <div className="wrap story-inner">
            <div className="story-caption" aria-live="polite">
              <AnimatePresence mode="wait">
                <motion.div
                  key={cur.key}
                  initial={{ opacity: 0, y: 18, filter: 'blur(6px)' }}
                  animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                  exit={{ opacity: 0, y: -14, filter: 'blur(6px)' }}
                  transition={{ duration: 0.45, ease: EASE }}
                >
                  <p className="display-lg story-title">{cur.title}</p>
                  <p className="story-text">{cur.text}</p>
                </motion.div>
              </AnimatePresence>
            </div>
            <nav className="stepper" aria-label="Story steps">
              <div className="stepper-track" aria-hidden="true"><motion.i style={{ width: bar }} /></div>
              {STAGES.map((st, i) => (
                <button
                  key={st.key}
                  type="button"
                  className={`step-chip${i === stage ? ' is-on' : ''}${i < stage ? ' is-done' : ''}`}
                  aria-current={i === stage ? 'step' : undefined}
                  onClick={() => goTo(i)}
                >
                  {st.label}
                </button>
              ))}
              {!reduce && ready && (
                <button type="button" className="step-chip step-pause" onClick={togglePause} aria-label={paused ? 'Play the animation' : 'Pause the animation'} aria-pressed={paused}>
                  {paused ? <Play size={14} weight="fill" /> : <Pause size={14} weight="fill" />}
                </button>
              )}
            </nav>
          </div>
        </motion.div>

      </div>
    </section>
  )
}
