import { useState } from 'react'
import { weekcode } from '../data.js'

export function WeekCodeMark() {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <path d="M13 18 4 32 13 46M51 18 60 32 51 46" fill="none" stroke="var(--wc-accent)" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="m19 20 6 24 7-16 7 16 6-24" fill="none" stroke="var(--wc-text)" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export default function WeekCodeDemo() {
  const [ran, setRan] = useState(false)
  return (
    <div className="weekcode-demo">
      <div className="weekcode-copy">
        <span className="weekcode-eyebrow mono">A little code. Every week.</span>
        <p className="weekcode-intro">{weekcode.blurb}</p>
        <p className="weekcode-detail">Read the problem. Write your solution.<br />Keep building your skills.</p>
        <span className="weekcode-note mono">Try the example</span>
      </div>
      <figure className="weekcode-editor" aria-label="Illustrative coding exercise" data-ran={ran}>
        <div className="weekcode-editor-head mono"><span aria-hidden="true">{'</>'}</span> practice.js <span className="weekcode-editor-label">EXAMPLE</span></div>
        <pre className="weekcode-code"><code><span className="weekcode-line"><i aria-hidden="true">1</i><span><b>const</b> add = (a, b) =&gt; {'{'}</span></span>{'\n'}<span className="weekcode-line"><i aria-hidden="true">2</i><span>  <b>return</b> a + b;</span></span>{'\n'}<span className="weekcode-line"><i aria-hidden="true">3</i><span>{'}'};</span></span>{'\n'}<span className="weekcode-line"><i aria-hidden="true">4</i><span>add(<em>2</em>, <em>3</em>);</span></span></code></pre>
        <figcaption className="weekcode-result">
          <span className="mono" role="status">{ran ? <>✓ Output: {2 + 3}</> : 'Ready to run'}</span>
          <button type="button" className="btn btn-sm weekcode-run" onClick={() => setRan(!ran)}>{ran ? 'Reset example' : 'Run example'} <span aria-hidden="true">{ran ? '↺' : '→'}</span></button>
        </figcaption>
      </figure>
    </div>
  )
}
