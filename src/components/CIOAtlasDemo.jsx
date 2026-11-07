import * as motion from 'motion/react-m'
import { useEffect, useRef, useState } from 'react'
import { useInView } from 'motion/react'
import { cioAtlas } from '../data.js'
import { useReducedMotion } from '../useReducedMotion.js'
import { EASE } from './motionPresets.js'

const POINTS = [[112, 88], [368, 88], [112, 252], [368, 252]]

// A small, illustrative explorer: no market quotes or external data requests.
export default function CIOAtlasDemo() {
  const ref = useRef(null)
  const visible = useInView(ref)
  const seen = useInView(ref, { once: true })
  const stage = useRef(null)
  const scene = useRef(null)
  const settings = useRef({ active: 0, reduce: false, enabled: false })
  const [renderer, setRenderer] = useState('fallback')
  const reduce = useReducedMotion()
  const [active, setActive] = useState(0)
  const lens = cioAtlas.lenses[active]

  useEffect(() => {
    const update = () => {
      settings.current = { active, reduce, enabled: visible && !document.hidden }
      scene.current?.update(settings.current)
    }
    update()
    document.addEventListener('visibilitychange', update)
    return () => document.removeEventListener('visibilitychange', update)
  }, [active, visible, reduce])

  useEffect(() => {
    if (!seen) return
    let cancelled = false
    const fail = () => {
      scene.current?.dispose()
      scene.current = null
      setRenderer('fallback')
    }
    import('./cioAtlasScene.js').then(({ createAtlasScene }) => {
      if (cancelled) return
      try {
        scene.current = createAtlasScene(stage.current, settings.current, fail)
        scene.current.update(settings.current)
        setRenderer('webgl')
      } catch (error) { console.warn('CIO explorer initialization failed:', error instanceof Error ? error.message : 'unknown graphics error'); fail() }
    }).catch(error => { if (!cancelled) { console.warn('CIO explorer module failed:', error instanceof Error ? error.message : 'module unavailable'); fail() } })
    return () => { cancelled = true; scene.current?.dispose(); scene.current = null }
  }, [seen])

  return (
    <figure className="atlas-demo" ref={ref} data-renderer={renderer} data-reduced={reduce} data-lens={lens.id}>
      <div ref={stage} className="atlas-stage" role="img" aria-label={`Illustrative CIO Atlas network: ${lens.nodes.join(", ")}. Use the lens buttons below to explore.`} style={{ position: 'relative', height: 'clamp(160px, 22vw, 272px)' }}>
        <svg className="atlas-map" viewBox="0 0 480 340" aria-hidden="true">
          <g className="atlas-globe" style={{ transform: `rotate(${active * 18}deg)` }}>
            <circle cx="240" cy="170" r="128" />
            <ellipse cx="240" cy="170" rx="128" ry="46" />
            <ellipse cx="240" cy="170" rx="46" ry="128" />
            <ellipse cx="240" cy="170" rx="92" ry="128" />
            <path d="M112 170H368M240 42V298" />
          </g>
          {POINTS.map(([x, y], index) => {
            const curve = 170 + (index < 2 ? -70 : 70) + active * 25
            const path = `M240 170 Q${x} ${curve} ${x} ${y}`
            return (
              <g key={index}>
                <motion.path className="atlas-route" d={path} initial={false} animate={{ d: path }} transition={{ duration: reduce ? 0 : 0.65, ease: EASE }} />
                <circle className="atlas-node" cx={x} cy={y} r="5" />
                <text className="atlas-node-label" x={x} y={y + (index < 2 ? -23 : 31)} textAnchor="middle">{lens.nodes[index]}</text>
              </g>
            )
          })}
          <circle className="atlas-hub" cx="240" cy="170" r="49" />
          <text className="atlas-hub-title" x="240" y="169" textAnchor="middle">CIO</text>
          <text className="atlas-hub-subtitle" x="240" y="190" textAnchor="middle">ATLAS</text>
        </svg>
        <div className="atlas-labels" aria-hidden="true" style={{ visibility: renderer === 'webgl' ? 'visible' : 'hidden' }}>
          {lens.nodes.map((node, index) => <span className="atlas-label" data-node={index} key={index}><span className="atlas-label-copy" key={`${lens.id}-${index}`}>{node}</span></span>)}
          <svg className="atlas-wordmark" viewBox="0 0 120 100" focusable="false">
            <text x="60" y="57" textAnchor="middle">CIO</text>
            <text className="atlas-wordmark-subtitle" x="60" y="82" textAnchor="middle">ATLAS</text>
          </svg>
        </div>
      </div>
      <p className="atlas-intro">{cioAtlas.blurb}</p>
      <div className="atlas-controls" style={{ position: 'relative' }} role="group" aria-label="Explore CIO Atlas">
        {cioAtlas.lenses.map((item, index) => (
          <button key={item.id} type="button" className="step-chip atlas-lens" title={item.title} aria-pressed={active === index} onClick={() => setActive(index)}>{item.label}</button>
        ))}
        <span className="atlas-selection" aria-hidden="true" style={{ position: 'absolute', transform: `translateX(calc(${active * 100}% + ${active * 4}px))` }} />
      </div>
      <figcaption className="atlas-caption" aria-live="polite">
        <span className="atlas-caption-copy" key={lens.id}>
          <strong>{lens.title}</strong>
          <span>{lens.description}</span>
        </span>
      </figcaption>
      <p className="atlas-demo-note mono">{renderer === 'webgl' && !reduce ? 'Drag to rotate or select a lens' : 'Select a lens to explore'}</p>
    </figure>
  )
}
