import { defineConfig, devices } from '@playwright/test'

const port = Number(process.env.E2E_VOICE_PORT ?? 4174)

/**
 * Opt-in suite for the real speech pipeline (app/e2e/voice-model.spec.js).
 *
 * It is deliberately not part of `npm run test:e2e`: it loads and extracts the
 * real Vosk model (~46 MB) and needs several seconds per run. The default
 * config ignores the spec; `npm run test:e2e:voice-model` builds the app and
 * runs it here against `vite preview`.
 */
export default defineConfig({
  testDir: './e2e',
  testMatch: '**/voice-model.spec.js',
  fullyParallel: false,
  workers: 1,
  timeout: 180000,
  reporter: 'list',
  use: {
    baseURL: `http://localhost:${port}`,
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: {
    command: `npm run preview -- --host 127.0.0.1 --port ${port}`,
    url: `http://localhost:${port}`,
    reuseExistingServer: !process.env.CI,
    timeout: 120000,
  },
})
