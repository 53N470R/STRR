// Check saved Lighthouse reports without depending on version-specific CLI flags.
import { readFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'

export function evaluateReports(reports, budgets) {
  if (reports.length !== 3) throw new Error('Supply exactly three mobile reports from the same build and URL')
  const url = reports[0].finalDisplayedUrl || reports[0].finalUrl
  const profile = JSON.stringify(reports[0].configSettings)
  const budget = budgets.find(item => item.path === new URL(url).pathname)
  if (!budget || reports.some(report => report.runtimeError || !report.audits)) throw new Error('Invalid or unsupported report')
  if (reports.some(report => report.configSettings?.formFactor !== 'mobile' || JSON.stringify(report.configSettings) !== profile || (report.finalDisplayedUrl || report.finalUrl) !== url)) throw new Error('Reports must use matching mobile profiles and URLs')
  const checks = []
  for (const { metric, budget: limit } of budget.timings) {
    const values = reports.map(report => report.audits[metric]?.numericValue)
    const value = values.every(value => Number.isFinite(value) && value >= 0) ? [...values].sort((a, b) => a - b)[1] : NaN
    checks.push({ metric, value, limit, values, pass: Number.isFinite(value) && value <= limit })
  }
  for (const { resourceType, budget: limit } of budget.resourceSizes) {
    const values = reports.map(report => report.audits['resource-summary']?.details?.items?.find(item => item.resourceType === resourceType)?.transferSize / 1024)
    const value = values.every(value => Number.isFinite(value) && value >= 0) ? Math.max(...values) : NaN
    checks.push({ metric: resourceType, value, limit, values, pass: Number.isFinite(value) && value <= limit })
  }
  return checks
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const reports = await Promise.all(process.argv.slice(2).map(async file => JSON.parse(await readFile(file, 'utf8'))))
  const checks = evaluateReports(reports, JSON.parse(await readFile('test/lighthouse-budgets.json', 'utf8')))
  for (const check of checks) console.log(`${check.pass ? 'PASS' : 'FAIL'} ${check.metric}: ${check.value.toFixed(3)} <= ${check.limit}; samples ${check.values.join(', ')}`)
  if (checks.some(check => !check.pass)) process.exitCode = 1
}
