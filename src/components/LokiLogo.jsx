import { useEffect, useId, useRef } from 'react'
import { useReducedMotion } from '../useReducedMotion.js'

// Layered vector sculpture: no text or raster blur at small sizes.
export default function LokiLogo() {
  const ref = useRef(null)
  const id = useId().replace(/:/g, '')
  const reduce = useReducedMotion()
  useEffect(() => {
    const el = ref.current
    let frame = 0
    let started = 0
    let animations = []
    const reset = () => {
      cancelAnimationFrame(frame)
      frame = 0
      for (const animation of animations) animation.updatePlaybackRate(1)
      animations = []
    }
    const tick = now => {
      if (document.hidden || el.dataset.running !== 'true') { reset(); return }
      const progress = Math.min((now - started) / 4500, 1)
      const eased = progress * progress * (3 - 2 * progress)
      if (!animations.length) animations = el.getAnimations({ subtree: true }).filter(animation => ['loki-effort', 'loki-flow'].includes(animation.animationName))
      for (const animation of animations) {
        // Change playback rate without resetting the phase or introducing pauses.
        const maximum = animation.animationName === 'loki-effort' ? 10 : 3.5
        animation.updatePlaybackRate(1 + eased * (maximum - 1))
      }
      if (progress < 1) frame = requestAnimationFrame(tick)
    }
    const enter = e => {
      if (reduce || e.pointerType === 'touch') return
      reset()
      started = performance.now()
      frame = requestAnimationFrame(tick)
    }
    el.addEventListener('lokistart', enter)
    el.addEventListener('lokistop', reset)
    document.addEventListener('visibilitychange', reset)
    return () => {
      reset()
      el.removeEventListener('lokistart', enter)
      el.removeEventListener('lokistop', reset)
      document.removeEventListener('visibilitychange', reset)
    }
  }, [reduce])
  useEffect(() => {
    const el = ref.current
    let visible = false
    const update = () => { el.dataset.running = String(visible && !document.hidden && !reduce); el.dispatchEvent(new Event(el.dataset.running === 'true' ? 'lokistart' : 'lokistop')) }
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; update() })
    observer.observe(el)
    document.addEventListener('visibilitychange', update)
    return () => { observer.disconnect(); document.removeEventListener('visibilitychange', update) }
  }, [reduce])
  useEffect(() => {
    const el = ref.current
    let frame = 0, hovered = false, until = 0
    const draw = now => {
      if (reduce || document.hidden || el.dataset.running !== 'true') { frame = 0; return }
      // Work entirely in the logo's 300-unit space. Screen CTMs are unreliable
      // across the previous nested CSS perspective layers.
      const figure = el.querySelector('.loki-effort-group')
      const projection = el.querySelector('.loki-projection')
      const effort = new DOMMatrix(getComputedStyle(figure).transform)
      const projected = new DOMMatrix(getComputedStyle(projection).transform)
      const sway = new DOMMatrix(getComputedStyle(el.querySelector('.loki-sway-group')).transform)
      const units = 300 / el.clientWidth
      const hand = side => {
        const local = new DOMPoint((side === 'left' ? 73 : 229) - 150, (side === 'left' ? 143 : 132) - 174).matrixTransform(effort)
        return {
          x: (local.x + sway.e) * projected.a + 150 + projected.e * units,
          y: (local.y + 174 - 150 + sway.f) * projected.d + 150 + projected.f * units,
        }
      }
      const back = el.querySelector('.loki-branches'), front = el.querySelector('.loki-front')
      const l = hand('left'), r = hand('right')
      el.querySelectorAll('[data-strand]').forEach(group => {
        const i = Number(group.dataset.strand), x = -25 + i * 43.75, h = i < 4 ? l : r
        const d = `M${x},${i % 2 ? -62 : -45} C${x},45 ${h.x + (i < 4 ? -11 : 11)},${h.y - 62} ${h.x},${h.y} C${h.x + (i < 4 ? -36 : 36)},${h.y + 34} ${x},245 ${x},350`
        for (const path of group.children) path.setAttribute('d', d)
      })
      back.querySelector('[data-link]').setAttribute('d', `M${l.x} ${l.y} Q24 103 -38 108 M${r.x} ${r.y} Q276 103 338 108 M${l.x} ${l.y} Q12 161 -32 210 M${r.x} ${r.y} Q288 161 332 210`)
      const fl = l, fr = r
      front.querySelector('[data-link="front"]').setAttribute('d', `M${fl.x} ${fl.y} C81 171 30 250 -10 340 M${fr.x} ${fr.y} C219 171 270 250 310 340`)
      front.querySelector('[data-link="short"]').setAttribute('d', `M${fl.x} ${fl.y} Q20 133 -34 163 M${fr.x} ${fr.y} Q280 133 334 163`)
      frame = hovered || now < until ? requestAnimationFrame(draw) : 0
    }
    const start = () => { if (!frame && !reduce) frame = requestAnimationFrame(draw) }
    const enter = e => { if (e.pointerType !== 'touch') { hovered = true; start() } }
    const leave = () => { hovered = false; until = performance.now() + 700; start() }
    el.addEventListener('lokistart', enter)
    el.addEventListener('lokistop', leave)
    return () => { cancelAnimationFrame(frame); el.removeEventListener('lokistart', enter); el.removeEventListener('lokistop', leave) }
  }, [reduce])
  const branches = Array.from({ length: 9 }, (_, i) => {
    const x = -25 + i * 43.75
    return `M${x},${i % 2 ? -62 : -45} C${x},45 ${i < 4 ? 61 : 239},75 ${i < 4 ? 71 : 229},138 C${i < 4 ? 36 : 264},171 ${x},245 ${x},350`
  })
  return (
    <span ref={ref} className="loki-logo" role="img" aria-label="Loki holding branching timelines" data-running="false">
      <span className="loki-sculpture" aria-hidden="true">
        <svg className="loki-branches" viewBox="0 0 300 300">
          <defs>
            <linearGradient id={`${id}-branch-fade`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="white" stopOpacity="0"/>
              <stop offset=".2" stopColor="white" stopOpacity=".7"/>
              <stop offset=".35" stopColor="white"/>
              <stop offset=".7" stopColor="white"/>
              <stop offset=".85" stopColor="white" stopOpacity=".65"/>
              <stop offset="1" stopColor="white" stopOpacity="0"/>
            </linearGradient>
            <radialGradient id={`${id}-edge-fade`}>
              <stop offset=".55" stopColor="white"/>
              <stop offset=".83" stopColor="white" stopOpacity=".6"/>
              <stop offset="1" stopColor="white" stopOpacity="0"/>
            </radialGradient>
            <mask id={`${id}-branch-mask`} maskUnits="userSpaceOnUse" x="-65" y="-65" width="430" height="420">
              <rect x="-65" y="-65" width="430" height="420" fill={`url(#${id}-branch-fade)`}/>
            </mask>
            <mask id={`${id}-edge-mask`} maskUnits="userSpaceOnUse" x="-65" y="-65" width="430" height="420">
              <ellipse cx="150" cy="145" rx="215" ry="210" fill={`url(#${id}-edge-fade)`}/>
            </mask>
          </defs>
          <g mask={`url(#${id}-branch-mask)`}>
          <g fill="none" stroke="#56ef95" strokeLinecap="round" mask={`url(#${id}-edge-mask)`}>
            {branches.map((d, i) => <g key={i} data-strand={i}><path d={d} opacity={.4 + (i % 3) * .15} strokeWidth="1.7" /><path className="loki-energy" d={d} strokeWidth="2.5" style={{ animationDelay: `${i * -.31}s` }} /></g>)}
            <path data-link="side" d="M72 137 Q24 103 -38 108 M228 137 Q276 103 338 108 M72 137 Q12 161 -32 210 M228 137 Q288 161 332 210" opacity=".7" />
          </g>
          </g>
        </svg>
        <span className="loki-projection">
        <svg className="loki-figure" viewBox="0 0 300 300">
          <g className="loki-sway-group"><g className="loki-effort-group">
            <g transform="translate(5 32) scale(.204)">
              <defs><clipPath id={id+'-silhouette'}>
                <path d="M666 92 Q603 150 639 253 L654 291 Q644 324 651 361 Q543 361 515 453 L505 510 Q445 528 363 532 L347 508 323 500 340 529 316 536 295 544 316 548 305 557 330 551 321 566 351 578 Q429 588 496 566 L482 639 503 688 519 751 485 972 469 992 544 995 534 1036 Q551 1063 597 1057 L633 1024 632 985 673 966 780 975 791 1036 Q810 1061 867 1056 L891 1047 874 1007 963 994 946 952 922 821 930 691 953 626 928 567 928 546 Q1012 545 1090 526 L1118 500 1106 494 1122 482 1100 488 1111 460 1100 453 1083 469 1073 491 Q985 504 916 507 Q896 391 777 359 L766 312 767 281 Q826 165 756 93 Q806 171 751 251 Q712 224 674 250 Q636 180 666 92Z"/>
              </clipPath></defs>
              <image href="/strr-loki-throne.jpg" width="1419" height="1109" clipPath={`url(#${id}-silhouette)`}/>
            </g>
          </g></g>
        </svg>
        </span>
        <svg className="loki-front" viewBox="0 0 300 300"><g fill="none" stroke="#8bffc0" strokeWidth="1.5" strokeLinecap="round" mask={`url(#${id}-edge-mask)`}><path data-link="front" className="loki-energy" d="M71 138 C81 171 30 250 -10 340 M229 138 C219 171 270 250 310 340"/><path data-link="short" d="M71 138 Q20 133 -34 163 M229 138 Q280 133 334 163" opacity=".65"/></g></svg>
      </span>
    </span>
  )
}
