import { execFile } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'

import { test, expect } from '@playwright/test'

const execFileAsync = promisify(execFile)
const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const externalBaseUrl = process.env.E2E_BASE_URL

// Läuft nur gegen einen bereits gestarteten Compose-Stack, z. B.:
//   docker compose up -d
//   E2E_BASE_URL=http://localhost:8080 npx playwright test e2e/deployment.spec.js
// Ohne E2E_BASE_URL bleibt `npm run test:e2e` (vite preview) unverändert.
test.skip(
  !externalBaseUrl,
  'Set E2E_BASE_URL (e.g. http://localhost:8080) to run against the docker compose stack.',
)

// Der Persistenz-Test erstellt den Server-Container neu; parallel laufende
// Tests würden dabei 502er sehen.
test.describe.configure({ mode: 'serial' })
test.setTimeout(180_000)

async function compose(args) {
  const docker = process.env.DOCKER ?? 'docker'
  const { stdout } = await execFileAsync(docker, ['compose', ...args], {
    cwd: repoRoot,
    maxBuffer: 10 * 1024 * 1024,
  })
  return stdout
}

function runInServer(script, extraArgs = []) {
  return compose(['exec', '-T', ...extraArgs, 'server', 'python', '-c', script])
}

const writeProbeScript = `
import os, sqlite3
from pathlib import Path

db = Path(os.environ["WEDGE_DB_PATH"])
db.parent.mkdir(parents=True, exist_ok=True)
con = sqlite3.connect(db)
con.execute("CREATE TABLE IF NOT EXISTS deployment_probe (value TEXT NOT NULL)")
con.execute("DELETE FROM deployment_probe")
con.execute("INSERT INTO deployment_probe (value) VALUES (?)", (os.environ["PROBE_VALUE"],))
con.commit()
con.close()
`

const readProbeScript = `
import os, sqlite3

con = sqlite3.connect(os.environ["WEDGE_DB_PATH"])
row = con.execute("SELECT value FROM deployment_probe").fetchone()
con.close()
print(row[0] if row else "")
`

async function waitForHealthy(request) {
  await expect
    .poll(
      async () => {
        try {
          const response = await request.get('/api/health')
          return response.status()
        } catch {
          return 0
        }
      },
      { timeout: 60_000, intervals: [1000] },
    )
    .toBe(200)
}

test('liefert App-Shell, Service Worker und Vosk-Modell aus dem Container', async ({
  page,
  context,
  request,
}) => {
  const sw = await request.get('/sw.js')
  expect(sw.status()).toBe(200)
  expect(sw.headers()['content-type']).toContain('javascript')

  const model = await request.get('/models/vosk-model-small-de-0.15.zip')
  expect(model.status()).toBe(200)
  expect(model.headers()['content-type']).toContain('zip')

  await page.goto('/')
  await expect(page.getByRole('button', { name: 'Session starten' })).toBeVisible()

  await page.waitForFunction(
    async () => {
      const registration = await navigator.serviceWorker.getRegistration()
      return registration?.active?.state === 'activated'
    },
    { timeout: 60_000 },
  )

  // Frische Navigation, damit der aktivierte Worker die Seite kontrolliert
  // (wie beim Relaunch einer Home-Screen-PWA). Kurz warten: die App lädt
  // sich bei controllerchange ggf. selbst einmal neu.
  await page.goto('/?relaunch=1')
  await expect(page.getByRole('button', { name: 'Session starten' })).toBeVisible()
  await page.waitForTimeout(1000)

  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('button', { name: 'Session starten' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Einstellungen' })).toBeVisible()
  await expect(page.locator('.status-bar')).toContainText('Offline')
})

test('proxyt /api/health same-origin über Caddy', async ({ request }) => {
  const response = await request.get('/api/health')

  expect(response.status()).toBe(200)
  expect(await response.json()).toEqual({ status: 'ok' })
})

// Bis es eine Daten-API gibt (server-sync-Revision), schreibt der Test über
// `docker compose exec` in dieselbe SQLite-Datei, die WEDGE_DB_PATH im Server
// adressiert. Die API-Variante des Delta-Szenarios folgt mit server-sync.
test('SQLite-Daten überleben eine Container-Neuerstellung', async ({ request }) => {
  const marker = `deployment-${Date.now()}`

  await runInServer(writeProbeScript, ['-e', `PROBE_VALUE=${marker}`])

  await compose(['up', '-d', '--force-recreate', 'server'])
  await waitForHealthy(request)

  const stdout = await runInServer(readProbeScript)

  expect(stdout.trim()).toBe(marker)
})
