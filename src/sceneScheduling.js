// ResizeObserver delivers an initial notification even after the initial resize.
// Reassigning an unchanged canvas size still clears/reallocates its GPU buffer.
export function createSceneResize(renderer) {
  let width = 0, height = 0, ratio = 0
  return (w, h, pixelRatio) => {
    if (!w || !h || (w === width && h === height && pixelRatio === ratio)) return false
    renderer.setDrawingBufferSize(w, h, pixelRatio)
    width = w; height = h; ratio = pixelRatio
    return true
  }
}

// Yield real initialization work so input and text painting stay responsive.
export async function yieldForScene(signal) {
  signal?.throwIfAborted()
  if (globalThis.scheduler?.yield) await globalThis.scheduler.yield()
  else await new Promise(resolve => setTimeout(resolve, 0))
  signal?.throwIfAborted()
}

export function disposeScene(renderer, scene) {
  const geometries = new Set(), materials = new Set(), textures = new Set(), instances = new Set()
  scene.traverse(object => {
    if (object.isInstancedMesh) instances.add(object)
    if (object.geometry) geometries.add(object.geometry)
    for (const material of Array.isArray(object.material) ? object.material : object.material ? [object.material] : []) {
      materials.add(material)
      if (material.map) textures.add(material.map)
    }
  })
  for (const instance of instances) instance.dispose()
  for (const geometry of geometries) geometry.dispose()
  for (const texture of textures) texture.dispose()
  for (const material of materials) material.dispose()
  renderer.dispose()
}
