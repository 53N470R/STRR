// Cloudflare Workers assets and Pages advanced mode share this entry point.
// Only /api/project-status invokes this worker before static asset serving.
// The target is fixed: this endpoint cannot proxy user-supplied URLs or cookies.
const TARGET = 'https://letitsync.strr.tech/'
const TTL = 30_000
const STATES = new Set(['online', 'offline', 'unknown'])

async function readHead(response) {
  const reader = response.body?.getReader()
  if (!reader) return ''
  const decoder = new TextDecoder()
  let text = '', bytes = 0
  try {
    while (bytes < 32_768) {
      const { done, value } = await reader.read()
      if (done) break
      const chunk = value.subarray(0, 32_768 - bytes)
      bytes += chunk.length
      text += decoder.decode(chunk, { stream: true })
    }
    return text + decoder.decode()
  } finally { await reader.cancel().catch(() => {}) }
}

export async function probeLetItSync(fetcher = fetch, now = Date.now) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 8_000)
  let status = 'unknown'
  try {
    let url = TARGET
    for (let redirects = 0; redirects <= 3; redirects++) {
      const response = await fetcher(url, {
        method: 'GET', redirect: 'manual', signal: controller.signal,
        headers: { Accept: 'text/html', 'Cache-Control': 'no-cache' },
        cf: { cacheTtl: 0 },
      })
      if ([301, 302, 303, 307, 308].includes(response.status)) {
        await response.body?.cancel()
        const location = response.headers.get('Location')
        if (!location || redirects === 3) break
        const next = new URL(location, url)
        if (next.origin !== new URL(TARGET).origin || next.username || next.password) break
        url = next.href
        continue
      }
      if (response.status === 404 || response.status === 410 || response.status >= 500) status = 'offline'
      if (response.ok && /text\/html/i.test(response.headers.get('Content-Type') || '')) {
        const html = await readHead(response)
        // Avoid marking a generic hosting page or a challenge as the live app.
        if (/<title\b[^>]*>[^<]*LetItSync\b[^<]*<\/title>/i.test(html)) status = 'online'
      } else await response.body?.cancel()
      break
    }
  } catch { /* A timeout, challenge or network failure is inconclusive. */ }
  finally { clearTimeout(timer) }
  return { status, checkedAt: new Date(now()).toISOString() }
}

export function createStatusService({ fetcher = fetch, now = Date.now, cache } = {}) {
  let recent, pending
  const fresh = value => value && STATES.has(value.status) && Number.isFinite(Date.parse(value.checkedAt)) && now() - Date.parse(value.checkedAt) >= 0 && now() - Date.parse(value.checkedAt) < TTL
  const key = new Request('https://strr.tech/api/project-status')
  return async () => {
    if (fresh(recent)) return recent
    if (pending) return pending
    pending = (async () => {
      try {
        const cached = await cache?.match(key)
        if (cached) {
          const value = await cached.json()
          if (fresh(value)) return (recent = value)
        }
      } catch { /* Cache failure must not disable the check. */ }
      recent = await probeLetItSync(fetcher, now)
      try {
        await cache?.put(key, new Response(JSON.stringify(recent), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=30' } }))
      } catch { /* The in-isolate cache still deduplicates requests. */ }
      return recent
    })()
    try { return await pending } finally { pending = undefined }
  }
}

export async function handleStatusRequest(request, service) {
  const headers = {
    'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff', 'X-Robots-Tag': 'noindex',
    'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
    'X-Frame-Options': 'DENY', 'Referrer-Policy': 'no-referrer',
    'Strict-Transport-Security': 'max-age=31536000',
  }
  if (!['GET', 'HEAD'].includes(request.method)) return new Response(JSON.stringify({ error: 'Method not allowed' }), { status: 405, headers: { ...headers, Allow: 'GET, HEAD' } })
  const result = await service()
  return new Response(request.method === 'HEAD' ? null : JSON.stringify(result), { headers })
}

const service = createStatusService({ cache: typeof caches === 'undefined' ? undefined : caches.default })
export default {
  async fetch(request, env) {
    if (new URL(request.url).pathname === '/api/project-status') return handleStatusRequest(request, service)
    return env.ASSETS.fetch(request)
  },
}
