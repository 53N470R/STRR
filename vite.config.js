import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { resolve } from 'node:path'

const root = import.meta.dirname

export default defineConfig({
  // Relative asset paths so the build works on any static host, in any folder.
  base: './',
  plugins: [react()],
  build: {
    // three.js (~550 kB) is its own lazily loaded chunk, so a higher limit is fine.
    chunkSizeWarningLimit: 600,
    // Never embed small files as data: URLs. The site's Content-Security-Policy
    // only allows fonts and images loaded as real files from strr.tech.
    assetsInlineLimit: 0,
    rollupOptions: {
      input: {
        main: resolve(root, 'index.html'),
        project: resolve(root, 'project.html'),
        privacy: resolve(root, 'privacy.html'),
        terms: resolve(root, 'terms.html'),
        notFound: resolve(root, '404.html'),
      },
    },
  },
})
