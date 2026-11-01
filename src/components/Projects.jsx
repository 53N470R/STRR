import * as motion from 'motion/react-m'
import { ArrowUpRight } from '@phosphor-icons/react'
import { cioAtlas, letitsync as p } from '../data.js'
import SyncDemo from './SyncDemo.jsx'
import NextProject from './NextProject.jsx'
import LogoTile3D from './LogoTile3D.jsx'
import CIOAtlasDemo from './CIOAtlasDemo.jsx'
import { reveal3d as reveal } from './motionPresets.js'
import { useProjectStatus, statusText, statusDotStyle } from '../ProjectStatus.jsx'

function spot(e) {
  const el = e.currentTarget
  const r = el.getBoundingClientRect()
  el.style.setProperty('--mx', `${e.clientX - r.left}px`)
  el.style.setProperty('--my', `${e.clientY - r.top}px`)
  el.style.setProperty('--spot', 1)
}

function ProjectAvailability() {
  const { status, checkedAt } = useProjectStatus()
  return (
    <span className="product-status mono" aria-live="polite" title={checkedAt ? `Website availability checked ${checkedAt}` : 'Website availability is not yet confirmed'}>
      <span className="live-dot" data-status={status} style={statusDotStyle(status)} aria-hidden="true" /> {statusText(status)} at {p.host}
    </span>
  )
}

export default function Projects() {
  return (
    <section id="projects" className="section" aria-labelledby="projects-title">
      <div className="wrap">
        <motion.div className="section-head" {...reveal}>
          <h2 id="projects-title" className="display-lg">Projects</h2>
          <p className="lede">Everything we have running. Each one opens on its own subdomain.</p>
        </motion.div>

        <motion.article className="product sync-project" {...reveal} aria-labelledby="lis-title" onPointerMove={spot} onPointerLeave={(e) => e.currentTarget.style.setProperty('--spot', 0)}>
          <div className="sync-project-head">
            <div className="product-id">
              <LogoTile3D size={84} />
              <div><h3 id="lis-title">{p.name}</h3><ProjectAvailability /></div>
            </div>
            <a className="btn btn-primary" href={p.url} target="_blank" rel="noopener noreferrer">
              Open LetItSync <ArrowUpRight size={16} weight="bold" aria-hidden="true" />
            </a>
          </div>
          <div className="product-demo"><SyncDemo /></div>
        </motion.article>

        <motion.article className="product cio-project" {...reveal} aria-labelledby="cio-title" onPointerMove={spot} onPointerLeave={(e) => e.currentTarget.style.setProperty('--spot', 0)}>
          <div className="sync-project-head">
            <div className="product-id">
              <span className="cio-mark" aria-hidden="true">CIO</span>
              <div><h3 id="cio-title">{cioAtlas.name}</h3><span className="product-status mono"><span className="live-dot" aria-hidden="true" /> CIO is live</span></div>
            </div>
            <a className="btn cio-open" href={cioAtlas.url} target="_blank" rel="noopener noreferrer">
              Open CIO Atlas <ArrowUpRight size={16} weight="bold" aria-hidden="true" />
            </a>
          </div>
          <div className="product-demo"><CIOAtlasDemo /></div>
        </motion.article>

        <NextProject />
      </div>
    </section>
  )
}
