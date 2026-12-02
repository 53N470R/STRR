import { useState } from 'react'
import { useReducedMotion } from '../useReducedMotion.js'
import EarthGlobe from './EarthGlobe.jsx'

const views = [
  { id: 'satellite', name: 'Satellite', text: 'Land, oceans and cloud cover.', icon: '◉' },
  { id: 'plates', name: 'Tectonic plates', text: 'The boundaries beneath our feet.', icon: '⌁' },
  { id: 'night', name: 'Night lights', text: 'Human activity, seen after dark.', icon: '✦' },
  { id: 'events', name: 'Natural events', text: 'Fires, storms and earthquakes.', icon: '◎' },
]

export function EarthMark({ paused = false }) {
  return <EarthGlobe compact paused={paused} />
}

export default function EarthOSDemo() {
  const [view, setView] = useState('satellite')
  const reduced = useReducedMotion()
  const selected = views.find(v => v.id === view)
  return <div className="earth-layers-demo" data-layer={view} data-reduced={reduced}>
    <div className="earth-copy">
      <span className="mono earth-eyebrow">One planet. Different perspectives.</span>
      <p className="earth-intro">Explore Earth’s layers.</p>
      <p className="earth-layer-caption" aria-live="polite">{selected.text}</p>
    </div>
    <figure className="earth-layer-stack" aria-label="Explore Earth layers">
      <div className="earth-layer-planes" role="group" aria-label="Select an Earth layer">
        {views.map((v, i) => <button type="button" key={v.id} className={`earth-layer-plane layer-${v.id}`} data-selected={view === v.id} aria-pressed={view === v.id} aria-label={v.name} onClick={() => setView(v.id)} style={{ '--layer-index': i }}>
          <span className="earth-plane-grid" />
          <span className="earth-plane-symbol">{v.icon}</span>
          <span className="earth-plane-label mono">{v.name}</span>
        </button>)}
      </div>
      <figcaption className="mono">{selected.name}</figcaption>
    </figure>
  </div>
}
