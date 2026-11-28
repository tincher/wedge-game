import { test, expect } from '@playwright/test'

// Browser regression for the visible start (app-startup capability):
// - the static boot shell is there before the first render,
// - the watchdog explains a start that never happens,
// - a rejected initApp renders the styled error surface,
// - the status line names preparation instead of a technical state,
// - the setup with voice disabled requests neither the ASR bundle nor the model.
//
// All tests run against the built bundle. No microphone, TTS or model is used:
// the tests either block the app bundle, block IndexedDB or block the service
// worker, so the normal voice mocks are not needed here.

const APP_ASSETS = '**/assets/*.js'
const BOOT_TEXT = 'Wird geladen …'

test('the boot line is visible before the first render and gone afterwards', async ({ page }) => {
  // Delay the app bundle so the static shell can be observed mid-load.
  await page.route(APP_ASSETS, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1500))
    await route.continue()
  })

  await page.goto('/', { waitUntil: 'commit' })

  await expect(page.locator('#boot')).toBeVisible()
  await expect(page.locator('#boot-text')).toHaveText(BOOT_TEXT)
  await expect(page.locator('#boot-retry')).toBeHidden()
  await expect(page.locator('.setup-view')).toHaveCount(0)

  // The first render replaces the shell completely – no duplicated content.
  await expect(page.locator('.setup-view')).toBeVisible({ timeout: 15000 })
  await expect(page.locator('#boot')).toHaveCount(0)
})

test('the watchdog explains a start that never happens and offers a reload', async ({ page }) => {
  await page.clock.install()
  // The app module never runs; only the classic boot.js watchdog is alive.
  await page.route(APP_ASSETS, (route) => route.abort())

  await page.goto('/', { waitUntil: 'commit' })
  await expect(page.locator('#boot-text')).toHaveText(BOOT_TEXT)

  await page.clock.fastForward(10_100)

  await expect(page.locator('#boot-text')).toHaveText('Die App konnte nicht geladen werden.')
  await expect(page.getByRole('button', { name: 'Erneut laden' })).toBeVisible()
})

test('a rejected initApp renders the styled start error surface', async ({ page }) => {
  // Without IndexedDB the very first data load rejects; main.js must explain
  // it instead of leaving a loading line or showing raw markup.
  await page.addInitScript(() => {
    Object.defineProperty(window, 'indexedDB', { value: undefined, configurable: true })
  })

  await page.goto('/')

  const error = page.locator('section.boot-error')
  await expect(error).toBeVisible()
  await expect(error.locator('h1')).toHaveText('Die App konnte nicht gestartet werden.')
  await expect(error.locator('.boot-error-message')).not.toBeEmpty()
  await expect(error.getByRole('button', { name: 'Erneut laden' })).toBeVisible()

  // The failure stays a text node (escape-untrusted-strings), and the boot
  // shell is gone – no permanent loading state.
  expect(await error.locator('.boot-error-message').innerHTML()).not.toContain('<')
  await expect(page.locator('#boot')).toHaveCount(0)
})

test('the status line says the app is being prepared, not initializing', async ({ page }) => {
  // Block the worker registration: without it the app cannot claim to be
  // offline-ready, so the pending state is deterministic instead of a race.
  await page.route('**/sw.js', (route) => route.abort())

  await page.goto('/')
  await expect(page.locator('.setup-view')).toBeVisible()

  await expect(page.locator('.status-bar')).toHaveText('Wird vorbereitet …')
})

test('the setup with voice disabled requests neither the ASR bundle nor the model', async ({
  page,
}) => {
  // Keep service-worker precaching out of the request log: the ASR chunk is
  // legitimately precached in the background, but the page itself must not
  // request it while voice is off.
  await page.route('**/sw.js', (route) => route.abort())

  const requests = []
  page.on('request', (request) => {
    if (request.frame() === page.mainFrame()) requests.push(request.url())
  })

  await page.goto('/')
  await expect(page.locator('.setup-view')).toBeVisible()
  await page.waitForTimeout(500)

  const voiceRequests = requests.filter((url) => /vosk-browser|vosk-model/i.test(url))
  expect(voiceRequests).toEqual([])
})
