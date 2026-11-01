import { stackMarkup } from './logoStack.js'
import { useEffect, useId, useMemo, useRef } from 'react'


// The STRR mark: three layers of cubes with a wave rolling up through them.
export default function Brand({ href = '#top', onClick }) {
  const ref = useRef(null)
  const id = useId()
  const mark = useMemo(() => stackMarkup({ bottom: 'themed', animated: true, symbolPrefix: `strr-${id.replaceAll(':', '')}` }), [id])
  useEffect(() => {
    const mark = ref.current
    let visible = false
    const resume = () => { mark.dataset.animationRunning = String(visible && !document.hidden) }
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; resume() })
    observer.observe(mark)
    document.addEventListener('visibilitychange', resume)
    return () => { observer.disconnect(); document.removeEventListener('visibilitychange', resume) }
  }, [])
  return (
    <a href={href} className="brand" aria-label="STRR home" onClick={onClick}>
      <svg ref={ref} className="brand-mark" data-animation-running="false" viewBox="0 0 100 100" aria-hidden="true" dangerouslySetInnerHTML={{ __html: mark }} />
      <span className="brand-name" translate="no">STRR</span>
    </a>
  )
}
