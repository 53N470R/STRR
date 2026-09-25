// The STRR mark: three strings, the middle one plucked. Same drawing as the favicon.
export default function Brand({ href = '#top' }) {
  return (
    <a href={href} className="brand" aria-label="STRR home">
      <svg className="brand-mark" viewBox="0 0 64 64" aria-hidden="true">
        <rect width="64" height="64" rx="14" />
        <path d="M13 22 H51" stroke="#faf9f5" strokeWidth="4" strokeLinecap="round" />
        <path d="M13 33 C21 33 24 25 32 25 C40 25 43 33 51 33" fill="none" stroke="#cc785c" strokeWidth="4" strokeLinecap="round" />
        <path d="M13 44 H51" stroke="#faf9f5" strokeWidth="4" strokeLinecap="round" />
      </svg>
      <span className="brand-name" translate="no">STRR</span>
    </a>
  )
}
