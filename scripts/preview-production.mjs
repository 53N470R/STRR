// Serve the built files with the same headers as Cloudflare Pages.
// --fail-scene exercises the optional animation's load-failure path.
import http from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import { resolve, extname, sep } from 'node:path'
import { gzip } from 'node:zlib'
import { promisify } from 'node:util'
import { handleStatusRequest, createStatusService } from '../public/_worker.js'

const root = resolve(process.argv.find(arg => arg.startsWith('--root='))?.slice(7) || 'dist')
const compressed = process.argv.includes('--compress')
const compress = promisify(gzip)
const port = Number(process.env.PORT || 4173)
const failScene = process.argv.includes('--fail-scene')
const audit = process.argv.includes('--audit')
const reduced = process.argv.includes('--reduced-motion')
const fixture = process.argv.find(arg => arg.startsWith('--status='))?.slice('--status='.length)
const noJS = process.argv.includes('--no-js')
const loseContext = process.argv.includes('--lose-context')
const mainThreadScene = process.argv.includes('--main-thread-scene')
if (fixture && !['online', 'offline', 'unknown'].includes(fixture)) throw new Error('Invalid local status fixture')
const statusService = fixture
  ? async () => ({ status: fixture, checkedAt: new Date().toISOString() })
  : createStatusService()
const redirects = (await readFile(resolve(root, '_redirects'), 'utf8')).split(/\r?\n/).filter(line => line.trim() && !line.trimStart().startsWith('#')).map(line => line.trim().split(/\s+/))
const rules = []
for (const line of (await readFile(resolve(root, '_headers'), 'utf8')).split(/\r?\n/)) {
  if (!line.trim() || line.trimStart().startsWith('#')) continue
  if (!/^\s/.test(line)) rules.push({ path: line.trim(), headers: {} })
  else {
    const colon = line.indexOf(':')
    rules.at(-1).headers[line.slice(0, colon).trim()] = line.slice(colon + 1).trim()
  }
}
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2', '.xml': 'application/xml', '.txt': 'text/plain', '.json': 'application/json; charset=utf-8' }
http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://127.0.0.1')
    const path = decodeURIComponent(url.pathname)
    if (path === '/api/project-status') {
      const result = await handleStatusRequest(new Request(url, { method: req.method }), statusService)
      res.writeHead(result.status, Object.fromEntries(result.headers))
      return res.end(req.method === 'HEAD' ? undefined : await result.text())
    }
    if (!['GET', 'HEAD'].includes(req.method)) { res.writeHead(405, { Allow: 'GET, HEAD' }); return res.end() }
    if (/^\/(?:_worker\.js|_headers|_redirects|_routes\.json)(?:\/|$)/i.test(path)) { res.writeHead(404); return res.end('Not found') }
    const redirect = redirects.find(([source]) => source === path)
    if (redirect) { res.writeHead(Number(redirect[2] || 302), { Location: redirect[1] + url.search }); return res.end() }
    if (audit && path === '/__audit/axe.js') {
      res.writeHead(200, { 'Content-Type': 'text/javascript' })
      return res.end(await readFile('audit/tools/node_modules/axe-core/axe.min.js'))
    }
    if (audit && path === '/__audit/check.js') {
      res.writeHead(200, { 'Content-Type': 'text/javascript' })
      return res.end(await readFile('scripts/browser-audit.js'))
    }
    if (reduced && path === '/__audit/reduced.js') {
      res.writeHead(200, { 'Content-Type': 'text/javascript' })
      return res.end(`const original = window.matchMedia.bind(window); window.matchMedia = (query) => { const result = original(query); if (query === '(prefers-reduced-motion: reduce)' || query === '(prefers-reduced-motion)') Object.defineProperty(result, 'matches', { value: true }); return result; };`)
    }
    if (loseContext && path === '/__audit/context-loss.js') {
      res.writeHead(200, { 'Content-Type': 'text/javascript' })
      return res.end(`let attempts = 0; const timer = setInterval(() => { const canvas = document.querySelector('.hero-stage canvas'); const ready = document.querySelector('.hero-slot button'); if (canvas && ready) { clearInterval(timer); try { canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext(); } catch {} } else if (++attempts > 40) clearInterval(timer); }, 200);`)
    }
    if (mainThreadScene && path === '/__audit/main-thread-scene.js') {
      res.writeHead(200, { 'Content-Type': 'text/javascript' })
      return res.end(`Object.defineProperty(HTMLCanvasElement.prototype, 'transferControlToOffscreen', { value: undefined });`)
    }
    if (path.includes('\\') || path.includes('\0')) { res.writeHead(400); return res.end() }
    for (const rule of rules) {
      if (rule.path.endsWith('*') ? path.startsWith(rule.path.slice(0, -1)) : path === rule.path) {
        for (const [name, value] of Object.entries(rule.headers)) res.setHeader(name, value)
      }
    }
    let file = resolve(root, '.' + (path === '/' ? '/index.html' : path))
    if (!file.startsWith(root + sep)) { res.writeHead(404); return res.end() }
    if (failScene && /(?:buildScene|heroScene)-[^/]+\.js$/.test(path)) { res.setHeader('Cache-Control', 'no-store'); res.writeHead(503); return res.end('Scene unavailable for regression check') }
    let status = 200
    try { await stat(file) } catch {
      if (!extname(file)) file += '.html'
      try { await stat(file) } catch { status = 404; file = resolve(root, '404.html') }
    }
    let bytes
    try { bytes = await readFile(file) } catch { res.writeHead(404); return res.end('Not found') }
    if (loseContext && /heroScene\.worker-[^/]+\.js$/.test(path)) {
      bytes = Buffer.from(`self.addEventListener('message', ({data}) => { if (data.type === 'init') setTimeout(() => data.canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext(), 2200); });\n` + bytes.toString())
    }
    if (extname(file) === '.html') {
      let html = bytes.toString()
      if (reduced) html = html.replace('<head>', '<head><script src="/__audit/reduced.js"></script>')
      if (mainThreadScene) html = html.replace('<head>', '<head><script src="/__audit/main-thread-scene.js"></script>')
      if (audit) html = html.replace('</body>', '<script src="/__audit/axe.js"></script><script src="/__audit/check.js"></script></body>')
      if (loseContext) html = html.replace('</body>', '<script src="/__audit/context-loss.js"></script></body>')
      if (noJS) html = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '').replace('<noscript>', '').replace('</noscript>', '')
      bytes = html
    }
    if (compressed && /\.(?:html|js|css|svg|xml|txt)$/.test(file)) {
      res.setHeader('Vary', 'Accept-Encoding')
      const acceptsGzip = (req.headers['accept-encoding'] || '').split(',').some(value => /^\s*gzip\s*(?:;\s*q=(?!0(?:\.0*)?\s*$)[\d.]+)?\s*$/i.test(value))
      if (acceptsGzip) { bytes = await compress(bytes); res.setHeader('Content-Encoding', 'gzip') }
    }
    res.writeHead(status, { 'Content-Type': types[extname(file)] || 'application/octet-stream' })
    res.end(req.method === 'HEAD' ? undefined : bytes)
  } catch { res.writeHead(400); res.end('Bad request') }
}).listen(port, '127.0.0.1', () => console.log(`Production preview: http://127.0.0.1:${port}${failScene ? ' (scene unavailable)' : ''}`))
