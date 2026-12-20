// Cloudflare Workers assets and Pages advanced mode share this entry point.
// Only the status API and canonical HTML pages run before static asset serving.
// The target is fixed: this endpoint cannot proxy user-supplied URLs or cookies.
const TARGET = 'https://letitsync.strr.tech/'
const TTL = 30_000
const STATES = new Set(['online', 'offline', 'unknown'])
const HTML_PATHS = new Set(['/', '/privacy', '/terms'])
const BEACON_SCRIPT = 'https://static.cloudflareinsights.com/beacon.min.js'
const BEACON_REPORT = 'https://cloudflareinsights.com/cdn-cgi/rum'
const EU_COUNTRIES = new Set('AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE'.split(' '))

export function analyticsAllowed(request) {
  // Trust Cloudflare's server-side geography, never client-supplied headers.
  const country = request.cf?.country
  return new URL(request.url).hostname === 'strr.tech'
    && typeof country === 'string' && /^[A-Z]{2}$/.test(country)
    && country !== 'XX' && country !== 'ZZ' && !EU_COUNTRIES.has(country)
    && request.cf?.isEUCountry !== '1' && request.cf?.isEUCountry !== true
}

async function serveHTML(request, assets, version) {
  // A 304 could reuse an earlier response's nonce. Always return fresh HTML headers.
  const requestHeaders = new Headers(request.headers)
  requestHeaders.delete('If-None-Match')
  requestHeaders.delete('If-Modified-Since')
  const response = await assets.fetch(new Request(request, { headers: requestHeaders }))
  const policy = response.headers.get('Content-Security-Policy') || ''
  if (response.status !== 200 || !/text\/html/i.test(response.headers.get('Content-Type') || '') || !/(^|;)\s*script-src\s/.test(policy)) return response

  // Cloudflare copies a response-header nonce onto Bot Fight Mode's injected scripts.
  // Keep the existing hashes and same-origin policy; never enable unsafe-inline.
  const nonce = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16))))
  const headers = new Headers(response.headers)
  const analytics = analyticsAllowed(request) && /(^|;)\s*connect-src\s/.test(policy)
  let csp = policy.replace(/(^|;)(\s*script-src\s+[^;]*)/, `$1$2 'nonce-${nonce}'${analytics ? ` ${BEACON_SCRIPT}` : ''}`)
  if (analytics) csp = csp.replace(/(^|;)(\s*connect-src\s+[^;]*)/, `$1$2 ${BEACON_REPORT}`)
  headers.set('Content-Security-Policy', csp)
  headers.set('Cache-Control', 'private, no-store')
  if (typeof version?.id === 'string' && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(version.id)) headers.set('X-STRR-Worker-Version', version.id)
  headers.delete('ETag')
  headers.delete('Last-Modified')
  if (analytics) headers.delete('Content-Length')
  const result = new Response(response.body, { status: response.status, statusText: response.statusText, headers })
  if (!analytics || request.method === 'HEAD') return result
  return new HTMLRewriter()
    .on('script', { element(element) {
      if (element.hasAttribute('data-cf-beacon') || (element.getAttribute('src') || '').startsWith(BEACON_SCRIPT)) element.remove()
    } })
    .on('body', { element(element) {
      element.append(`<!-- Cloudflare Web Analytics --><script type="module" async fetchpriority="low" nonce="${nonce}" src="${BEACON_SCRIPT}" data-cf-beacon='{"token":"ca88aa28bd38456aa5284264ddfb831b"}'></script><!-- End Cloudflare Web Analytics -->`, { html: true })
    } })
    .transform(result)
}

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
    const url = new URL(request.url)
    const path = url.pathname
    if (url.hostname === 'project.strr.tech' && path === '/' && ['GET', 'HEAD'].includes(request.method)) {
      url.pathname = '/project'
      return serveHTML(new Request(url, request), env.ASSETS, env.CF_VERSION_METADATA)
    }
    if (path === '/api/project-status') return handleStatusRequest(request, service)
    if (HTML_PATHS.has(path) && ['GET', 'HEAD'].includes(request.method)) return serveHTML(request, env.ASSETS, env.CF_VERSION_METADATA)
    return env.ASSETS.fetch(request)
  },
}
