import { execFile } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'

import { test, expect } from './helpers/lang.js'

const execFileAsync = promisify(execFile)
const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const externalBaseUrl = process.env.E2E_BASE_URL
// Pull-Variante des Stacks (fertige Images aus der Registry statt `build`).
// Wird nur explizit per `-f` geladen und ist deshalb kein Default-File.
const pullComposeFile = 'docker-compose.pull.yml'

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

async function compose(args, options = {}) {
  const docker = process.env.DOCKER ?? 'docker'
  // Zusätzliche `-f`-Files stehen vor dem Subkommando; ohne Option bleibt das
  // Default-File-Set (docker-compose.yml) unverändert.
  const files = (options.files ?? []).flatMap((file) => ['-f', file])
  const { stdout } = await execFileAsync(docker, ['compose', ...files, ...args], {
    cwd: repoRoot,
    maxBuffer: 10 * 1024 * 1024,
    // Zusätzliche Variablen simulieren einen Aufruf mit exportierten
    // Host-Werten (z. B. durch `varlock run -- docker compose …`).
    env: { ...process.env, ...(options.env ?? {}) },
  })
  return stdout
}

function runInServer(script, extraArgs = []) {
  return compose(['exec', '-T', ...extraArgs, 'server', 'python', '-c', script])
}

// Das aufgelöste Compose-Modell mit Tunnel-Profil. Ohne Cloudflare-Zugang
// deterministisch; belegt Loopback-Bindung, Profil, gepinnten Tag und den
// Soll-Zustand der Ingress-Regel aus dem Repo statt einer Live-Verbindung.
async function tunnelComposeConfig() {
  const stdout = await compose(['--profile', 'tunnel', 'config', '--format', 'json'])
  return JSON.parse(stdout)
}

// Das aufgelöste Compose-Modell der Pull-Variante. Belegt auf dem File – nicht
// an der Registry –, dass der Zielhost die veröffentlichten Images
// referenziert; ohne Docker-Hub-Pull und ohne Registry-Login.
async function pullComposeConfig({ profile } = {}) {
  const stdout = await compose(
    [...(profile ? ['--profile', profile] : []), 'config', '--format', 'json'],
    { files: [pullComposeFile] },
  )
  return JSON.parse(stdout)
}

// Das aufgelöste Compose-Modell mit Dev-Tunnel-Profil (Quick Tunnel, kein
// Cloudflare-Konto/Token). Ebenfalls ohne Live-Verbindung deterministisch.
async function devTunnelComposeConfig() {
  const stdout = await compose(['--profile', 'dev-tunnel', 'config', '--format', 'json'])
  return JSON.parse(stdout)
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
  await expect(page.locator('#start-session')).toBeVisible()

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
  await expect(page.locator('#start-session')).toBeVisible()
  await page.waitForTimeout(1000)

  await context.setOffline(true)
  await page.reload()
  await expect(page.locator('#start-session')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Einstellungen' })).toBeVisible()
  await expect(page.locator('.status-bar')).toContainText('Offline')
})

test('proxyt /api/health same-origin über Caddy', async ({ request }) => {
  const response = await request.get('/api/health')

  expect(response.status()).toBe(200)
  expect(await response.json()).toEqual({ status: 'ok' })
})

// Derselbe Abweisungsfall mit und ohne Accept-Language: Statuscode, Header und
// Meldungstext sind identisch und englisch (keine Sprachverhandlung). Funktioniert
// mit konfiguriertem Secret (falsches Secret) und ohne konfiguriertes Secret
// (fail closed) – beide Fälle sind katalogisiert.
test('liefert den 401-Fall unabhängig von Accept-Language auf Englisch', async ({ request }) => {
  const withHeader = await request.post('/api/sync', {
    data: {},
    headers: {
      'Accept-Language': 'de',
      Authorization: 'Bearer definitiv-falsch',
    },
  })
  const withoutHeader = await request.post('/api/sync', {
    data: {},
    headers: { Authorization: 'Bearer definitiv-falsch' },
  })

  expect(withHeader.status()).toBe(401)
  expect(withoutHeader.status()).toBe(401)
  expect(withHeader.headers()['www-authenticate']).toBe('Bearer')
  expect(withoutHeader.headers()['www-authenticate']).toBe('Bearer')

  const withHeaderDetail = (await withHeader.json()).detail
  const withoutHeaderDetail = (await withoutHeader.json()).detail

  expect(withHeaderDetail).toBe(withoutHeaderDetail)
  expect(withHeaderDetail).toMatch(/^Sync (is not configured on this server|not authorized)/)
  expect(withHeaderDetail).not.toMatch(/nicht|konfiguriert|autorisiert/)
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

// Regression: `varlock run -- docker compose …` exportiert die Schema-Werte des
// Hosts (127.0.0.1, server/data/wedge.db, development) in die Compose-
// Interpolation. Wurden sie dort übernommen, band uvicorn nur Loopback (Caddy
// → 502 bei grünem Healthcheck) und die Datenbank entstand in der Container-
// Schicht statt im /data-Volume. Der Test simuliert genau diese Umgebung und
// belegt, dass der Server-Container seine festen Werte behält.
test('hält die container-internen Server-Werte gegen Host-Interpolation fest', async () => {
  const stdout = await compose(['config', '--format', 'json'], {
    env: {
      WEDGE_HOST: '127.0.0.1',
      WEDGE_DB_PATH: 'server/data/wedge.db',
      WEDGE_ENV: 'development',
    },
  })
  const environment = JSON.parse(stdout).services.server.environment

  expect(environment.WEDGE_HOST).toBe('0.0.0.0')
  expect(environment.WEDGE_DB_PATH).toBe('/data/wedge.db')
  expect(environment.WEDGE_ENV).toBe('production')
  // Der Port bleibt bewusst übersteuerbar.
  expect(String(environment.WEDGE_PORT)).toMatch(/^\d+$/)
})

test('bindet den Web-Port ausschließlich an Loopback', async () => {
  const config = await tunnelComposeConfig()
  const ports = config.services.web.ports ?? []

  expect(ports).toHaveLength(1)
  expect(ports[0]).toMatchObject({ host_ip: '127.0.0.1', target: 80 })
  expect(ports[0].published).toMatch(/^\d+$/)
  if (process.env.WEDGE_HTTP_PORT) {
    expect(ports[0].published).toBe(process.env.WEDGE_HTTP_PORT)
  }
  expect(ports.every((port) => port.host_ip === '127.0.0.1')).toBe(true)
})

test('startet cloudflared nur im Profil tunnel und ohne veröffentlichte Ports', async () => {
  const config = await tunnelComposeConfig()
  const tunnel = config.services.cloudflared

  expect(tunnel).toBeDefined()
  expect(tunnel.profiles).toContain('tunnel')
  expect(tunnel.restart).toBe('unless-stopped')
  expect(tunnel.ports ?? []).toHaveLength(0)

  // Gepinnter Tag statt `latest`: das Image wird bewusst per Bump aktualisiert.
  expect(tunnel.image).toMatch(/^cloudflare\/cloudflared:[^:]+$/)
  expect(tunnel.image).not.toMatch(/:latest$/)

  // Ohne Profil bleibt der Tunnel aus dem Default-Start heraus.
  const defaultServices = (await compose(['config', '--services']))
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
  expect(defaultServices).toEqual(expect.arrayContaining(['web', 'server']))
  expect(defaultServices).not.toContain('cloudflared')
})

test('lässt den Tunnel-Ingress auf den internen Service zeigen', async () => {
  const config = await tunnelComposeConfig()
  const ingress = config.services.cloudflared.labels?.['wedge.tunnel.ingress']

  expect(ingress).toBe('http://web:80')
  expect(ingress).not.toMatch(/localhost|127\.0\.0\.1|:\d{2,5}\/\d{0,3}$/)
})

// Dev-Tunnel: gleiches gepinntes Image, aber tokenlos, ohne Ports und nur im
// Profil `dev-tunnel`. Der Produktions-Tunnel (`cloudflared`, Profil `tunnel`)
// bleibt unverändert.
test('startet cloudflared-dev nur im Profil dev-tunnel, gepinnt und ohne Ports', async () => {
  const config = await devTunnelComposeConfig()
  const devTunnel = config.services['cloudflared-dev']

  expect(devTunnel).toBeDefined()
  expect(devTunnel.profiles).toContain('dev-tunnel')
  expect(devTunnel.profiles).not.toContain('tunnel')
  expect(devTunnel.restart).toBe('unless-stopped')
  expect(devTunnel.ports ?? []).toHaveLength(0)
  expect(devTunnel.depends_on).toHaveProperty('web')

  // Gepinnter Tag statt `latest`: dasselbe Image wie der Produktions-Tunnel.
  // Der Produktions-Service steckt im Profil `tunnel`, nicht im `dev-tunnel`.
  const tunnelConfig = await tunnelComposeConfig()
  const productionImage = tunnelConfig.services.cloudflared.image
  expect(devTunnel.image).toBe(productionImage)
  expect(devTunnel.image).toMatch(/^cloudflare\/cloudflared:[^:]+$/)
  expect(devTunnel.image).not.toMatch(/:latest$/)

  // Tokenloser Quick Tunnel: kein TUNNEL_TOKEN, Ziel ist der interne Service.
  const environment = devTunnel.environment ?? {}
  expect(environment).not.toHaveProperty('TUNNEL_TOKEN')
  const command = Array.isArray(devTunnel.command)
    ? devTunnel.command.join(' ')
    : String(devTunnel.command ?? '')
  expect(command).toContain('tunnel')
  expect(command).toContain('--no-autoupdate')
  expect(command).toContain('--url http://web:80')
  expect(command).not.toContain('TUNNEL_TOKEN')
  expect(command).not.toMatch(/localhost|127\.0\.0\.1/)
  expect(devTunnel.labels?.['wedge.tunnel.ingress']).toBe('http://web:80')
})

test('hält cloudflared-dev aus Default- und Produktions-Start heraus', async () => {
  // Ohne Profil bleiben nur web und server übrig.
  const defaultServices = (await compose(['config', '--services']))
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
  expect(defaultServices).toEqual(expect.arrayContaining(['web', 'server']))
  expect(defaultServices).not.toContain('cloudflared')
  expect(defaultServices).not.toContain('cloudflared-dev')

  // Das Dev-Profil ergänzt nur cloudflared-dev, nicht den Produktions-Tunnel.
  const devServices = (await compose(['--profile', 'dev-tunnel', 'config', '--services']))
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
  expect(devServices).toEqual(
    expect.arrayContaining(['web', 'server', 'cloudflared-dev']),
  )
  expect(devServices).not.toContain('cloudflared')

  // Das Produktions-Profil enthält weiterhin nur cloudflared, nicht den Dev-Tunnel.
  const tunnelConfig = await tunnelComposeConfig()
  expect(tunnelConfig.services.cloudflared).toBeDefined()
  expect(tunnelConfig.services.cloudflared.profiles).toContain('tunnel')
  expect(tunnelConfig.services['cloudflared-dev']).toBeUndefined()
})

test('hält den Tunnel-Container ohne veröffentlichte Ports am Laufen', async () => {
  const config = await tunnelComposeConfig()
  test.skip(
    !config.services.cloudflared.environment?.TUNNEL_TOKEN,
    'Set WEDGE_TUNNEL_TOKEN (environment or .env) to check the running tunnel container.',
  )

  const stdout = await compose(['--profile', 'tunnel', 'ps', '--format', 'json'])
  // Compose gibt pro Container eine JSON-Zeile aus (kein Array).
  const containers = stdout
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => JSON.parse(line))
  const tunnel = containers.find((entry) => entry.Service === 'cloudflared')

  expect(tunnel).toBeDefined()
  expect(tunnel.State).toBe('running')
  expect(tunnel.Publishers ?? []).toHaveLength(0)
})

// Pull-Variante: derselbe Stack, aber fertige Images aus Docker Hub statt
// eines lokalen Builds. Geprüft wird ausschließlich das aufgelöste Modell von
// `docker compose -f docker-compose.pull.yml config` – kein Pull, kein
// Registry-Login und kein laufender Stack nötig.
test('referenziert im Pull-File die veröffentlichten Images statt eines Builds', async () => {
  const config = await pullComposeConfig()

  expect(config.services.web.image).toMatch(/^bigmcjoe\/wedge-game-web:[^:]+$/)
  expect(config.services.server.image).toMatch(/^bigmcjoe\/wedge-game-server:[^:]+$/)
  // Kein build:-Block: der Zielhost zieht die Images, er baut sie nicht.
  expect(config.services.web).not.toHaveProperty('build')
  expect(config.services.server).not.toHaveProperty('build')
})

// Derselbe Interpolations-Regressionstest wie oben, jetzt für das Pull-File:
// exportierte Host-Werte dürfen auch dort nicht in den Container gelangen.
test('behält im Pull-File die festen Server-Werte und den Loopback-Port', async () => {
  const stdout = await compose(['config', '--format', 'json'], {
    files: [pullComposeFile],
    env: {
      WEDGE_HOST: '127.0.0.1',
      WEDGE_DB_PATH: 'server/data/wedge.db',
      WEDGE_ENV: 'development',
    },
  })
  const config = JSON.parse(stdout)
  const environment = config.services.server.environment

  expect(environment.WEDGE_HOST).toBe('0.0.0.0')
  expect(environment.WEDGE_DB_PATH).toBe('/data/wedge.db')
  expect(environment.WEDGE_ENV).toBe('production')
  // Der Port bleibt bewusst übersteuerbar.
  expect(String(environment.WEDGE_PORT)).toMatch(/^\d+$/)

  const ports = config.services.web.ports ?? []
  expect(ports).toHaveLength(1)
  expect(ports[0]).toMatchObject({ host_ip: '127.0.0.1', target: 80 })
  expect(ports[0].published).toMatch(/^\d+$/)
})

// Tunnel, Volume und Healthcheck müssen im Pull-File identisch zum Build-File
// bleiben – sonst liefe der umgestellte Host mit anderen Garantien.
test('behält im Pull-File Tunnel-Service, Volume und Healthcheck', async () => {
  const config = await pullComposeConfig({ profile: 'tunnel' })
  const tunnel = config.services.cloudflared

  expect(tunnel).toBeDefined()
  expect(tunnel.profiles).toContain('tunnel')
  expect(tunnel.restart).toBe('unless-stopped')
  expect(tunnel.ports ?? []).toHaveLength(0)

  // Gepinnter Tag statt `latest`: das Image wird bewusst per Bump aktualisiert.
  expect(tunnel.image).toMatch(/^cloudflare\/cloudflared:[^:]+$/)
  expect(tunnel.image).not.toMatch(/:latest$/)
  expect(tunnel.labels?.['wedge.tunnel.ingress']).toBe('http://web:80')

  // Die Datenbank liegt im benannten Volume, nicht in der Container-Schicht.
  const dataMount = (config.services.server.volumes ?? []).find(
    (volume) => volume.target === '/data',
  )
  expect(dataMount).toBeDefined()
  expect(dataMount.type).toBe('volume')
  // Das aufgelöste Modell stellt dem Volume-Namen ggf. den Projektnamen voran.
  expect(dataMount.source).toMatch(/(^|_)wedge-data$/)

  const healthcheck = config.services.server.healthcheck
  expect(healthcheck).toBeDefined()
  expect([healthcheck.test].flat().join(' ')).toContain('/api/health')
})

// Ohne `-f` bleibt das Build-File die Default-Quelle: das Pull-File darf den
// lokalen Stack (und damit die E2E-Suite) nicht unbemerkt umstellen.
test('bleibt im Default-Stack als Pull-File unsichtbar', async () => {
  const defaultServices = (await compose(['config', '--services']))
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
  expect(defaultServices).toEqual(expect.arrayContaining(['web', 'server']))
  expect(defaultServices).not.toContain('cloudflared')

  const config = JSON.parse(await compose(['config', '--format', 'json']))
  expect(config.services.web.image).toBe('wedge-game-web:local')
  expect(config.services.server.image).toBe('wedge-game-server:local')
})
