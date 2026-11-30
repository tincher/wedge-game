import { test, expect } from './helpers/lang.js'

// Browser regression for the visible start (app-startup capability):
// - the static boot shell is there before the first render,
// - the watchdog explains a start that never happens as a full surface,
// - a rejected initApp renders the styled error surface with a German cause,
// - the status line ends its preparation claim instead of repeating it,
// - the setup with voice disabled requests neither the ASR bundle nor the model.
//
// All tests run against the built bundle. No microphone, TTS or model is used:
// the tests either block the app bundle, block IndexedDB or block the service
// worker, so the normal voice mocks are not needed here.

const APP_ASSETS = '**/assets/*.js'
const BOOT_TEXT = 'Wird geladen …'
const BOOT_CAUSE = 'Die App wurde nicht rechtzeitig geladen. Prüfe deine Verbindung und lade neu.'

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
  await expect(page.locator('#boot-title')).toBeHidden()
  await expect(page.locator('.setup-view')).toHaveCount(0)

  // The first render replaces the shell completely – no duplicated content.
  await expect(page.locator('.setup-view')).toBeVisible({ timeout: 15000 })
  await expect(page.locator('#boot')).toHaveCount(0)
})

test('the watchdog explains a start that never happens and offers a reload', async ({ page }) => {
  await page.clock.install()
  // The app module never runs; only the classic boot.js watchdog is alive.
  await page.route(APP_ASSETS, (route) => route.abort())

  await page.goto('/', { waitUntil: 'load' })
  await expect(page.locator('#boot-text')).toHaveText(BOOT_TEXT)

  await page.clock.fastForward(10_100)

  // A full failure surface, not a single status line: heading, cause, details
  // and the action.
  await expect(page.locator('#boot')).toHaveClass(/boot-failed/)
  await expect(page.locator('#boot-title')).toHaveText('Die App konnte nicht geladen werden.')
  await expect(page.locator('#boot-text')).toHaveText(BOOT_CAUSE)
  await expect(page.locator('#boot-details summary')).toHaveText('Details')
  await expect(page.locator('#boot-details-text')).toContainText('Verbindung: online')
  await expect(page.getByRole('button', { name: 'Erneut laden' })).toBeVisible()
})

test('a rejected initApp renders the styled start error surface', async ({ page }) => {
  // Without IndexedDB the very first data load rejects; main.js must explain
  // it in German instead of leaving a loading line or showing raw markup.
  await page.addInitScript(() => {
    Object.defineProperty(window, 'indexedDB', { value: undefined, configurable: true })
  })

  await page.goto('/')

  const error = page.locator('section.boot-error')
  await expect(error).toBeVisible()
  await expect(error.locator('h1')).toHaveText('Die App konnte nicht gestartet werden.')
  await expect(error.locator('.boot-error-message')).toHaveText(
    'Der Speicher der App ist nicht verfügbar.'
  )
  await expect(error.locator('.boot-error-hint')).toContainText('Privatmodus')
  await expect(error.getByRole('button', { name: 'Erneut laden' })).toBeVisible()

  // The failure stays a text node (escape-untrusted-strings), and the boot
  // shell is gone – no permanent loading state.
  const detailsText = error.locator('.boot-error-details-text')
  await expect(detailsText).not.toBeEmpty()
  expect(await detailsText.innerHTML()).not.toContain('<')
  await expect(page.locator('#boot')).toHaveCount(0)
})

test('the status line ends its preparation instead of claiming it forever', async ({ page }) => {
  // A rejected registration is the honest failure case: without a worker the
  // app cannot become offline-ready, so it must say so and offer a retry.
  // The request is blocked at the context: page.route does not see the
  // browser's worker-script fetch.
  await page.context().route('**/sw.js', (route) => route.abort())

  await page.goto('/')
  await expect(page.locator('.setup-view')).toBeVisible()

  await expect(page.locator('.status-bar')).toHaveClass(/failed/)
  await expect(page.locator('.status-bar-text')).toHaveText(
    'Offline-Modus konnte nicht eingerichtet werden.'
  )
  await expect(page.locator('.status-bar')).not.toContainText('Wird vorbereitet')
  await expect(page.getByRole('button', { name: 'Erneut versuchen' })).toBeVisible()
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
