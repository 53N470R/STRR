import { useSyncExternalStore } from 'react'
import { useReducedMotion as useMotionReducedMotion } from 'motion/react'

const subscribe = () => () => {}
const serverSnapshot = () => null

// Match the prerender's first render, then apply the browser preference.
export function useReducedMotion() {
  const reduced = useMotionReducedMotion()
  return !!useSyncExternalStore(subscribe, () => reduced, serverSnapshot)
}
