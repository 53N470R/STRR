import { createContext, useContext, useEffect, useState } from 'react'
import { validateStatus } from './status.js'

const StatusContext = createContext({ status: 'unknown', checkedAt: null })
export const useProjectStatus = () => useContext(StatusContext)

export function ProjectStatusProvider({ children }) {
  const [value, setValue] = useState({ status: 'unknown', checkedAt: null })
  useEffect(() => {
    let disposed = false, controller, interval, lastRequest = 0
    async function check() {
      if (document.hidden || controller || Date.now() - lastRequest < 15_000) return
      lastRequest = Date.now()
      if (navigator.onLine === false) { setValue({ status: 'unknown', checkedAt: null }); return }
      controller = new AbortController()
      const active = controller
      const timeout = setTimeout(() => active.abort(), 10_000)
      try {
        const response = await fetch('/api/project-status', { signal: active.signal, cache: 'no-store', credentials: 'omit', redirect: 'error' })
        if (!response.ok) throw new Error('Check unavailable')
        const next = validateStatus(await response.json())
        if (!disposed) setValue(next)
      } catch {
        if (!disposed) setValue({ status: 'unknown', checkedAt: null })
      } finally { clearTimeout(timeout); controller = undefined }
    }
    function resume() {
      clearInterval(interval)
      if (document.hidden) return
      setValue(current => current.status === 'checking' ? current : validateStatus(current))
      check()
      interval = setInterval(check, 60_000)
    }
    const offline = () => setValue({ status: 'unknown', checkedAt: null })
    resume()
    document.addEventListener('visibilitychange', resume)
    window.addEventListener('focus', check)
    window.addEventListener('online', resume)
    window.addEventListener('offline', offline)
    return () => {
      disposed = true
      clearInterval(interval)
      controller?.abort()
      document.removeEventListener('visibilitychange', resume)
      window.removeEventListener('focus', check)
      window.removeEventListener('online', resume)
      window.removeEventListener('offline', offline)
    }
  }, [])
  return <StatusContext.Provider value={value}>{children}</StatusContext.Provider>
}

export function statusText(status) {
  return { online: 'Live', offline: 'Unavailable', checking: 'Checking', unknown: 'Status unverified' }[status] || 'Status unverified'
}

export function statusDotStyle(status) {
  return status === 'online' ? undefined : { background: 'var(--muted-soft)' }
}
