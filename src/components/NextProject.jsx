import { useEffect, useRef, useState } from 'react'
import { motion, useInView } from 'motion/react'
import { useReducedMotion } from '../useReducedMotion.js'
import { reveal3d } from './motionPresets.js'

const LETTERS = 'abcdefghijklmnopqrstuvwxyz'
const LEN = 7

// The next project's name isn't decided, so its address keeps scrambling.
function useScramble(reduce, ref) {
  const [name, setName] = useState('•'.repeat(LEN))
  const visible = useInView(ref)
  useEffect(() => {
    if (reduce || !visible) return
    let id
    const scramble = () => {
      setName(Array.from({ length: LEN }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join(''))
    }
    const resume = () => {
      clearInterval(id)
      if (!document.hidden) id = setInterval(scramble, 110)
    }
    resume()
    document.addEventListener('visibilitychange', resume)
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', resume) }
  }, [reduce, visible])
  return name
}

export default function NextProject() {
  const ref = useRef(null)
  const reduce = useReducedMotion()
  const name = useScramble(reduce, ref)
  return (
    <motion.article ref={ref} className="next-card" {...reveal3d} aria-label="Next project, coming soon">
      <div className="next-icon" aria-hidden="true">
        <span className="next-ring" />
        <span className="next-core" />
      </div>
      <div className="next-body">
        <div className="next-top">
          <h3>Next project</h3>
          <span className="next-status"><i aria-hidden="true" /> In the workshop</span>
        </div>
        <p className="next-host mono" aria-hidden="true"><span>{name}</span>.strr.tech</p>
        <div className="next-skeleton" aria-hidden="true"><i /><i /><i /></div>
        <p className="next-note">New projects will be updated here.</p>
      </div>
    </motion.article>
  )
}
