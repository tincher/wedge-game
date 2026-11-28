import { test, expect } from '@playwright/test'
import { installVoiceMocks, startSession } from './helpers/voiceMocks.js'
import { openSettings, addClub, readStore } from './helpers/settings.js'
import { ageSession } from './helpers/sessionData.js'

test('service worker precaches app shell and works offline', async ({ page, context }) => {
  await page.goto('/')

  // Wait until the service worker has registered, precached everything
  // (app shell + model zip) and activated. Do NOT wait on
  // navigator.serviceWorker.controller here: the generated SW has no
  // clients.claim(), so the FIRST document never becomes controlled itself –
  // control starts with the NEXT navigation (the app uses the same
  // registration-based readiness signal for iOS home-screen PWAs, see app.js).
  await page.waitForFunction(async () => {
    const reg = await navigator.serviceWorker.getRegistration()
    return reg?.active?.state === 'activated'
  }, { timeout: 60000 })

  // Add a club so the app has some state
  await openSettings(page)
  await addClub(page, { name: 'SW', min: '60', max: '110' })
  await expect(page.locator('.club-list li')).toContainText('SW')

  // Reopen the app with a fresh top-level navigation (like a home-screen
  // relaunch) so the activated worker takes over this point on. A plain
  // reload of the first, still uncontrolled document would bypass the worker
  // – Chromium retains the controller state across reloads. (The app may
  // reload itself once on controllerchange, see app.js.)
  await page.goto('/?relaunch=1')
  await expect(page.getByRole('button', { name: 'Session starten' })).toBeVisible()
  await page.waitForTimeout(1000)

  // Go offline and reload – the app shell must come from the SW precache.
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('button', { name: 'Session starten' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Einstellungen' })).toBeVisible()
  await expect(page.locator('.status-bar')).toContainText('Offline')

  // Settings page is served from cache too; IndexedDB data survived the reload
  await page.getByRole('button', { name: 'Einstellungen' }).click()
  await expect(page.locator('h1')).toHaveText('Einstellungen')
  await page.click('#settings-row-clubs')
  await expect(page.locator('.bag-view')).toBeVisible()
  await expect(page.locator('h1')).toHaveText('Schläger')
  await expect(page.locator('.club-list li')).toContainText('SW')
})

test('a stale session closes offline and a full session still works in flight mode', async ({
  page,
  context,
}) => {
  // Voice mocks before the first script: the flight-mode session needs the
  // hands-free path without the (cached, but large) Vosk model.
  await installVoiceMocks(page)
  await page.goto('/')
  await page.waitForFunction(
    async () => {
      const reg = await navigator.serviceWorker.getRegistration()
      return reg?.active?.state === 'activated'
    },
    { timeout: 60000 }
  )
  // Same relaunch as above: a fresh top-level navigation lets the activated
  // worker control this document, so an offline reload is served from cache.
  await page.goto('/?relaunch=1')
  await expect(page.getByRole('button', { name: 'Session starten' })).toBeVisible()
  await page.waitForTimeout(1000)

  await openSettings(page)
  await addClub(page)
  await startSession(page)
  const sessionHash = await page.evaluate(() => location.hash)
  expect(sessionHash).toMatch(/^#\/session\/.+/)
  const sessionId = decodeURIComponent(sessionHash.split('/').pop())

  // One shot, then age the whole session beyond the 24-hour limit.
  await page.click('#submit-input')
  await expect(page.locator('.confirm-value')).toBeVisible()
  await page.click('#confirm-shot')
  await expect(page.locator('.numpad')).toBeVisible({ timeout: 5000 })
  const past = await ageSession(page, sessionId, 25)

  // Offline relaunch: the app shell comes from the precache, and the stale
  // session is closed locally before the first route is applied.
  await context.setOffline(true)
  await page.reload()
  await expect(page.locator('.stats-view')).toBeVisible({ timeout: 10000 })
  expect(await page.evaluate(() => location.hash)).toBe(`#/statistik/${sessionId}`)

  const sessions = await readStore(page, 'sessions')
  expect(sessions).toHaveLength(1)
  // Closed at its last activity and queued for the next sync, not dropped.
  expect(sessions[0].endedAt).toBe(past)
  expect(sessions[0].syncStatus).toBe('pending')

  // The hub computes its KPI row offline from the same local rows.
  await page.click('#stats-back')
  await expect(page.locator('.setup-view')).toBeVisible()
  await page.click('#open-sessions')
  await expect(page.locator('.sessions-view')).toBeVisible()
  await expect(page.locator('.history-stats .stat-card').nth(0).locator('.stat-value')).toHaveText('1')
  await expect(page.locator('.history-stats .stat-card').nth(1).locator('.stat-value')).toHaveText('1')
  await expect(page.locator('.history-stats .stat-card').nth(2).locator('.stat-value')).toHaveText('100 %')

  // A complete session still works without network: start, record, end.
  await page.click('#new-session')
  await expect(page.locator('.setup-view')).toBeVisible()
  await startSession(page)
  await page.click('#submit-input')
  await expect(page.locator('.confirm-value')).toBeVisible()
  await page.click('#confirm-shot')
  await expect(page.locator('.numpad')).toBeVisible({ timeout: 5000 })
  await page.click('#end-session')
  await expect(page.locator('.stats-view')).toBeVisible()

  const after = await readStore(page, 'sessions')
  expect(after).toHaveLength(2)
  expect(after.every((session) => session.endedAt)).toBe(true)
})