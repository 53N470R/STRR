export const EASE = [0.16, 1, 0.3, 1]

// Sections swing up into place, tilted slightly back in 3D, once as they enter.
export const reveal3d = {
  initial: { opacity: 0, y: 48, rotateX: 14, transformPerspective: 1100 },
  whileInView: { opacity: 1, y: 0, rotateX: 0, transformPerspective: 1100 },
  viewport: { once: true, amount: 0.2 },
  transition: { duration: 1, ease: EASE },
}
