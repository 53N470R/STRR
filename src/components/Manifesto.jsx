import { ArrowDown } from '@phosphor-icons/react'

export default function Manifesto() {
  return (
    <section id="about" className="band-soft" aria-labelledby="about-title">
      <div className="wrap manifesto">
        <h2 className="mono section-label" id="about-title">About STRR</h2>
        <div className="manifesto-body">
          <p className="display-md manifesto-text">Start with a problem we have. Build the smallest thing that fixes it.</p>
          <p className="lede">Founded on 22 September 2026, STRR is an independent technology venture building practical digital products. We put each project online at its own address and keep working on the ones people use.</p>
          <a className="portfolio-link" href="#projects">Explore the projects <ArrowDown size={16} aria-hidden="true" /></a>
        </div>
      </div>
    </section>
  )
}
