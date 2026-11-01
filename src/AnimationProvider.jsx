import { createContext, useCallback, useState } from 'react'
import { LazyMotion } from 'motion/react'

export const AnimationFailureContext = createContext(false)

export default function AnimationProvider({ children }) {
  const [failed, setFailed] = useState(false)
  const loadFeatures = useCallback(async () => {
    try {
      const { default: features } = await import('./motionFeatures.js')
      document.documentElement.dataset.enhancement = 'ready'
      return features
    } catch {
      document.documentElement.dataset.enhancement = 'failed'
      setFailed(true)
      // LazyMotion accepts an empty feature bundle; CSS and native controls
      // remain usable, while the shared motion hook stops decorative scenes.
      return {}
    }
  }, [])
  return (
    <AnimationFailureContext.Provider value={failed}>
      <LazyMotion features={loadFeatures} strict>{children}</LazyMotion>
    </AnimationFailureContext.Provider>
  )
}
