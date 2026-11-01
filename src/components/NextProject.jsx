import * as motion from 'motion/react-m'
import { useEffect, useRef, useState } from 'react'
import { useInView } from 'motion/react'
import { useReducedMotion } from '../useReducedMotion.js'
import { reveal3d } from './motionPresets.js'

const LETTERS = 'abcdefghijklmnopqrstuvwxyz'
const LEN = 7

// The next project's name isn't decided, so its address keeps scrambling.
function useScramble(reduce, visible) {
  const [name, setName] = useState('•'.repeat(LEN))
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
  const visible = useInView(ref)
  const name = useScramble(reduce, visible)
  useEffect(() => {
    if (visible && !reduce) import('./nextProjectTheme.css').catch(() => {})
  }, [visible, reduce])
  useEffect(() => {
    const card = ref.current
    const resume = () => { card.dataset.animationRunning = String(visible && !document.hidden) }
    resume()
    document.addEventListener('visibilitychange', resume)
    return () => document.removeEventListener('visibilitychange', resume)
  }, [visible])
  return (
    <motion.article ref={ref} className="next-card" data-animation-running="false" data-reduced={reduce} {...reveal3d} aria-label="Next project, coming soon">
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
