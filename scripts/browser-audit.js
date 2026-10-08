// Local preview fixture only. This file is never included in dist.
(() => {
  const metrics = { lcpMs: null, cls: 0, longTasks: 0 }
  try {
    new PerformanceObserver(list => { for (const item of list.getEntries()) metrics.lcpMs = item.startTime }).observe({ type: 'largest-contentful-paint', buffered: true })
    new PerformanceObserver(list => { for (const item of list.getEntries()) if (!item.hadRecentInput) metrics.cls += item.value }).observe({ type: 'layout-shift', buffered: true })
    new PerformanceObserver(list => { metrics.longTasks += list.getEntries().length }).observe({ type: 'longtask', buffered: true })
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
})()
