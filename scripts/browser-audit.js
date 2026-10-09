// Local preview fixture only. This file is never included in dist.
(() => {
  const prerenderedMain = document.querySelector('#main')
  const metrics = { lcpMs: null, cls: 0, longTasks: 0, maxInteractionMs: null, shifts: [] }
  try {
    new PerformanceObserver(list => { for (const item of list.getEntries()) metrics.lcpMs = item.startTime }).observe({ type: 'largest-contentful-paint', buffered: true })
    new PerformanceObserver(list => { for (const item of list.getEntries()) if (!item.hadRecentInput) { metrics.cls += item.value; if (metrics.shifts.length < 8) metrics.shifts.push({ value: item.value, sources: item.sources.map(source => ({ element: source.node?.id || source.node?.className, before: source.previousRect.toJSON(), after: source.currentRect.toJSON() })) }) } }).observe({ type: 'layout-shift', buffered: true })
    new PerformanceObserver(list => { metrics.longTasks += list.getEntries().length }).observe({ type: 'longtask', buffered: true })
    new PerformanceObserver(list => { for (const item of list.getEntries()) if (item.interactionId) metrics.maxInteractionMs = Math.max(metrics.maxInteractionMs || 0, item.duration) }).observe({ type: 'event', buffered: true, durationThreshold: 16 })
  } catch {}
  const result = document.createElement('pre')
  result.id = 'production-audit-results'
  result.hidden = true
  document.body.append(result)
  let timer, busy = false
  const run = async () => {
    if (busy) return
    busy = true
    try {
      metrics.prerenderedDOMReused = !!prerenderedMain && prerenderedMain === document.querySelector('#main')
      metrics.heroStatic = document.querySelector('.hero-pin')?.classList.contains('is-static')
      metrics.sceneResources = performance.getEntriesByType('resource').filter(entry => /(?:heroScene|buildScene|sceneScheduling)/.test(entry.name)).map(entry => entry.name.split('/').at(-1))
      const report = await axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] } })
      result.textContent = JSON.stringify({ timestamp: Date.now(), violations: report.violations.map(v => ({ id: v.id, impact: v.impact, description: v.description, nodes: v.nodes.map(n => ({ target: n.target, summary: n.failureSummary })) })), incomplete: report.incomplete.map(v => ({ id: v.id, nodes: v.nodes.map(n => n.target) })), passes: report.passes.length, metrics })
    } catch (error) { result.textContent = JSON.stringify({ error: String(error) }) }
    finally { busy = false }
  }
  const schedule = () => { clearTimeout(timer); timer = setTimeout(run, 2200) }
  window.addEventListener('load', schedule)
  document.addEventListener('click', schedule)
  document.addEventListener('keyup', schedule)
  window.addEventListener('scroll', schedule, { passive: true })
  const hero = document.querySelector('.hero-pin')
  if (hero) new MutationObserver(schedule).observe(hero, { attributes: true, attributeFilter: ['class'] })
})()
