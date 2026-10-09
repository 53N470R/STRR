// The exact same scene runs in a worker where available. GPU driver waits cannot
// block text, navigation, React or pointer input on the main thread.
export async function createHeroScene(canvas, { signal, onContextLost } = {}) {
  signal?.throwIfAborted()
  if (!canvas.transferControlToOffscreen || typeof Worker === 'undefined') {
    const { createBuildScene } = await import('./buildScene.js')
    return createBuildScene(canvas, { signal })
  }
  let worker
  try { worker = new Worker(new URL('./heroScene.worker.js', import.meta.url), { type: 'module', name: 'STRR hero' }) }
  catch {
    const { createBuildScene } = await import('./buildScene.js')
    return createBuildScene(canvas, { signal })
  }
  let settled = false, disposed = false, transferred = false, ro, io, timer
  let visible = true
  const send = (type, ...args) => { if (!disposed) worker.postMessage({ type, args }) }
  const viewport = (rect) => ({ width: rect ? Math.round(rect.width) : canvas.clientWidth, height: rect ? Math.round(rect.height) : canvas.clientHeight, pixelRatio: window.devicePixelRatio || 1 })
  const onVisibility = () => send('setVisible', visible && !document.hidden)
  let rejectPending
  const dispose = () => {
    if (disposed) return
    disposed = true
    clearTimeout(timer); ro?.disconnect(); io?.disconnect()
    document.removeEventListener('visibilitychange', onVisibility)
    signal?.removeEventListener('abort', onAbort)
    worker.terminate()
  }
  const onAbort = () => { rejectPending?.(signal.reason); dispose() }
  const result = await new Promise((resolve, reject) => {
    rejectPending = reject
    const fail = () => {
      dispose()
      if (!settled) { settled = true; transferred ? reject(new Error('Hero renderer unavailable')) : resolve(null) }
      else onContextLost?.()
    }
    signal?.addEventListener('abort', onAbort, { once: true })
    timer = setTimeout(fail, 20_000)
    worker.onerror = fail
    worker.onmessage = ({ data }) => {
      if (disposed) return
      if (data.type === 'supported') {
        if (!data.value) { settled = true; dispose(); resolve(null); return }
        try {
          const offscreen = canvas.transferControlToOffscreen()
          transferred = true
          worker.postMessage({ type: 'init', canvas: offscreen, viewport: { ...viewport(), visible: !document.hidden } }, [offscreen])
        } catch { fail() }
      } else if (data.type === 'ready') {
        clearTimeout(timer); settled = true
        ro = new ResizeObserver(([entry]) => send('setViewport', viewport(entry.contentRect)))
        ro.observe(canvas)
        io = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; onVisibility() })
        io.observe(canvas)
        document.addEventListener('visibilitychange', onVisibility)
        resolve({
          setColors: (...args) => send('setColors', ...args),
          setPointer: (...args) => send('setPointer', ...args),
          setFocus: (...args) => send('setFocus', ...args),
          setProgress: (...args) => send('setProgress', ...args),
          setPaused: (...args) => send('setPaused', ...args),
          dispose,
        })
      } else if (data.type === 'failed' || data.type === 'context-lost') fail()
    }
  })
  if (result) return result
  signal?.throwIfAborted()
  const { createBuildScene } = await import('./buildScene.js')
  return createBuildScene(canvas, { signal })
}
