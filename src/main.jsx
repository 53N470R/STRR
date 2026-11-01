import { StrictMode } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import { MotionConfig } from 'motion/react'
import './fonts.css'
import 'lenis/dist/lenis.css'
import './styles.css'
import App from './App.jsx'

const app = (
  <StrictMode>
    <MotionConfig reducedMotion="user">
      <App />
    </MotionConfig>
  </StrictMode>
)
const root = document.getElementById('root')
// Attach behavior to the prerendered page; development's empty root still mounts normally.
if (root.hasChildNodes()) hydrateRoot(root, app)
else createRoot(root).render(app)
document.documentElement.dataset.appReady = 'true'
