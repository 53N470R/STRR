import { useEffect, useRef } from 'react'
import { useInView } from 'motion/react'
import { useReducedMotion } from '../useReducedMotion.js'

export default function EarthGlobe({ compact = false, paused = false, view = 'surface' }) {
  const host = useRef(null), api = useRef(null), latest = useRef({})
  const near = useInView(host, { margin: '120px', once: true })
  const visible = useInView(host)
  const reduced = useReducedMotion()
  useEffect(() => {
    latest.current = { visible, reduced, paused, view }
    api.current?.update(latest.current)
  }, [visible, reduced, paused, view])
  useEffect(() => {
    if (!near) return
    let disposed = false
    import('./earthGlobeScene.js').then(({ mountEarthGlobe }) => {
      if (disposed || !host.current) return
      try {
        api.current = mountEarthGlobe(host.current, { compact })
        api.current.update(latest.current)
      } catch { /* Keep the photographic fallback when WebGL is unavailable. */ }
    }).catch(() => {})
    return () => { disposed = true; api.current?.dispose(); api.current = null }
  }, [near, compact])
  return <div ref={host} className={`earth-globe${compact ? ' is-compact' : ''}`} role="img" tabIndex={0}
    aria-label="Earth globe. Drag with the mouse or use arrow keys to rotate."
    data-renderer="fallback" data-animation-running="false" data-dragging="false">
    <img className="earth-globe-fallback" src="/projects/earth-surface.jpg" width="2048" height="1024" alt="" loading="lazy" draggable="false" />
  </div>
}
