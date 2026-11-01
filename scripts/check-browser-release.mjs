// CI/local release checks against a compressed build, with deterministic status.
// This fixture does not verify Cloudflare geography, account settings or field CWV.
import puppeteer from '../audit/perf-tools/node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js'
import lighthouse from '../audit/perf-tools/node_modules/lighthouse/core/index.js'
import { spawn, execFileSync } from 'node:child_process'
import { mkdir, writeFile, readFile } from 'node:fs/promises'
import { evaluateReports } from './check-lighthouse-budget.mjs'

const port = process.env.STRR_AUDIT_PORT || '4317'
const url = `http://127.0.0.1:${port}/`
const output = process.env.STRR_AUDIT_OUTPUT || 'audit/ci'
const executablePath = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe'
await mkdir(output, { recursive: true })
const server = spawn(process.execPath, ['scripts/preview-production.mjs', '--compress', '--status=online'], {
  env: { ...process.env, PORT: port }, stdio: ['ignore', 'pipe', 'pipe'],
})
let serverLog = '', serverExited = false
server.stdout.on('data', data => { serverLog += data })
server.stderr.on('data', data => { serverLog += data })
server.on('exit', () => { serverExited = true })
server.on('error', error => { serverLog += String(error); serverExited = true })
try {
  let ready = false
  for (let n = 0; n < 50 && !serverExited; n++) {
    if (serverLog.includes(`Production preview: ${url.slice(0, -1)}`)) {
      try { ready = (await fetch(url, { signal: AbortSignal.timeout(1000) })).ok } catch {}
    }
    if (ready) break
    await new Promise(resolve => setTimeout(resolve, 100))
  }
  if (!ready || serverExited) throw new Error(`Production preview failed to start: ${serverLog}`)
  execFileSync(process.execPath, ['test/browser-regressions.mjs'], { stdio: 'inherit', env: { ...process.env, STRR_TEST_URL: url, CHROME_PATH: executablePath } })
  const reports = []
  for (let run = 1; run <= 3; run++) {
    const browser = await puppeteer.launch({ executablePath, headless: true,
      args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--disable-dev-shm-usage'] })
    try {
      const { lhr } = await lighthouse(url, { port: Number(new URL(browser.wsEndpoint()).port), output: 'json', onlyCategories: ['performance'], logLevel: 'error' })
      await writeFile(`${output}/mobile-${run}.json`, JSON.stringify(lhr))
      if (lhr.runtimeError) throw new Error(JSON.stringify(lhr.runtimeError))
      reports.push(lhr)
      console.log(`Mobile ${run}: score ${lhr.categories.performance.score * 100}, LCP ${lhr.audits['largest-contentful-paint'].numericValue.toFixed(1)} ms`)
    } finally { await browser.close() }
  }
  const checks = evaluateReports(reports, JSON.parse(await readFile('test/lighthouse-budgets.json', 'utf8')))
  await writeFile(`${output}/summary.json`, JSON.stringify({ sourceCommit: process.env.GITHUB_SHA || null, settings: reports[0].configSettings, userAgent: reports[0].userAgent, checks }, null, 2))
  for (const check of checks) console.log(`${check.pass ? 'PASS' : 'FAIL'} ${check.metric}: ${check.value.toFixed(3)} <= ${check.limit}`)
  if (checks.some(check => !check.pass)) process.exitCode = 1
} finally {
  server.kill()
  await writeFile(`${output}/preview.log`, serverLog)
}
