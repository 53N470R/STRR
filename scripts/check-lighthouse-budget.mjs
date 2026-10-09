// Check saved Lighthouse reports without depending on version-specific CLI flags.
import { readFile } from 'node:fs/promises'

const files = process.argv.slice(2)
if (!files.length) throw new Error('Usage: node scripts/check-lighthouse-budget.mjs <report.json> [...]')
const budgets = JSON.parse(await readFile('test/lighthouse-budgets.json', 'utf8'))
let failed = false
for (const file of files) {
  const report = JSON.parse(await readFile(file, 'utf8'))
  const budget = budgets.find(item => item.path === new URL(report.finalDisplayedUrl || report.finalUrl).pathname)
  if (!budget || report.runtimeError) throw new Error(`Invalid or unsupported report: ${file}`)
  for (const { metric, budget: limit } of budget.timings) {
    const value = report.audits[metric]?.numericValue
    const pass = Number.isFinite(value) && value <= limit
    failed ||= !pass
    console.log(`${pass ? 'PASS' : 'FAIL'} ${file}: ${metric} ${value?.toFixed(1)} ms <= ${limit} ms`)
  }
  for (const { resourceType, budget: limit } of budget.resourceSizes) {
    const bytes = report.audits['resource-summary']?.details?.items?.find(item => item.resourceType === resourceType)?.transferSize
    const pass = Number.isFinite(bytes) && bytes <= limit * 1024
    failed ||= !pass
    console.log(`${pass ? 'PASS' : 'FAIL'} ${file}: ${resourceType} ${(bytes / 1024).toFixed(1)} KiB <= ${limit} KiB`)
  }
}
if (failed) process.exitCode = 1
