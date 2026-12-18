import { defineConfig } from 'vite'

export default defineConfig({
  root: new URL('./ui', import.meta.url).pathname,
  base: '/',
  build: { outDir: new URL('./dist', import.meta.url).pathname, emptyOutDir: true, target: 'es2022', chunkSizeWarningLimit: 2000 },
  server: { port: 5174, proxy: { '/api': 'http://127.0.0.1:8740' } },
})
