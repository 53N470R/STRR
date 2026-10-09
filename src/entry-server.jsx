import { renderToString } from 'react-dom/server'
import { MotionConfig } from 'motion/react'
import App from './App.jsx'

// Render the same components at build time. The browser retains its original
// client-rendering/entrance animation behavior; no second UI template exists.
export function render() {
  return renderToString(<MotionConfig reducedMotion="user"><App /></MotionConfig>)
}
