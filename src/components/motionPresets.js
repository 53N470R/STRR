export const EASE = [0.16, 1, 0.3, 1]
export const SURFACE_EASE = [0.22, 0.61, 0.36, 1]

// Keep text-heavy surfaces at native scale; 3D belongs to the illustrations.
export const reveal3d = {
  initial: { opacity: 0, y: 64 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, amount: 0.2 },
  transition: { duration: 0.85, ease: SURFACE_EASE },
}
