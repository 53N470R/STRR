// Shared by the early HTML bootstrap and the normal availability refresh loop.
// Keep this function self-contained: the build embeds its exact source under a CSP hash.
export function startStatusRequest(fetcher = fetch) {
  const controller = new AbortController()
  const startedAt = Date.now()
  const timer = setTimeout(() => controller.abort(), 10_000)
  const result = (async () => {
    try {
      const response = await fetcher('/api/project-status', {
        signal: controller.signal, cache: 'no-store', credentials: 'omit', redirect: 'error',
      })
      if (!response.ok) return null
      return await response.json()
    } catch { return null }
    finally { clearTimeout(timer) }
  })()
  return { startedAt, result, cancel: () => controller.abort() }
}

export function statusBootstrapSource() {
  return `if (!document.hidden && navigator.onLine !== false) { window.__strrStatusRequest = (${startStatusRequest.toString().replace(/\r\n/g, '\n')})(); }`
}
