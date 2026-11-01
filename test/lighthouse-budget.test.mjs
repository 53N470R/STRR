import test from 'node:test'
import assert from 'node:assert/strict'
import { evaluateReports } from '../scripts/check-lighthouse-budget.mjs'

const budgets = [{ path: '/', timings: [{ metric: 'largest-contentful-paint', budget: 2500 }, { metric: 'total-blocking-time', budget: 100 }, { metric: 'cumulative-layout-shift', budget: 0.1 }], resourceSizes: [{ resourceType: 'script', budget: 300 }] }]
const report = (lcp = 2400) => ({ finalDisplayedUrl: 'http://localhost:4173/', configSettings: { formFactor: 'mobile', throttlingMethod: 'simulate' }, audits: {
  'largest-contentful-paint': { numericValue: lcp }, 'total-blocking-time': { numericValue: 50 }, 'cumulative-layout-shift': { numericValue: 0 },
  'resource-summary': { details: { items: [{ resourceType: 'script', transferSize: 250 * 1024 }] } },
} })

test('three-run mobile medians reject slow loading even with a passing score', () => {
  assert.ok(evaluateReports([report(2300), report(2400), report(2700)], budgets).every(check => check.pass))
  const checks = evaluateReports([report(2490), report(2553), report(2600)], budgets)
  assert.equal(checks.find(check => check.metric === 'largest-contentful-paint').pass, false)
  assert.equal(checks.find(check => check.metric === 'largest-contentful-paint').value, 2553)
})

test('missing metrics, errors, mixed profiles and insufficient samples cannot pass', () => {
  assert.throws(() => evaluateReports([report()], budgets), /three/)
  assert.throws(() => evaluateReports([report(), report(), { ...report(), runtimeError: { code: 'FAILED_DOCUMENT_REQUEST' } }], budgets), /Invalid/)
  assert.throws(() => evaluateReports([report(), report(), { ...report(), configSettings: { formFactor: 'desktop' } }], budgets), /matching mobile/)
  const missing = report(); delete missing.audits['largest-contentful-paint']
  assert.equal(evaluateReports([missing, report(), report()], budgets).find(check => check.metric === 'largest-contentful-paint').pass, false)
  const heavy = report(); heavy.audits['resource-summary'].details.items[0].transferSize = 301 * 1024
  assert.equal(evaluateReports([heavy, report(), report()], budgets).find(check => check.metric === 'script').pass, false)
  const invalid = report(-1)
  assert.equal(evaluateReports([invalid, report(), report()], budgets).find(check => check.metric === 'largest-contentful-paint').pass, false)
})
