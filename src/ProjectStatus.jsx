import { createContext, useContext, useEffect, useState } from 'react'
import { validateStatus } from './status.js'
import { startStatusRequest } from './statusRequest.js'

const StatusContext = createContext({ status: 'unknown', checkedAt: null })
export const useProjectStatus = () => useContext(StatusContext)

export function ProjectStatusProvider({ children }) {
  const [value, setValue] = useState({ status: 'unknown', checkedAt: null })
  useEffect(() => {
    let disposed = false, request, interval, lastRequest = 0
    let initial = window.__strrStatusRequest
    delete window.__strrStatusRequest
    async function check() {
      if (document.hidden || request || Date.now() - lastRequest < 15_000) return
      lastRequest = Date.now()
      if (navigator.onLine === false) { setValue({ status: 'unknown', checkedAt: null }); return }
      const fresh = initial && Date.now() - initial.startedAt >= 0 && Date.now() - initial.startedAt < 15_000
      if (initial && !fresh) initial.cancel()
      const active = request = fresh ? initial : startStatusRequest()
      initial = undefined
      try {
        const next = validateStatus(await active.result)
        if (!disposed) setValue(next)
      } catch {
        if (!disposed) setValue({ status: 'unknown', checkedAt: null })
      } finally { request = undefined }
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
      request?.cancel()
      initial?.cancel()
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
