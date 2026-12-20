import AnimationProvider from './AnimationProvider.jsx'
import Nav from './components/Nav.jsx'
import Hero from './components/Hero.jsx'
import Manifesto from './components/Manifesto.jsx'
import Projects from './components/Projects.jsx'
import Team from './components/Team.jsx'
import Footer from './components/Footer.jsx'
import { ProjectStatusProvider } from './ProjectStatus.jsx'

export default function App() {
  return (
    <AnimationProvider>
      <ProjectStatusProvider>
        <a className="skip" href="#main">Skip to content</a>
        <Nav />
        <main id="main" tabIndex={-1}>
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
