// Serve the built files with the same headers as Cloudflare Pages.
// --fail-scene exercises the optional animation's load-failure path.
import http from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import { resolve, extname, sep } from 'node:path'

const root = resolve('dist')
const port = Number(process.env.PORT || 4173)
const failScene = process.argv.includes('--fail-scene')
const audit = process.argv.includes('--audit')
const reduced = process.argv.includes('--reduced-motion')
const rules = []
for (const line of (await readFile(resolve(root, '_headers'), 'utf8')).split(/\r?\n/)) {
  if (!line.trim() || line.trimStart().startsWith('#')) continue
  if (!/^\s/.test(line)) rules.push({ path: line.trim(), headers: {} })
  else {
    const colon = line.indexOf(':')
    rules.at(-1).headers[line.slice(0, colon).trim()] = line.slice(colon + 1).trim()
  }
}
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2', '.xml': 'application/xml', '.txt': 'text/plain' }
http.createServer(async (req, res) => {
  try {
    const path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname)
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
    if (path.includes('\\') || path.includes('\0')) { res.writeHead(400); return res.end() }
    for (const rule of rules) {
      if (rule.path.endsWith('*') ? path.startsWith(rule.path.slice(0, -1)) : path === rule.path) {
        for (const [name, value] of Object.entries(rule.headers)) res.setHeader(name, value)
      }
    }
    let file = resolve(root, '.' + (path === '/' ? '/index.html' : path))
    if (!file.startsWith(root + sep)) { res.writeHead(404); return res.end() }
    if (failScene && /buildScene-[^/]+\.js$/.test(path)) { res.writeHead(503); return res.end('Scene unavailable for regression check') }
    let status = 200
    try { await stat(file) } catch {
      if (!extname(file)) file += '.html'
      try { await stat(file) } catch { status = 404; file = resolve(root, '404.html') }
    }
    let bytes
    try { bytes = await readFile(file) } catch { res.writeHead(404); return res.end('Not found') }
    if (extname(file) === '.html') {
      let html = bytes.toString()
      if (reduced) html = html.replace('<head>', '<head><script src="/__audit/reduced.js"></script>')
      if (audit) html = html.replace('</body>', '<script src="/__audit/axe.js"></script><script src="/__audit/check.js"></script></body>')
      bytes = html
    }
    res.writeHead(status, { 'Content-Type': types[extname(file)] || 'application/octet-stream' })
    res.end(req.method === 'HEAD' ? undefined : bytes)
  } catch { res.writeHead(400); res.end('Bad request') }
}).listen(port, '127.0.0.1', () => console.log(`Production preview: http://127.0.0.1:${port}${failScene ? ' (scene unavailable)' : ''}`))
