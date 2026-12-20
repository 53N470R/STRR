import { stackMarkup } from './components/logoStack.js'

const artwork = document.querySelector('.directory-stack')
if (artwork) {
  artwork.innerHTML = stackMarkup({ bottom: 'dark', animated: true, symbolPrefix: 'directory-cube' })
}

const scene = document.querySelector('.directory-art')
if (scene) {
  const motionAllowed = matchMedia('(prefers-reduced-motion: no-preference)')
  scene.addEventListener('pointermove', event => {
    if (!motionAllowed.matches || event.pointerType !== 'mouse') return
    const bounds = scene.getBoundingClientRect()
    const x = (event.clientX - bounds.left) / bounds.width - 0.5
    const y = (event.clientY - bounds.top) / bounds.height - 0.5
    scene.style.setProperty('--tilt-x', `${-y * 28}deg`)
    scene.style.setProperty('--tilt-y', `${x * 36}deg`)
  })
  scene.addEventListener('pointerleave', () => {
    scene.style.removeProperty('--tilt-x')
    scene.style.removeProperty('--tilt-y')
  })
  new IntersectionObserver(([entry]) => {
    scene.toggleAttribute('data-offscreen', !entry.isIntersecting)
  }).observe(scene)
}
