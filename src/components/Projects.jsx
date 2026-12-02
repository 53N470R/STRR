import AtlasLogo from './AtlasLogo.jsx'
import * as motion from 'motion/react-m'
import { ArrowUpRight } from '@phosphor-icons/react'
import { cioAtlas, weekcode, earthOS, letitsync as p } from '../data.js'
import EarthOSDemo, { EarthMark } from './EarthOSDemo.jsx'
import EarthOSBackground from './EarthOSBackground.jsx'
import ProjectContributors from './ProjectContributors.jsx'
import SyncDemo from './SyncDemo.jsx'
import NextProject from './NextProject.jsx'
import LogoTile3D from './LogoTile3D.jsx'
import CIOAtlasDemo from './CIOAtlasDemo.jsx'
import WeekCodeDemo, { WeekCodeMark } from './WeekCodeDemo.jsx'
import WeekCodeBackground from './WeekCodeBackground.jsx'
import { reveal3d as reveal } from './motionPresets.js'
import { useProjectStatus, statusText, statusDotStyle } from '../ProjectStatus.jsx'

const pendingSpots = new WeakMap()
function spot(e) {
  const el = e.currentTarget
  const pending = pendingSpots.get(el)
  if (pending) { pending.x = e.clientX; pending.y = e.clientY; return }
  const point = { x: e.clientX, y: e.clientY, frame: 0 }
  point.frame = requestAnimationFrame(() => {
    pendingSpots.delete(el)
    if (!el.isConnected) return
    const r = el.getBoundingClientRect()
    el.style.setProperty('--mx', `${point.x - r.left}px`)
    el.style.setProperty('--my', `${point.y - r.top}px`)
    el.style.setProperty('--spot', 1)
  })
  pendingSpots.set(el, point)
}
function clearSpot(e) {
  const el = e.currentTarget
  const pending = pendingSpots.get(el)
  if (pending) { cancelAnimationFrame(pending.frame); pendingSpots.delete(el) }
  el.style.setProperty('--spot', 0)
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
          <p className="lede">Everything we have running. Open a project and explore.</p>
        </motion.div>

        <motion.article className="product sync-project" {...reveal} aria-labelledby="lis-title" onPointerMove={spot} onPointerLeave={clearSpot}>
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
          <ProjectContributors names={p.contributors} />
        </motion.article>

        <motion.article className="product cio-project" {...reveal} aria-labelledby="cio-title" onPointerMove={spot} onPointerLeave={clearSpot}>
          <div className="sync-project-head">
            <div className="product-id">
              <AtlasLogo />
              <div><h3 id="cio-title">{cioAtlas.name}</h3><span className="product-status mono"><span className="live-dot" aria-hidden="true" /> CIO is live</span></div>
            </div>
            <a className="btn cio-open" href={cioAtlas.url} target="_blank" rel="noopener noreferrer">
              Open CIO Atlas <ArrowUpRight size={16} weight="bold" aria-hidden="true" />
            </a>
          </div>
          <div className="product-demo"><CIOAtlasDemo /></div>
          <ProjectContributors names={cioAtlas.contributors} />
        </motion.article>

        <motion.article className="product weekcode-project" {...reveal} aria-labelledby="weekcode-title" onPointerMove={spot} onPointerLeave={clearSpot}>
          <WeekCodeBackground />
          <div className="sync-project-head">
            <div className="product-id">
              <span className="weekcode-mark"><WeekCodeMark /></span>
              <div><h3 id="weekcode-title">Week<span>Code</span></h3><span className="product-status mono"><span className="live-dot" aria-hidden="true" /> {weekcode.name} is live</span></div>
            </div>
            <a className="btn weekcode-open" href={weekcode.url} target="_blank" rel="noopener noreferrer">
              Open WeekCode <ArrowUpRight size={16} weight="bold" aria-hidden="true" />
            </a>
          </div>
          <div className="product-demo"><WeekCodeDemo /></div>
          <ProjectContributors names={weekcode.contributors} />
        </motion.article>

        <motion.article id="earthos" className="product earth-project" {...reveal} aria-labelledby="earthos-title" onPointerMove={spot} onPointerLeave={clearSpot}>
          <EarthOSBackground />
          <div className="sync-project-head">
            <div className="product-id">
              <span className="earth-mark"><EarthMark /></span>
              <div><h3 id="earthos-title">Earth<span>OS</span></h3><span className="product-status mono">{earthOS.host}</span></div>
            </div>
            <a className="btn earth-open" href={earthOS.url} target="_blank" rel="noopener noreferrer">Open EarthOS <ArrowUpRight size={16} weight="bold" aria-hidden="true" /></a>
          </div>
          <div className="product-demo"><EarthOSDemo /></div>
          <ProjectContributors names={earthOS.contributors} />
        </motion.article>

        <NextProject />
      </div>
    </section>
  )
}
