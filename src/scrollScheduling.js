// Lenis otherwise requests a frame forever, even while the page is stationary.
// All wheel and anchor scrolling enters its public scrollTo method.
export function scheduleSmoothScroll(lenis, request = requestAnimationFrame, cancel = cancelAnimationFrame, now = () => performance.now()) {
  let frame = 0, active = true
  const original = lenis.scrollTo
  const tick = time => {
    lenis.raf(time)
    frame = 0
    if (active && lenis.isScrolling === 'smooth') frame = request(tick)
  }
  lenis.scrollTo = function (...args) {
    // Refresh the clock before starting after idle, retaining the original lerp.
    if (!frame) lenis.raf(now())
    const result = original.apply(this, args)
    if (active && !frame && lenis.isScrolling === 'smooth') frame = request(tick)
    return result
  }
  return () => { active = false; cancel(frame); frame = 0; lenis.scrollTo = original }
}
