import { useEffect, useRef, useState } from 'react'
import { animate, motion, useInView } from 'motion/react'
import { useReducedMotion } from '../useReducedMotion.js'

// The same track on three devices, drifting apart, then pulled onto one playhead.

const DEVICES = ['Phone A', 'Phone B', 'Laptop']
// Visual shift per ms of drift. Small, because the waveform repeats every
// PERIOD px and a big shift would wrap round and look aligned again.
const PX_PER_MS = 0.12

// A random drift between 5 and 950 ms either way, always ending in 0 or 5.
const randomDrift = () => (Math.random() < 0.5 ? -1 : 1) * 5 * (1 + Math.floor(Math.random() * 190))
const newDrifts = () => DEVICES.map(randomDrift)
function initialDrifts() {
  // Adopt the server's random example instead of generating different hydration markup.
  const seed = typeof document === 'undefined' ? null : document.querySelector('.sd')?.dataset.syncDrifts
  const values = seed?.split(',').map(Number)
  if (values?.length === DEVICES.length && values.every(v => Number.isFinite(v) && Math.abs(v) >= 5 && Math.abs(v) <= 950 && v % 5 === 0)) return values
  return newDrifts()
}
const PERIOD = 240 // px, one repeat of the waveform
const BAR = 4

const bars = (() => {
  const out = []
  for (let x = 0; x < PERIOD * 6; x += BAR) {
    const p = (x % PERIOD) / PERIOD
    const beat = Math.exp(-((p * 4) % 1) * 5) // four beats per period
    const h = 4 + 24 * beat * (0.75 + 0.25 * Math.sin(p * 37)) + 4 * Math.abs(Math.sin(p * 91))
    out.push(`M${x + 1} ${22 - h / 2}V${22 + h / 2}`)
  }
  return out.join('')
})()

function Row({ name, drift, synced, scrollRef }) {
  const offset = synced ? 0 : drift * PX_PER_MS
  return (
    <div className="sd-row">
      <span className="sd-name">{name}</span>
      <div className="sd-track">
        <motion.svg
          className="sd-wave"
          viewBox={`0 0 ${PERIOD * 6} 44`}
          width={PERIOD * 6}
          height="44"
          animate={{ x: -offset }}
          transition={{ type: 'spring', stiffness: 120, damping: 16 }}
          aria-hidden="true"
        >
          <g ref={scrollRef}>
            <path d={bars} stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </g>
        </motion.svg>
      </div>
      <span className="mono sd-ms">{synced ? '0 ms' : `${drift > 0 ? '+' : ''}${drift} ms`}</span>
    </div>
  )
}

export default function SyncDemo() {
  const ref = useRef(null)
  const inView = useInView(ref, { once: true, amount: 0.6 })
  // The waveforms only scroll while the demo is on screen.
  const visible = useInView(ref)
  const [synced, setSynced] = useState(false)
  const [drifts, setDrifts] = useState(initialDrifts)

  // New random offsets every time the devices are let loose.
  function toggle() {
    if (synced) setDrifts(newDrifts())
    setSynced(!synced)
  }
  const reduce = useReducedMotion()
  const groups = useRef([])

  useEffect(() => {
    if (!inView) return
    const t = setTimeout(() => setSynced(true), 1200)
    return () => clearTimeout(t)
  }, [inView])

  useEffect(() => {
    if (reduce || !visible) return
    const controls = animate(0, -PERIOD, {
      duration: 3.2, ease: 'linear', repeat: Infinity,
      onUpdate: (v) => groups.current.forEach((g) => g?.setAttribute('transform', `translate(${v} 0)`)),
    })
    return () => controls.stop()
  }, [reduce, visible])

  return (
    <figure className="sd" ref={ref} data-sync-drifts={drifts.join(',')}>
      <div className="sd-rows">
        <div className="sd-playhead" aria-hidden="true" />
        {DEVICES.map((name, i) => (
          <Row key={name} name={name} drift={drifts[i]} synced={synced} scrollRef={(el) => (groups.current[i] = el)} />
        ))}
      </div>
      <figcaption className="sd-foot">
        <span className="sd-state" aria-live="polite">
          {synced ? <><b>In sync.</b> All three play the same beat.</> : <><b>Drifting.</b> Each device is at a different point in the song.</>}
        </span>
        <button type="button" className="btn btn-on-dark btn-sm" onClick={toggle}>
          {synced ? 'Let Them Drift' : 'Sync Them'}
        </button>
      </figcaption>
    </figure>
  )
}
