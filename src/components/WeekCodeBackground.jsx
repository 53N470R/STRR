import { useEffect, useRef } from 'react'
import { useInView } from 'motion/react'
import { useReducedMotion } from '../useReducedMotion.js'
import { createWeekCodeSymbols } from './weekcodeSymbols.js'

export default function WeekCodeBackground() {
  const canvas = useRef(null)
  const background = useRef(null)
  const emissions = useRef(null)
  const visible = useInView(canvas)
  const reduced = useReducedMotion()
  useEffect(() => {
    background.current = createWeekCodeSymbols(canvas.current, emissions.current)
    return () => { background.current?.dispose(); background.current = null }
  }, [])
  useEffect(() => { background.current?.update({ visible, reduced }) }, [visible, reduced])
  return <><canvas ref={canvas} className="weekcode-background" aria-hidden="true" data-animation-running="false" data-reduced={reduced} /><canvas ref={emissions} className="weekcode-emissions" aria-hidden="true" /></>
}
