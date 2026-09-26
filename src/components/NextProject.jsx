import { useEffect, useState } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { reveal3d } from './motionPresets.js'

const LETTERS = 'abcdefghijklmnopqrstuvwxyz'
const LEN = 7

// The next project's name isn't decided, so its address keeps scrambling.
function useScramble(reduce) {
  const [name, setName] = useState('•'.repeat(LEN))
  useEffect(() => {
    if (reduce) return
    const id = setInterval(() => {
      setName(Array.from({ length: LEN }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join(''))
    }, 110)
    return () => clearInterval(id)
  }, [reduce])
  return name
}

export default function NextProject() {
  const reduce = useReducedMotion()
  const name = useScramble(reduce)
  return (
    <motion.article className="next-card" {...reveal3d} aria-label="Next project, coming soon">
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
