import { stackMarkup } from './logoStack.js'

// Built once: the markup never changes, only the CSS animation runs.
const MARK = stackMarkup({ bottom: 'themed', animated: true })

// The STRR mark: three layers of cubes with a wave rolling up through them.
export default function Brand({ href = '#top', onClick }) {
  return (
    <a href={href} className="brand" aria-label="STRR home" onClick={onClick}>
      <svg className="brand-mark" viewBox="0 0 100 100" aria-hidden="true" dangerouslySetInnerHTML={{ __html: MARK }} />
      <span className="brand-name" translate="no">STRR</span>
    </a>
  )
}
