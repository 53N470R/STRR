import { useEffect } from 'react'
import Lenis from 'lenis'
import Nav from './components/Nav.jsx'
import Hero from './components/Hero.jsx'
import Manifesto from './components/Manifesto.jsx'
import Projects from './components/Projects.jsx'
import Team from './components/Team.jsx'
import Footer from './components/Footer.jsx'

function useSmoothScroll() {
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const lenis = new Lenis({ autoRaf: true, lerp: 0.1, anchors: { offset: -72 } })
    return () => lenis.destroy()
  }, [])
}

export default function App() {
  useSmoothScroll()
  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <Nav />
      <main id="main">
        <Hero />
        <Manifesto />
        <Projects />
        <Team />
      </main>
      <Footer />
    </>
  )
}
