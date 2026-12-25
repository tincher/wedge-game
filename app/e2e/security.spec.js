import { test, expect } from './helpers/lang.js'
import { installVoiceMocks } from './helpers/voiceMocks.js'
import { seedSecurityData } from './helpers/securityData.js'

// Gespeicherte Markup-Payloads dürfen auf keiner Ansicht Code ausführen.
// Die Schlägernamen kommen direkt aus IndexedDB (so könnte der Sync-Server
// sie schreiben); die App wird danach neu geladen und jede Ansicht geöffnet,
// die den Namen rendert: Setup, laufende Session, Verlaufsliste, Statistik.
// Ohne echtes Mikrofon und ohne TTS – voiceMocks deckt den Session-Pfad ab.

const IMG_PAYLOAD = '<img src=x onerror="window.__xss=1">'
const QUOTE_PAYLOAD = '" onfocus="window.__xss=2'
const OPTION_PAYLOAD = 'SW</option><img src=x onerror="window.__xss=4">'

function payloadClub(id, name) {
  return { id, name, minDistance: 60, maxDistance: 110, unit: 'yd', syncStatus: 'pending' }
}

function payloadSession(id, clubName, { ended = false } = {}) {
  const now = new Date().toISOString()
  return {
    id,
    clubId: 'club-payload',
    clubName,
    mode: 'carry',
    rangeMin: 60,
    rangeMax: 110,
    unit: 'yd',
    toleranceMode: 'absolute',
    tolerance: 5,
    toleranceUnit: 'm',
    startedAt: now,
    endedAt: ended ? now : null,
    syncStatus: 'pending',
  }
}

function payloadShot(id, sessionId, clubName) {
  return {
    id,
    sessionId,
    clubId: 'club-payload',
    clubName,
    targetDistance: 80,
    actualDistance: 78,
    unit: 'yd',
    mode: 'carry',
    createdAt: new Date().toISOString(),
    syncStatus: 'pending',
  }
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/** First load creates the database; seed afterwards, then reload into it. */
async function loadAndSeed(page, data) {
  await page.goto('/')
  await expect(page.locator('#start-session')).toBeVisible()
  await seedSecurityData(page, data)
  await page.reload()
  await expect(page.locator('#start-session')).toBeVisible()
}

function collectErrors(page) {
  const pageErrors = []
  const consoleErrors = []
  page.on('pageerror', (error) => pageErrors.push(String(error)))
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text())
  })
  return { pageErrors, consoleErrors }
}

test.beforeEach(async ({ page }) => {
  await installVoiceMocks(page)
  // The app fetches the runtime privacy identity at boot; vite preview has no
  // backend for it, so answer it deterministically instead of logging a 404.
  await page.route('**/api/legal-config', (route) => route.fulfill({ json: {} }))
})

test('Payload-Schläger führt auf keiner Ansicht Code aus', async ({ page }) => {
  const { pageErrors, consoleErrors } = collectErrors(page)

  await loadAndSeed(page, {
    clubs: [payloadClub('club-payload', IMG_PAYLOAD)],
    sessions: [
      payloadSession('session-live', IMG_PAYLOAD),
      payloadSession('session-ended', IMG_PAYLOAD, { ended: true }),
    ],
    shots: [payloadShot('shot-1', 'session-ended', IMG_PAYLOAD)],
  })

  // Setup: das Literal steht im Option-Text, kein img entsteht aus dem Namen.
  const option = page.locator('#club-select option')
  await expect(option).toHaveCount(1)
  await expect(option).toContainText(IMG_PAYLOAD)
  expect(await page.locator('#club-select img').count()).toBe(0)
  expect(await page.evaluate(() => window.__xss)).toBeUndefined()

  // Laufende Session (Deep Link; die Voice-Mocks decken den Capture-Pfad ab).
  await page.goto('/#/session/session-live')
  await expect(page.locator('.session-view')).toBeVisible()
  await expect(page.locator('.session-meta').first()).toContainText(IMG_PAYLOAD)
  expect(await page.locator('.session-view img').count()).toBe(0)
  expect(await page.evaluate(() => window.__xss)).toBeUndefined()

  // Verlaufsliste: beide Zeilen tragen das Literal, kein img/svg im Markup.
  await page.goto('/#/sessions')
  await expect(page.locator('.sessions-list')).toBeVisible()
  const rows = page.locator('.session-item')
  await expect(rows).toHaveCount(2)
  for (const row of await rows.all()) {
    await expect(row.locator('.session-item-title')).toHaveText(IMG_PAYLOAD)
  }
  expect(await page.locator('.sessions-list img, .sessions-list svg').count()).toBe(0)
  expect(await page.evaluate(() => window.__xss)).toBeUndefined()

  // Statistik der beendeten Session: Tabellenzelle ist Text, kein Markup.
  await page.goto('/#/statistik/session-ended')
  await expect(page.locator('.stats-view')).toBeVisible()
  await expect(page.locator('.stats-table tbody td').first()).toHaveText(IMG_PAYLOAD)
  expect(await page.locator('.stats-view img').count()).toBe(0)
  expect(await page.evaluate(() => window.__xss)).toBeUndefined()

  expect(pageErrors).toEqual([])
  expect(consoleErrors).toEqual([])
})

test('Anführungszeichen-Payload bleibt im Attribut und im zugänglichen Namen', async ({ page }) => {
  const { pageErrors, consoleErrors } = collectErrors(page)

  await loadAndSeed(page, {
    clubs: [payloadClub('club-quote', QUOTE_PAYLOAD)],
    sessions: [payloadSession('session-quote', QUOTE_PAYLOAD, { ended: true })],
  })

  // Setup: der Name verlässt das Option-Element nicht.
  await expect(page.locator('#club-select option')).toContainText(QUOTE_PAYLOAD)
  expect(await page.evaluate(() => window.__xss)).toBeUndefined()

  // Einstellungen → Schläger: aria-label trägt den vollständigen Namen,
  // ein onfocus-Attribut entsteht nicht (Fokus löst nichts aus).
  await page.goto('/#/einstellungen/schlaeger')
  await expect(page.locator('.club-list')).toBeVisible()
  const deleteButton = page.locator('.club-row-delete')
  await expect(deleteButton).toHaveAttribute('aria-label', `${QUOTE_PAYLOAD} löschen`)
  expect(await deleteButton.getAttribute('onfocus')).toBeNull()
  await deleteButton.focus()
  expect(await page.evaluate(() => window.__xss)).toBeUndefined()

  // Verlaufsliste: der zugängliche Name des Zeilen-Buttons enthält den
  // vollständigen Payload, und Fokus führt keinen Handler aus.
  await page.goto('/#/sessions')
  const row = page.locator('.session-item')
  await expect(row).toHaveCount(1)
  await expect(row).toHaveAccessibleName(new RegExp(escapeRegExp(QUOTE_PAYLOAD)))
  expect(await row.getAttribute('onfocus')).toBeNull()
  await row.focus()
  expect(await page.evaluate(() => window.__xss)).toBeUndefined()
  expect(await page.locator('.sessions-list img').count()).toBe(0)

  expect(pageErrors).toEqual([])
  expect(consoleErrors).toEqual([])
})

test('</option>-Payload kann seine Option und die Liste nicht verlassen', async ({ page }) => {
  const { pageErrors, consoleErrors } = collectErrors(page)

  await loadAndSeed(page, {
    clubs: [payloadClub('club-option', OPTION_PAYLOAD)],
    sessions: [payloadSession('session-option', OPTION_PAYLOAD, { ended: true })],
  })

  // Genau eine Option: das </option> im Namen erzeugt keine Geschwister.
  const option = page.locator('#club-select option')
  await expect(option).toHaveCount(1)
  await expect(option).toContainText(OPTION_PAYLOAD)
  expect(await page.locator('#club-select img').count()).toBe(0)
  expect(await page.evaluate(() => window.__xss)).toBeUndefined()

  // Verlaufsliste: das Literal bleibt sichtbar, kein img entsteht.
  await page.goto('/#/sessions')
  await expect(page.locator('.session-item-title')).toHaveText(OPTION_PAYLOAD)
  expect(await page.locator('.sessions-list img').count()).toBe(0)
  expect(await page.evaluate(() => window.__xss)).toBeUndefined()

  expect(pageErrors).toEqual([])
  expect(consoleErrors).toEqual([])
})

test('CSP blockiert einen manuell eingeschleusten Inline-Handler', async ({ page }) => {
  const violations = []
  page.on('console', (msg) => {
    if (/Content Security Policy|Refused to/i.test(msg.text())) violations.push(msg.text())
  })

  await page.goto('/')
  await expect(page.locator('#start-session')).toBeVisible()

  // Am Escaping vorbei direkt ins DOM: die CSP muss den Handler stoppen.
  await page.evaluate(() => {
    document.body.insertAdjacentHTML('beforeend', '<img src=x onerror="window.__xss=9">')
  })
  await expect.poll(() => violations.length, { timeout: 5000 }).toBeGreaterThan(0)
  expect(await page.evaluate(() => window.__xss)).toBeUndefined()
})