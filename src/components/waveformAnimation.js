export const WAVE_PERIOD = 240 // px, one repeat of the waveform

// The general animation engine is only needed while this below-fold demo is visible.
export function startWaveform(groups, load = () => import('motion').then(({ animate }) => ({ animate }))) {
  let active = true, controls
  load().then(({ animate }) => {
    if (!active) return
    controls = animate(0, -WAVE_PERIOD, {
      duration: 3.2, ease: 'linear', repeat: Infinity,
      onUpdate: value => groups.current.forEach(group => group?.setAttribute('transform', `translate(${value} 0)`)),
    })
  }).catch(() => { /* Keep the demo and its sync controls usable if the chunk fails. */ })
  return () => { active = false; controls?.stop() }
}
