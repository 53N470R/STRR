import { useEffect, useId, useRef } from 'react'
import { useReducedMotion } from '../useReducedMotion.js'
import './lokiLogo.css'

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
    el.addEventListener('pointerenter', enter)
    el.addEventListener('pointerleave', reset)
    document.addEventListener('visibilitychange', reset)
    return () => {
      reset()
      el.removeEventListener('pointerenter', enter)
      el.removeEventListener('pointerleave', reset)
      document.removeEventListener('visibilitychange', reset)
    }
  }, [reduce])
  useEffect(() => {
    const el = ref.current
    let visible = false
    const update = () => { el.dataset.running = String(visible && !document.hidden && !reduce) }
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
        const local = new DOMPoint((side === 'left' ? 71 : 229) - 150, 138 - 174).matrixTransform(effort)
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
    el.addEventListener('pointerenter', enter)
    el.addEventListener('pointerleave', leave)
    return () => { cancelAnimationFrame(frame); el.removeEventListener('pointerenter', enter); el.removeEventListener('pointerleave', leave) }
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
          <defs>
            <linearGradient id={`${id}-white`} x1="0" x2="1"><stop stopColor="#a7a5a2"/><stop offset=".4" stopColor="#fffaf1"/><stop offset=".65" stopColor="#e9e6df"/><stop offset="1" stopColor="#92908d"/></linearGradient>
            <linearGradient id={`${id}-robe`} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#fffaf1"/><stop offset=".45" stopColor="#d1cec7"/><stop offset="1" stopColor="#55504d"/></linearGradient>
            <linearGradient id={`${id}-orange`}><stop stopColor="#a82f15"/><stop offset=".5" stopColor="#ff956d"/><stop offset="1" stopColor="#ff6a3d"/></linearGradient>
          </defs>
          {/* The seated figure and throne share one effort transform. */}
          <g className="loki-sway-group">
          <g className="loki-effort-group">
          <g className="loki-throne">
            <path d="M108 169 L108 73 121 61 132 77 150 51 168 77 179 61 192 73 192 169Z" fill="#44433f" stroke="#ff996f" strokeWidth="2"/>
            <path d="M117 163 L117 83 129 89 150 65 171 89 183 83 183 163Z" fill="#252b28" stroke="#87877b" strokeWidth="1.5"/>
            <path d="M105 162 L195 162 202 204 98 204Z" fill={`url(#${id}-robe)`} stroke="#b7b4aa" strokeWidth="1.5"/>
            <path d="M96 151 L108 151 115 209 103 245 93 245 100 204Z M192 151 L204 151 200 204 207 245 197 245 185 209Z" fill={`url(#${id}-white)`} stroke="#88877e" strokeWidth="1"/>
            <path d="M88 148 L115 148 118 158 86 158Z M185 148 L212 148 214 158 182 158Z" fill={`url(#${id}-orange)`}/>
            <path d="M95 202 L205 202 201 214 99 214Z" fill="#ff895d"/>
            <path d="M85 260 L215 260 225 274 75 274Z" fill={`url(#${id}-robe)`} stroke="#aaa69c" strokeWidth="1.5"/>
            <path d="M75 274 L225 274 225 280 75 280Z" fill="#ff6a3d"/>
          </g>
          <g className="loki-person">
          <path d="M122 122 L116 192 109 249 126 254 143 208 157 208 174 254 191 249 184 192 178 122Z" fill="#ff6a3d" opacity=".3"/>
          <path d="M122 131 L117 176 Q117 191 133 198 L166 198 Q183 191 183 176 L178 131Z" fill={`url(#${id}-robe)`}/>
          <path d="M128 178 Q116 180 116 193 Q116 203 126 205 L127 251 142 251 143 202 140 190 148 185Z M172 178 Q184 180 184 193 Q184 203 174 205 L173 251 158 251 157 202 160 190 152 185Z" fill="#fffaf1"/>
          <path d="M150 124 L138 183 150 201 163 183Z" fill={`url(#${id}-orange)`}/>
          <path d="M125 119 Q108 118 99 130 L79 141 68 134 62 140 78 151 Q105 146 126 137 M175 119 Q192 118 201 130 L221 141 232 134 238 140 222 151 Q195 146 174 137" fill={`url(#${id}-white)`} stroke="#fff5e7" strokeWidth="1.5"/>
          <path d="M126 116 L139 124 150 151 162 124 175 116 169 145 150 165 131 145Z" fill="#eee9df"/>
          <path d="M129 88 Q119 58 148 60 Q180 56 173 91 L182 124 167 116 163 95 138 95 133 117 118 123Z" fill="#242524"/>
          <path d="M136 81 Q149 73 164 81 L166 96 160 108 153 116 146 115 138 107 133 94Z" fill={`url(#${id}-white)`}/>
          <path d="M137 89 L145 91 M155 91 L163 88 M139 95 L145 95 M155 95 L161 94 M150 94 L148 102 152 103 M146 108 Q151 106 156 107" fill="none" stroke="#62564c" strokeWidth="1.8"/>
          {/* Tall swept horns make the silhouette recognizable even at icon size. */}
          <path d="M134 85 Q109 61 119 18 Q115 47 137 63 L142 72 150 67 158 72 163 63 Q185 47 181 18 Q191 61 166 85 L157 79 150 89 143 79Z" fill={`url(#${id}-orange)`} stroke="#ffc1a0" strokeWidth="1"/>
          <path d="M127 249 L142 249 142 267 122 267 121 262 127 259Z M158 249 L173 249 173 259 179 262 178 267 158 267Z" fill={`url(#${id}-white)`}/>
          <g fill="#fff8ed" stroke="#ff6a3d" strokeWidth="1.5"><ellipse data-hand="left" cx="71" cy="138" rx="8" ry="4"/><ellipse data-hand="right" cx="229" cy="138" rx="8" ry="4"/></g>
          </g>
          </g>
          </g>
        </svg>
        </span>
        <svg className="loki-front" viewBox="0 0 300 300"><g fill="none" stroke="#8bffc0" strokeWidth="1.5" strokeLinecap="round" mask={`url(#${id}-edge-mask)`}><path data-link="front" className="loki-energy" d="M71 138 C81 171 30 250 -10 340 M229 138 C219 171 270 250 310 340"/><path data-link="short" d="M71 138 Q20 133 -34 163 M229 138 Q280 133 334 163" opacity=".65"/></g></svg>
      </span>
    </span>
  )
}
