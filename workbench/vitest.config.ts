import { defineConfig } from 'vitest/config'

// Workbench tests run real qpdf, PDF.js and veraPDF against the synthetic fixtures.
export default defineConfig({
  test: {
    root: import.meta.dirname,
    include: ['tests/**/*.test.ts'],
    environment: 'node',
    testTimeout: 180_000,
    hookTimeout: 180_000,
    fileParallelism: false,
  },
})
