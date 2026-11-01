import { useContext, useSyncExternalStore } from 'react'
import { AnimationFailureContext } from './AnimationProvider.jsx'

let media
const preference = () => media ||= window.matchMedia('(prefers-reduced-motion: reduce)')
const subscribe = notify => {
  const query = preference()
  query.addEventListener('change', notify)
  return () => query.removeEventListener('change', notify)
}
const snapshot = () => preference().matches
const serverSnapshot = () => false

// Match the prerender's first render, then apply the browser preference.
export function useReducedMotion() {
  const failed = useContext(AnimationFailureContext)
  const reduced = useSyncExternalStore(subscribe, snapshot, serverSnapshot)
  return reduced || failed
}
