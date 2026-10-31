import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    environment: 'node',
    setupFiles: ['./src/test-setup.js'],
    globals: true,
    exclude: ['node_modules', 'e2e'],
  },
})
