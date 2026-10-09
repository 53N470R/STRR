import { createBuildScene } from './buildScene.js'
import monoFont from '../fonts/jetbrains-mono-latin-400-500.woff2?url'

let api
const controller = new AbortController()
// Probe before transferring the real canvas, so unsupported browsers can fall back.
let supported = false
try {
  if (typeof requestAnimationFrame === 'function') {
    const probe = new OffscreenCanvas(1, 1).getContext('webgl2')
    supported = !!probe
    probe?.getExtension('WEBGL_lose_context')?.loseContext()
  }
} catch {}
self.postMessage({ type: 'supported', value: supported })

self.onmessage = async ({ data }) => {
  if (data.type === 'init') {
    try {
      const font = new FontFace('JetBrains Mono Variable', `url("${monoFont}")`, { weight: '400 500', display: 'swap' })
      try { self.fonts.add(await font.load()) } catch { /* Match the existing system-font fallback. */ }
      data.canvas.addEventListener('webglcontextlost', () => {
        controller.abort(); api?.dispose()
        self.postMessage({ type: 'context-lost' })
      })
      api = await createBuildScene(data.canvas, { viewport: data.viewport, signal: controller.signal })
      self.postMessage({ type: 'ready' })
    } catch { self.postMessage({ type: 'failed' }) }
  } else if (data.type === 'dispose') {
    controller.abort(); api?.dispose(); self.close()
  } else if (api && ['setViewport', 'setVisible', 'setColors', 'setPointer', 'setFocus', 'setProgress', 'setPaused'].includes(data.type)) {
    api[data.type](...data.args)
  }
}
