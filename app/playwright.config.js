import { defineConfig, devices } from '@playwright/test'

const port = Number(process.env.E2E_PORT ?? 4173)

// E2E_BASE_URL runs the suite against an already running stack (e.g. the
// Docker Compose deployment) instead of starting `vite preview` locally.
// app/e2e/deployment.spec.js requires it and is skipped without it.
const externalBaseUrl = process.env.E2E_BASE_URL

export default defineConfig({
  testDir: './e2e',
  // The real-model spec downloads and extracts the real Vosk model and is
  // therefore opt-in: `npm run test:e2e:voice-model` (playwright.voice-model.config.js).
  testIgnore: ['**/voice-model.spec.js'],
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: 'list',
  use: {
    // E2E_PORT lets a run use its own preview server when the default port is
    // already taken by a (possibly stale) server from another checkout.
    baseURL: externalBaseUrl ?? `http://localhost:${port}`,
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: externalBaseUrl
    ? undefined
    : {
        command: `npm run preview -- --host 0.0.0.0 --port ${port}`,
        url: `http://localhost:${port}`,
        reuseExistingServer: !process.env.CI,
        timeout: 120000,
      },
})
