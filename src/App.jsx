import { useEffect } from 'react'
import Lenis from 'lenis'
import AnimationProvider from './AnimationProvider.jsx'
import { scheduleSmoothScroll } from './scrollScheduling.js'
import Nav from './components/Nav.jsx'
import Hero from './components/Hero.jsx'
import Manifesto from './components/Manifesto.jsx'
import Projects from './components/Projects.jsx'
import Team from './components/Team.jsx'
import Footer from './components/Footer.jsx'
import { ProjectStatusProvider } from './ProjectStatus.jsx'

function useSmoothScroll() {
  useEffect(() => {
    const media = matchMedia('(prefers-reduced-motion: reduce)')
    let lenis, stopFrames
    const update = () => {
      stopFrames?.()
      lenis?.destroy()
      lenis = media.matches ? undefined : new Lenis({ autoRaf: false, lerp: 0.1, anchors: { offset: -72 } })
      stopFrames = lenis ? scheduleSmoothScroll(lenis) : undefined
    }
    update()
    media.addEventListener('change', update)
    return () => { media.removeEventListener('change', update); stopFrames?.(); lenis?.destroy() }
  }, [])
}

export default function App() {
  useSmoothScroll()
  return (
    <AnimationProvider>
      <ProjectStatusProvider>
        <a className="skip" href="#main">Skip to content</a>
        <Nav />
        <main id="main">
          <Hero />
          <Manifesto />
          <Projects />
          <Team />
        </main>
        <Footer />
      </ProjectStatusProvider>
    </AnimationProvider>
  )
}
