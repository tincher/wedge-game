import { test, expect } from './helpers/lang.js'
import { installVoiceMocks, startSession } from './helpers/voiceMocks.js'
import { openSettings, addClub, openSync, readSettings, readStore, expandSyncAdvanced } from './helpers/settings.js'

// Browser regression for the startup failure grammar (app-startup capability):
// - the three German start error classes and their details disclosure,
// - the boot watchdog as a full, thumb-reachable failure surface with
//   escalation and a safe-area-aware action,
// - the time-boxed "Wird vorbereitet …" status with its retry,
// - the calm sync hint (grid, role, dismiss, retry) and the danger surface
//   that stays reserved for data errors,
// - stable live regions across renders and screen changes.
//
// No microphone, TTS or ASR model is used except in the sync flow, which needs
// a real session (installVoiceMocks). page.clock makes the 10 s watchdog and
// the 15 s status deadline deterministic.

const SERVER_URL = 'https://sync.example.test'
const SECRET = 's3cret'

// Error and diagnostic copy is English in the German UI (user rule).
const STORAGE_CAUSE = "The app's storage is not available."
const STORAGE_HINT = 'Leave private mode or free up storage, then reload the app.'
const QUOTA_CAUSE = 'The device storage is full.'
const QUOTA_HINT = 'Free up storage and reload the app.'
const BOOT_CAUSE = 'The app did not load in time. Check your connection and reload.'
const ESCALATED_CAUSE =
  'The app still did not load after reloading. Open it with an internet connection so it can cache itself, then reload.'
const SYNC_MESSAGE = 'Sync refused: check server URL and secret. Data stays local.'
const DANGER_RGB = 'rgb(220, 38, 38)'

const SAFE_AREA_STYLE = ':root { --safe-bottom: 34px !important; }'

/** Blocks the app module so only the classic boot watchdog stays alive. */
async function blockAppBundle(page) {
  await page.route('**/assets/*.js', (route) => route.abort())
}

async function mockSyncServer(page, { syncStatus = 401 } = {}) {
  const requests = []

  await page.route('**/api/health', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: '{"status":"ok"}' })
  )

  // Restore pull (`pull-restore-sync`): the manual "Jetzt synchronisieren"
  // reads the snapshot first. These specs are about the push error surface, so
  // an empty snapshot keeps the POST /api/sync the subject of the test.
  await page.route('**/api/auth/mode', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: '{"authMode":"single"}' })
  )
  await page.route('**/api/data', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: '{"clubs":[],"sessions":[],"shots":[]}',
    })
  )

  await page.route('**/api/sync', async (route) => {
    const request = route.request()
    requests.push({
      headers: request.headers(),
      body: request.postDataJSON(),
    })
    if (syncStatus !== 200) {
      await route.fulfill({
        status: syncStatus,
        contentType: 'application/json',
        body: '{"detail":"rejected"}',
      })
      return
    }
    const body = request.postDataJSON()
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        ackedClubIds: body.clubs.map((club) => club.id),
        ackedSessionIds: body.sessions.map((session) => session.id),
        ackedShotIds: body.shots.map((shot) => shot.id),
      }),
    })
  })

  return requests
}

async function enableSync(page) {
  await openSync(page)
  await page.check('#settings-sync-enabled')
  await page.fill('#settings-server', SERVER_URL)
  await expect(page.locator('#settings-sync-secret')).toBeVisible()
  await page.fill('#settings-sync-secret', SECRET)
  await expandSyncAdvanced(page)
  await page.selectOption('#settings-storage-mode', 'local-first')
  await page.fill('#settings-retention-days', '30')
  await expect(page.locator('#save-sync')).toBeVisible()
  await page.click('#save-sync')
  await expect(page.locator('#config-back')).toBeVisible()
  await expect(page.locator('#settings-sync-enabled')).toBeChecked()
  await expect.poll(async () => (await readSettings(page))?.syncEnabled).toBe(true)
  await expect.poll(async () => (await readSettings(page))?.serverUrl).toBe(SERVER_URL)
}

async function enterShot(page, value) {
  for (const digit of String(value)) {
    await page.click(`.numpad-key[data-key="${digit}"]`)
  }
  await page.click('#submit-input')
  await expect(page.locator('.confirm-value')).toContainText(String(value))
  await page.click('#confirm-shot')
  await expect(page.locator('.numpad')).toBeVisible({ timeout: 5000 })
}

async function endSession(page) {
  await page.click('text=Beenden')
  await expect(page.locator('h1')).toHaveText('Session-Zusammenfassung')
}

/** Relative luminance of an `rgb(...)`/`rgba(...)` colour. */
function relativeLuminance(color) {
  const channels = color
    .match(/[\d.]+/g)
    .slice(0, 3)
    .map(Number)
    .map((value) => {
      const channel = value / 255
      return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
    })
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2]
}

test.describe('start error classes', () => {
  test('names the storage class with the English copy and raw text behind the details', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, 'indexedDB', { value: undefined, configurable: true })
    })

    await page.goto('/')

    const error = page.locator('section.boot-error')
    await expect(error).toBeVisible()
    await expect(error.locator('h1')).toHaveText('The app could not be started.')
    await expect(error.locator('.boot-error-message')).toHaveText(STORAGE_CAUSE)
    await expect(error.locator('.boot-error-hint')).toHaveText(STORAGE_HINT)
    await expect(error.getByRole('button', { name: 'Erneut laden' })).toBeVisible()

    // The raw engine text is available, but only behind "Technische Details".
    const details = error.locator('details.boot-error-details')
    await expect(details.locator('summary')).toHaveText('Technische Details')
    expect(await details.getAttribute('open')).toBeNull()
    await expect(details.locator('.boot-error-details-text')).not.toBeEmpty()
    expect(await error.locator('.boot-error-details-text').innerHTML()).not.toContain('<')

    // No English engine text on the primary line.
    const cause = await error.locator('.boot-error-message').textContent()
    expect(cause).not.toContain('Cannot')
    expect(cause).not.toContain('undefined')
    expect(cause).not.toContain('open')
    await expect(page.locator('#boot')).toHaveCount(0)
  })

  test('names a full device storage as such', async ({ page }) => {
    await page.addInitScript(() => {
      IDBFactory.prototype.open = function () {
        throw new DOMException('Der Speicher ist voll.', 'QuotaExceededError')
      }
    })

    await page.goto('/')

    const error = page.locator('section.boot-error')
    await expect(error.locator('.boot-error-message')).toHaveText(QUOTA_CAUSE)
    await expect(error.locator('.boot-error-hint')).toHaveText(QUOTA_HINT)
    await expect(error.locator('details.boot-error-details')).toContainText('Der Speicher ist voll.')
  })
})

test.describe('boot watchdog surface', () => {
  test('shows a full failure surface with details instead of the loading line', async ({
    page,
  }) => {
    await page.clock.install()
    await blockAppBundle(page)

    await page.goto('/', { waitUntil: 'load' })

    await page.clock.fastForward(10_100)

    const boot = page.locator('#boot')
    await expect(boot).toHaveClass(/boot-failed/)
    await expect(page.locator('#boot-title')).toHaveText('The app could not be loaded.')
    await expect(page.locator('#boot-text')).toHaveText(BOOT_CAUSE)
    await expect(page.locator('#boot-text')).not.toHaveText('Wird geladen …')
    await expect(page.locator('#boot-details summary')).toHaveText('Details')
    await expect(page.locator('#boot-details-text')).toHaveText(
      'Connection: online · attempt: 1'
    )
    await expect(page.getByRole('button', { name: 'Erneut laden' })).toBeVisible()
  })

  test('keeps the action in the lower third at 320×568', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 })
    await page.clock.install()
    await blockAppBundle(page)

    await page.goto('/', { waitUntil: 'load' })
    await page.clock.fastForward(10_100)

    const button = page.locator('#boot-retry')
    await expect(button).toBeVisible()
    const box = await button.boundingBox()
    const viewport = page.viewportSize()
    expect(box.y).toBeGreaterThan(378)
    expect(box.y + box.height).toBeLessThanOrEqual(viewport.height)
  })

  test('escalates after a failed reload', async ({ page }) => {
    await page.clock.install()
    await blockAppBundle(page)

    await page.goto('/', { waitUntil: 'load' })
    await page.clock.fastForward(10_100)
    await expect(page.locator('#boot-text')).toHaveText(BOOT_CAUSE)

    await page.getByRole('button', { name: 'Erneut laden' }).click()

    // A fresh document starts on the loading line again; the counter survived
    // in sessionStorage.
    await expect(page.locator('#boot-title')).toBeHidden({ timeout: 10000 })
    await page.clock.fastForward(10_100)
    await expect(page.locator('#boot-text')).toHaveText(ESCALATED_CAUSE)
    await expect(page.locator('#boot-details-text')).toHaveText(
      'Connection: online · attempt: 2'
    )
    expect(await page.evaluate(() => sessionStorage.getItem('wedge.bootReloads'))).toBe('1')
  })

  test('a successful start drops the attempt counter', async ({ page }) => {
    await page.addInitScript(() => sessionStorage.setItem('wedge.bootReloads', '1'))

    await page.goto('/')
    await expect(page.locator('.setup-view')).toBeVisible()

    await expect
      .poll(() => page.evaluate(() => sessionStorage.getItem('wedge.bootReloads')))
      .toBeNull()
  })

  test('the safe area keeps both actions free at 390×844', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.clock.install()
    await blockAppBundle(page)

    await page.goto('/', { waitUntil: 'load' })
    await page.clock.fastForward(10_100)
    await page.addStyleTag({ content: SAFE_AREA_STYLE })

    const bootBox = await page.locator('#boot-retry').boundingBox()
    expect(bootBox.y + bootBox.height).toBeLessThanOrEqual(844 - 50)
  })

  test('the safe area keeps the start error action free at 390×844', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.addInitScript(() => {
      Object.defineProperty(window, 'indexedDB', { value: undefined, configurable: true })
    })

    await page.goto('/')
    await expect(page.locator('section.boot-error')).toBeVisible()
    await page.addStyleTag({ content: SAFE_AREA_STYLE })

    const retryBox = await page.locator('.boot-error-retry').boundingBox()
    expect(retryBox.y + retryBox.height).toBeLessThanOrEqual(844 - 50)
  })
})

test.describe('offline preparation status', () => {
  test('a rejected registration ends "Wird vorbereitet …"', async ({ page }) => {
    // page.route does not see the browser's worker-script fetch; the context
    // route does.
    await page.context().route('**/sw.js', (route) => route.abort())

    await page.goto('/')
    await expect(page.locator('.setup-view')).toBeVisible()

    const status = page.locator('.status-bar')
    await expect(status).toHaveClass(/failed/)
    await expect(page.locator('.status-bar-text')).toHaveText(
      'Offline mode could not be set up.'
    )
    await expect(page.locator('.status-bar-hint')).toHaveText(
      'The app keeps working, but it is not available offline.'
    )
    await expect(page.getByRole('button', { name: 'Erneut versuchen' })).toBeVisible()
    await expect(status).not.toContainText('Wird vorbereitet')
  })

  test('a hanging registration ends after 15 s', async ({ page }) => {
    await page.clock.install()
    await page.addInitScript(() => {
      navigator.serviceWorker.getRegistration = async () => undefined
    })
    // The script request never answers: no registration object is created.
    await page.context().route('**/sw.js', () => new Promise(() => {}))

    await page.goto('/')
    await expect(page.locator('.setup-view')).toBeVisible()
    await expect(page.locator('.status-bar')).toHaveClass(/pending/)

    await page.clock.fastForward(15_100)

    await expect(page.locator('.status-bar')).toHaveClass(/failed/)
    await expect(page.locator('.status-bar-text')).toHaveText(
      'Offline mode could not be set up.'
    )
  })

  test('a running installation stays in preparation', async ({ page }) => {
    await page.clock.install()
    await page.addInitScript(() => {
      navigator.serviceWorker.getRegistration = async () => ({
        installing: { state: 'installing' },
      })
    })
    await page.context().route('**/sw.js', () => new Promise(() => {}))

    await page.goto('/')
    await expect(page.locator('.setup-view')).toBeVisible()

    await page.clock.fastForward(15_100)

    await expect(page.locator('.status-bar')).toHaveClass(/pending/)
    await expect(page.locator('.status-bar-text')).toHaveText('Wird vorbereitet …')
  })

  test('retry returns to preparation and starts another registration', async ({ page }) => {
    let swRequests = 0
    await page.addInitScript(() => {
      navigator.serviceWorker.getRegistration = async () => undefined
    })
    await page.context().route('**/sw.js', (route) => {
      swRequests += 1
      // The first attempt fails fast, every retry hangs: the preparation
      // state is observable instead of racing a second rejection.
      if (swRequests === 1) {
        void route.abort()
        return new Promise(() => {})
      }
      return new Promise(() => {})
    })

    await page.goto('/')
    await expect(page.locator('.status-bar')).toHaveClass(/failed/)
    const firstAttempts = swRequests

    await page.getByRole('button', { name: 'Erneut versuchen' }).click()

    await expect(page.locator('.status-bar')).toHaveClass(/pending/)
    await expect(page.locator('.status-bar-text')).toHaveText('Wird vorbereitet …')
    await expect.poll(() => swRequests).toBeGreaterThan(firstAttempts)
  })
})

test.describe('sync hint', () => {
  test('sits in the grid, is not red, and can be closed', async ({ page }) => {
    await installVoiceMocks(page)
    const requests = await mockSyncServer(page, { syncStatus: 401 })

    await openSettings(page)
    await addClub(page)
    await enableSync(page)

    await startSession(page)
    await enterShot(page, 79)
    await endSession(page)

    await expect.poll(() => requests.length, { timeout: 10000 }).toBe(1)

    const banner = page.locator('.error-banner-sync')
    await expect(banner).toBeVisible()
    await expect(banner).toHaveAttribute('role', 'alert')
    await expect(banner.locator('.error-banner-message')).toHaveText(SYNC_MESSAGE)
    await expect(banner).not.toContainText('401')

    // 16-px grid instead of a full-bleed band.
    const box = await banner.boundingBox()
    const viewport = page.viewportSize()
    expect(box.x).toBeGreaterThanOrEqual(16)
    expect(box.x + box.width).toBeLessThanOrEqual(viewport.width - 16)

    // Neutral surface with the amber accent, not the danger band; text
    // contrast reaches AA.
    const colors = await banner.evaluate((element) => {
      const style = getComputedStyle(element)
      return { background: style.backgroundColor, color: style.color }
    })
    expect(colors.background).not.toBe(DANGER_RGB)
    const contrast =
      (Math.max(relativeLuminance(colors.background), relativeLuminance(colors.color)) + 0.05) /
      (Math.min(relativeLuminance(colors.background), relativeLuminance(colors.color)) + 0.05)
    expect(contrast).toBeGreaterThanOrEqual(4.5)

    // Closing hides only the hint; the summary and the shot stay.
    await page.click('#error-banner-dismiss')
    await expect(page.locator('.error-banner-sync')).toHaveCount(0)
    await expect(page.locator('.stats-view')).toBeVisible()
    expect(await readStore(page, 'shots')).toHaveLength(1)
  })

  test('retry sends one more sync and a new error reappears after closing', async ({ page }) => {
    await installVoiceMocks(page)
    const requests = await mockSyncServer(page, { syncStatus: 401 })

    await openSettings(page)
    await addClub(page)
    await enableSync(page)

    await startSession(page)
    await enterShot(page, 82)
    await endSession(page)

    await expect(page.locator('.error-banner-sync')).toBeVisible()
    await expect.poll(() => requests.length, { timeout: 10000 }).toBe(1)

    await page.click('#error-banner-retry')
    await expect.poll(() => requests.length, { timeout: 10000 }).toBe(2)
    expect(requests[1].headers.authorization).toBe(`Bearer ${SECRET}`)
    await expect(page.locator('.error-banner-sync')).toBeVisible()

    // Closed, then a new sync failure: the same wording appears again.
    await page.click('#error-banner-dismiss')
    await expect(page.locator('.error-banner-sync')).toHaveCount(0)

    await page.click('#open-config')
    await expect(page.locator('.settings-index-view')).toBeVisible()
    await openSync(page)
    await page.click('#sync-now')
    await expect.poll(() => requests.length, { timeout: 10000 }).toBe(3)
    await expect(page.locator('.error-banner-sync')).toBeVisible()
    await expect(page.locator('.error-banner-message')).toHaveText(SYNC_MESSAGE)
  })

  test('a data error keeps the danger surface', async ({ page }) => {
    await page.goto('/')
    await expect(page.locator('.setup-view')).toBeVisible()

    await page.evaluate(() => {
      const original = IDBObjectStore.prototype.getAll
      IDBObjectStore.prototype.getAll = function (...args) {
        if (this.name === 'sessions') throw new DOMException('Testfehler', 'UnknownError')
        return original.apply(this, args)
      }
      document.querySelector('#open-sessions').click()
    })

    const banner = page.locator('.error-banner')
    await expect(banner).toBeVisible()
    expect(await banner.evaluate((element) => getComputedStyle(element).backgroundColor)).toBe(
      DANGER_RGB
    )
    await expect(banner).not.toHaveClass(/error-banner-sync/)
  })
})

test.describe('live regions', () => {
  test('the status line stays the same node and does not re-announce', async ({ page }) => {
    await page.goto('/')
    await expect(page.locator('.setup-view')).toBeVisible()
    // Wait for the offline-ready state, so the observed window has no
    // legitimate status change left.
    await expect(page.locator('.status-bar.ready')).toBeVisible({ timeout: 20000 })

    await page.evaluate(() => {
      window.__statusNode = document.querySelector('.status-bar')
      window.__statusMutations = 0
      const text = window.__statusNode.querySelector('.status-bar-text')
      const observer = new MutationObserver(() => {
        window.__statusMutations += 1
      })
      observer.observe(text, { childList: true, characterData: true, subtree: true })
    })

    await page.getByRole('button', { name: 'Einstellungen' }).click()
    await expect(page.locator('.settings-index-view')).toBeVisible()
    await page.click('#config-back')
    await expect(page.locator('.setup-view')).toBeVisible()

    const result = await page.evaluate(() => ({
      sameNode: document.querySelector('.status-bar') === window.__statusNode,
      mutations: window.__statusMutations,
      text: document.querySelector('.status-bar-text')?.textContent,
    }))
    expect(result.sameNode).toBe(true)
    expect(result.mutations).toBe(0)
    expect(result.text).toBe('Offline-fähig')
  })

  test('the same sync error keeps one alert node across a screen change', async ({ page }) => {
    await installVoiceMocks(page)
    await mockSyncServer(page, { syncStatus: 401 })

    await openSettings(page)
    await addClub(page)
    await enableSync(page)

    await startSession(page)
    await enterShot(page, 84)
    await endSession(page)

    await expect(page.locator('.error-banner-sync')).toBeVisible()
    const before = await page.evaluate(() => {
      window.__alertNode = document.querySelector('.error-banner-sync')
      window.__alertCount = document.querySelectorAll('[role="alert"]').length
      return window.__alertCount
    })

    await page.click('#open-config')
    await expect(page.locator('.settings-index-view')).toBeVisible()
    await page.click('#config-back')
    await expect(page.locator('.stats-view')).toBeVisible()

    const after = await page.evaluate(() => ({
      sameNode: document.querySelector('.error-banner-sync') === window.__alertNode,
      alerts: document.querySelectorAll('[role="alert"]').length,
    }))
    expect(after.sameNode).toBe(true)
    expect(after.alerts).toBe(before)
    expect(after.alerts).toBe(1)
  })
})
