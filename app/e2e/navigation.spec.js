import { test, expect } from './helpers/lang.js'
import { installVoiceMocks, startSession } from './helpers/voiceMocks.js'
import { openSettings, openUnit, openSync, addClub } from './helpers/settings.js'
import { mockAuthMode } from './helpers/accountMocks.js'

// Typing a server URL probes the public auth mode (single here); answer it so
// no request leaves the browser.
test.beforeEach(async ({ page }) => {
  await mockAuthMode(page)
})

// The settings screens are the phone entry point: assert the URL and history
// behaviour at iPhone width, like the other settings specs.
test.use({ viewport: { width: 390, height: 844 } })

/** Current fragment of the address bar ('' for the setup route). */
function fragment(page) {
  return page.evaluate(() => location.hash)
}

function historyLength(page) {
  return page.evaluate(() => history.length)
}

test('settings: the URL changes and browser Back returns to setup', async ({ page }) => {
  await openSettings(page)
  expect(await fragment(page)).toBe('#/einstellungen')

  await page.goBack()

  await expect(page.locator('.setup-view')).toBeVisible()
  expect(await fragment(page)).toBe('')
})

test('sessions: the URL changes and browser Back returns to setup', async ({ page }) => {
  await page.goto('/')
  await page.click('#open-sessions')
  await expect(page.locator('.sessions-view')).toBeVisible()
  expect(await fragment(page)).toBe('#/sessions')

  await page.goBack()

  await expect(page.locator('.setup-view')).toBeVisible()
  expect(await fragment(page)).toBe('')
})

test('browser Forward re-applies the screen it left', async ({ page }) => {
  await openSettings(page)
  await page.goBack()
  await expect(page.locator('.setup-view')).toBeVisible()

  await page.goForward()

  await expect(page.locator('.settings-index-view')).toBeVisible()
  expect(await fragment(page)).toBe('#/einstellungen')
})

test('a settings sub-screen is its own history entry', async ({ page }) => {
  await openSettings(page)
  await page.click('#settings-row-unit')
  await expect(page.locator('.unit-view')).toBeVisible()
  expect(await fragment(page)).toBe('#/einstellungen/einheit')

  await page.goBack()
  await expect(page.locator('.settings-index-view')).toBeVisible()
  expect(await fragment(page)).toBe('#/einstellungen')

  await page.goBack()
  await expect(page.locator('.setup-view')).toBeVisible()
  expect(await fragment(page)).toBe('')
})

test('a deep-linked settings sub-screen survives a reload', async ({ page }) => {
  await page.goto('/#/einstellungen/sync')
  await expect(page.locator('.sync-view')).toBeVisible()

  await page.reload()

  await expect(page.locator('.sync-view')).toBeVisible()
  expect(await fragment(page)).toBe('#/einstellungen/sync')

  // Deep link without an internal predecessor: back replaces the entry with
  // the index instead of pushing another one.
  const before = await historyLength(page)
  await page.click('#config-back')
  await expect(page.locator('.settings-index-view')).toBeVisible()
  expect(await fragment(page)).toBe('#/einstellungen')
  expect(await historyLength(page)).toBe(before)
})

test('a deep link works offline from the service-worker precache', async ({ page, context }) => {
  await page.goto('/')
  await page.waitForFunction(
    async () => {
      const reg = await navigator.serviceWorker.getRegistration()
      return reg?.active?.state === 'activated'
    },
    { timeout: 60000 }
  )
  // A fresh top-level navigation lets the activated worker take control (the
  // generated SW has no clients.claim(), same as app/e2e/offline.spec.js).
  await page.goto('/?relaunch=1')
  await expect(page.locator('#start-session')).toBeVisible()
  await page.waitForTimeout(1000)

  await context.setOffline(true)
  await page.goto('/#/sessions')

  await expect(page.locator('.sessions-view')).toBeVisible()
  expect(await fragment(page)).toBe('#/sessions')

  // A reload of the same deep link keeps restoring the screen offline.
  await page.reload()
  await expect(page.locator('.sessions-view')).toBeVisible()
  expect(await fragment(page)).toBe('#/sessions')
})

test('in-app back updates the URL without stacking an entry', async ({ page }) => {
  await openSettings(page)
  await page.click('#settings-row-unit')
  await expect(page.locator('.unit-view')).toBeVisible()
  const before = await historyLength(page)

  await page.click('#config-back')

  await expect(page.locator('.settings-index-view')).toBeVisible()
  expect(await fragment(page)).toBe('#/einstellungen')
  // The in-app back stepped one entry back instead of pushing a new one.
  expect(await historyLength(page)).toBe(before)

  // Browser back continues from the index to the setup – no duplicate index.
  await page.goBack()
  await expect(page.locator('.setup-view')).toBeVisible()
})

test('a settings draft survives index and sub-screen navigation', async ({ page }) => {
  const TYPED_URL = 'https://draft.example.test'

  await openSettings(page)
  await openSync(page)
  await page.fill('#settings-server', TYPED_URL)

  await page.click('#config-back')
  await expect(page.locator('.settings-index-view')).toBeVisible()
  await page.click('#settings-row-sync')

  await expect(page.locator('#settings-server')).toHaveValue(TYPED_URL)
})

test('in-place renders (sync save) add no history entry', async ({ page }) => {
  await openSettings(page)
  await openSync(page)
  const before = await historyLength(page)

  await page.check('#settings-sync-enabled')
  await page.click('#save-sync')
  await expect(page.locator('#sync-saved')).toHaveText('Gespeichert')

  expect(await historyLength(page)).toBe(before)
  expect(await fragment(page)).toBe('#/einstellungen/sync')
})

test('browser back out of the settings dismisses the draft like the back button', async ({ page }) => {
  const readDraft = () =>
    page.evaluate(() => sessionStorage.getItem('wedge.draft.settings'))

  await openSettings(page)
  await openSync(page)
  await page.fill('#settings-server', 'https://unsaved.example.test')
  await expect.poll(readDraft).not.toBeNull()

  // Leaving a sub-screen for the index keeps a draft ...
  await page.goBack()
  await expect(page.locator('.settings-index-view')).toBeVisible()
  expect(await readDraft()).not.toBeNull()

  // ... leaving the settings area dismisses it (it was never saved).
  await page.goBack()
  await expect(page.locator('.setup-view')).toBeVisible()
  await expect.poll(readDraft).toBeNull()
})

test('a running session survives a reload and its stats survive another', async ({ page }) => {
  await installVoiceMocks(page)
  await openSettings(page)
  await addClub(page, { name: 'SW', min: '60', max: '110' })
  await startSession(page)

  const sessionHash = await fragment(page)
  expect(sessionHash).toMatch(/^#\/session\/.+/)

  await page.reload()
  await expect(page.locator('.numpad')).toBeVisible({ timeout: 10000 })
  expect(await fragment(page)).toBe(sessionHash)

  await page.click('#end-session')
  await expect(page.locator('.stats-view')).toBeVisible()
  const statsHash = await fragment(page)
  expect(statsHash).toMatch(/^#\/statistik\/.+/)

  await page.reload()
  await expect(page.locator('.stats-view')).toBeVisible()
  await expect(page.locator('.stats-view h1')).toHaveText('Session-Zusammenfassung')
  expect(await fragment(page)).toBe(statsHash)
})

test('browser back during a session returns to setup and forward resumes it', async ({ page }) => {
  await installVoiceMocks(page)
  await openSettings(page)
  await addClub(page, { name: 'SW', min: '60', max: '110' })
  await startSession(page)
  const sessionHash = await fragment(page)
  expect(sessionHash).toMatch(/^#\/session\/.+/)

  await page.goBack()
  await expect(page.locator('.setup-view')).toBeVisible()

  await page.goForward()
  await expect(page.locator('.numpad')).toBeVisible()
  expect(await fragment(page)).toBe(sessionHash)
})

test('the existing club flow works while the URL follows the screens', async ({ page }) => {
  await openSettings(page)
  expect(await fragment(page)).toBe('#/einstellungen')

  await addClub(page, { name: 'SW', min: '60', max: '110' })

  expect(await fragment(page)).toBe('#/einstellungen/schlaeger')
  await expect(page.locator('.club-list li').filter({ hasText: 'SW' }).first()).toBeVisible()
})
