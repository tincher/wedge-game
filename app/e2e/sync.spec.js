import { test, expect } from './helpers/lang.js'
import { installVoiceMocks, openSettings, addClub, startSession, openSync } from './helpers/voiceMocks.js'
import { expandSyncAdvanced } from './helpers/settings.js'

const SERVER_URL = 'https://sync.example.test'
const SECRET = 's3cret'

async function readStore(page, storeName) {
  return page.evaluate(
    (name) =>
      new Promise((resolve, reject) => {
        const request = indexedDB.open('wedge-game')
        request.onerror = () => reject(request.error)
        request.onsuccess = () => {
          const db = request.result
          const all = db.transaction(name, 'readonly').objectStore(name).getAll()
          all.onsuccess = () => resolve(all.result)
          all.onerror = () => reject(all.error)
        }
      }),
    storeName
  )
}

/**
 * Mocks the sync server. `requests` records every POST /api/sync so tests can
 * assert the batch, headers and count. Health answers {"status":"ok"} unless
 * `health` is set to 'down'.
 */
async function mockSyncServer(page, { syncStatus = 200, health = 'ok' } = {}) {
  const requests = []

  await page.route('**/api/health', async (route) => {
    if (health === 'down') {
      await route.abort('failed')
      return
    }
    await route.fulfill({ status: 200, contentType: 'application/json', body: '{"status":"ok"}' })
  })

  await page.route('**/api/sync', async (route) => {
    const request = route.request()
    const body = request.postDataJSON()
    requests.push({ headers: request.headers(), body })

    if (syncStatus !== 200) {
      await route.fulfill({
        status: syncStatus,
        contentType: 'application/json',
        body: '{"detail":"rejected"}',
      })
      return
    }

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

async function enableSync(
  page,
  { url = SERVER_URL, secret = SECRET, storageMode = 'local-first', retentionDays = 30 } = {}
) {
  await openSync(page)
  await page.check('#settings-sync-enabled')
  await page.fill('#settings-server', url)
  await expect(page.locator('#settings-sync-secret')).toBeVisible()
  await page.fill('#settings-sync-secret', secret)
  await expandSyncAdvanced(page)
  await page.selectOption('#settings-storage-mode', storageMode)
  await page.fill('#settings-retention-days', String(retentionDays))
  await expect(page.locator('#save-sync')).toBeVisible()
  await page.click('#save-sync')
  await expect(page.locator('#config-back')).toBeVisible()
  await expect(page.locator('#settings-sync-enabled')).toBeChecked()
  // The click only triggers an async save + render; wait until the settings are
  // actually persisted so a following reload cannot race the IndexedDB write.
  await expect.poll(async () => (await readStore(page, 'settings'))[0]?.syncEnabled).toBe(true)
  await expect.poll(async () => (await readStore(page, 'settings'))[0]?.serverUrl).toBe(url)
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

// The restore pull (`pull-restore-sync`) is covered by `restore.spec.js`. Here
// it only has to stay out of the way: a successful connection test and the
// manual "Jetzt synchronisieren" pull before pushing, so these specs answer the
// snapshot endpoint and the auth-mode discovery with an empty, single-mode
// answer instead of letting a request leave the browser.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/auth/mode', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: '{"authMode":"single"}',
    })
  )
  await page.route('**/api/data', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: '{"clubs":[],"sessions":[],"shots":[]}',
    })
  )
})

test('auto-sync at session end sends bearer batch and keeps acked records (Keep-and-Mark)', async ({ page }) => {
  await installVoiceMocks(page)
  const requests = await mockSyncServer(page)

  await openSettings(page)
  await addClub(page)
  await enableSync(page)

  await startSession(page)
  await enterShot(page, 76)
  await enterShot(page, 74)
  await endSession(page)

  await expect.poll(() => requests.length, { timeout: 10000 }).toBe(1)
  const { headers, body } = requests[0]
  expect(headers.authorization).toBe(`Bearer ${SECRET}`)
  expect(body.clubs).toHaveLength(1)
  expect(body.sessions).toHaveLength(1)
  expect(body.sessions[0]).toMatchObject({
    toleranceMode: 'absolute',
    toleranceUnit: 'yd',
  })
  expect(body.shots).toHaveLength(2)

  // Keep-and-Mark: everything stays in IndexedDB, only the status changes.
  const shots = await readStore(page, 'shots')
  expect(shots).toHaveLength(2)
  expect(shots.every((shot) => shot.syncStatus === 'synced')).toBe(true)
  const sessions = await readStore(page, 'sessions')
  expect(sessions).toHaveLength(1)
  expect(sessions[0].syncStatus).toBe('synced')

  // History remains visible and the status shows the successful sync.
  await page.click('#open-config')
  await openSync(page)
  await expect(page.locator('#sync-status')).toContainText('Ausstehend: 0')
  await expect(page.locator('#sync-status')).toContainText('Letzter Sync')
  await expect(page.locator('#sync-status')).toContainText('Datensätze')
})

test('no sync when disabled and shots stay pending', async ({ page }) => {
  await installVoiceMocks(page)
  const requests = await mockSyncServer(page)

  await openSettings(page)
  await addClub(page)
  await startSession(page)
  await enterShot(page, 80)
  await endSession(page)

  await page.waitForTimeout(500)
  expect(requests).toHaveLength(0)
  const shots = await readStore(page, 'shots')
  expect(shots).toHaveLength(1)
  expect(shots[0].syncStatus).toBe('pending')
})

test('no sync while offline and shots stay pending', async ({ page }) => {
  await installVoiceMocks(page)
  const requests = await mockSyncServer(page)

  await openSettings(page)
  await addClub(page)
  await enableSync(page)

  await page.context().setOffline(true)
  await startSession(page)
  await enterShot(page, 81)
  await endSession(page)
  await page.waitForTimeout(500)
  await page.context().setOffline(false)

  expect(requests).toHaveLength(0)
  const shots = await readStore(page, 'shots')
  expect(shots).toHaveLength(1)
  expect(shots[0].syncStatus).toBe('pending')
})

test('401 shows a message and leaves all data pending and visible', async ({ page }) => {
  await installVoiceMocks(page)
  const requests = await mockSyncServer(page, { syncStatus: 401 })

  await openSettings(page)
  await addClub(page)
  await enableSync(page)

  await startSession(page)
  await enterShot(page, 79)
  await endSession(page)

  await expect.poll(() => requests.length, { timeout: 10000 }).toBe(1)
  await expect(page.locator('.error-banner')).toContainText('Sync refused')
  await expect(page.locator('.error-banner')).toContainText('secret')
  await expect(page.locator('.error-banner')).toContainText('Data stays local')
  await expect(page.locator('.error-banner')).not.toContainText('401')

  const shots = await readStore(page, 'shots')
  expect(shots).toHaveLength(1)
  expect(shots[0].syncStatus).toBe('pending')

  // The summary still shows the shot (nothing was deleted).
  await expect(page.locator('.shot-actual')).toHaveCount(1)
})

test('unreachable server leaves local data unchanged', async ({ page }) => {
  await installVoiceMocks(page)
  await page.route('**/api/sync', (route) => route.abort('failed'))

  await openSettings(page)
  await addClub(page)
  await enableSync(page)

  await startSession(page)
  await enterShot(page, 77)
  await endSession(page)

  await expect(page.locator('.error-banner')).toContainText('unreachable')
  const shots = await readStore(page, 'shots')
  expect(shots).toHaveLength(1)
  expect(shots[0].syncStatus).toBe('pending')
})

test('connection test reports reachable and failure', async ({ page }) => {
  let health = 'ok'
  await page.route('**/api/health', async (route) => {
    if (health === 'down') {
      await route.abort('failed')
      return
    }
    await route.fulfill({ status: 200, contentType: 'application/json', body: '{"status":"ok"}' })
  })

  await openSettings(page)
  await openSync(page)
  await page.check('#settings-sync-enabled')
  await page.fill('#settings-server', SERVER_URL)
  await expect(page.locator('#settings-sync-secret')).toBeVisible()
  await page.fill('#settings-sync-secret', SECRET)

  await expect(page.locator('#test-connection')).toBeVisible()
  await page.click('#test-connection')
  await expect(page.locator('#sync-test-result')).toContainText('erreichbar')

  health = 'down'
  await page.click('#test-connection')
  await expect(page.locator('#sync-test-result')).toContainText('unreachable')
})

test('failed connection test keeps the typed URL and focus for a retry', async ({ page }) => {
  let health = 'down'
  await page.route('**/api/health', async (route) => {
    if (health === 'down') {
      await route.abort('failed')
      return
    }
    await route.fulfill({ status: 200, contentType: 'application/json', body: '{"status":"ok"}' })
  })

  await openSettings(page)
  await openSync(page)
  await expect(page.locator('#settings-server')).toHaveValue('https://tincher.de')
  await page.check('#settings-sync-enabled')
  await expect(page.locator('#test-connection')).toBeVisible()

  // A typo in the URL and the caret still in the field, like after editing.
  const TYPO_URL = 'https://typo.example.test'
  await page.fill('#settings-server', TYPO_URL)
  await page.focus('#settings-server')
  await page.evaluate(() => {
    window.__serverInputNode = document.querySelector('#settings-server')
    // Programmatic click keeps the focus in the input (a real tap would move
    // it to the button); this is the state the user is in while typing.
    document.querySelector('#test-connection').click()
  })

  await expect(page.locator('#sync-test-result')).toContainText('unreachable')
  const failed = await page.evaluate(() => ({
    value: document.querySelector('#settings-server').value,
    sameNode: document.querySelector('#settings-server') === window.__serverInputNode,
    focused: document.activeElement?.id === 'settings-server',
  }))
  // The draft survives the failing test: same node, same value, same focus.
  expect(failed.value).toBe(TYPO_URL)
  expect(failed.sameNode).toBe(true)
  expect(failed.focused).toBe(true)
  // A failed test never persists anything.
  const settingsAfterFailure = await readStore(page, 'settings')
  expect(settingsAfterFailure[0].serverUrl).toBe('https://tincher.de')

  // Fix the typo and retry without re-entering the whole form.
  health = 'ok'
  await page.fill('#settings-server', SERVER_URL)
  await page.focus('#settings-server')
  await page.evaluate(() => document.querySelector('#test-connection').click())
  await expect(page.locator('#sync-test-result')).toContainText('erreichbar')
  await expect(page.locator('#settings-server')).toHaveValue(SERVER_URL)

  // Persisting stays an explicit save (no auto-save on a successful test).
  await page.click('#save-sync')
  await expect
    .poll(async () => (await readStore(page, 'settings'))[0].serverUrl)
    .toBe(SERVER_URL)
  await page.reload()
  // Reload restores the screen from the URL (#/einstellungen/sync); openSync
  // only navigates when the settings are not already on that screen.
  await openSync(page)
  await expect(page.locator('#settings-server')).toHaveValue(SERVER_URL)
})

test('the first connection test on a freshly opened settings view keeps the typed URL', async ({ page }) => {
  // Device-realistic order: open settings, type a URL, tap the test button with
  // a real click – nothing was tested before in this view. This documents the
  // whole first-test flow on the device (draft, node identity, retry, save).
  let health = 'down'
  await page.route('**/api/health', async (route) => {
    if (health === 'down') {
      await route.abort('failed')
      return
    }
    await route.fulfill({ status: 200, contentType: 'application/json', body: '{"status":"ok"}' })
  })

  await openSettings(page)
  await openSync(page)
  await expect(page.locator('#settings-server')).toHaveValue('https://tincher.de')
  await page.check('#settings-sync-enabled')
  await expect(page.locator('#test-connection')).toBeVisible()

  const TYPO_URL = 'https://typo.example.test'
  await page.fill('#settings-server', TYPO_URL)
  await page.evaluate(() => {
    window.__serverInputNode = document.querySelector('#settings-server')
  })

  // A real click (not a synthetic one from inside the page).
  await page.click('#test-connection')
  await expect(page.locator('#sync-test-result')).toContainText('unreachable')

  const after = await page.evaluate(() => ({
    value: document.querySelector('#settings-server').value,
    sameNode: document.querySelector('#settings-server') === window.__serverInputNode,
  }))
  // No re-render at all: the exact node the user typed into keeps the draft.
  expect(after.value).toBe(TYPO_URL)
  expect(after.sameNode).toBe(true)

  // The retry saves the corrected value.
  health = 'ok'
  await page.fill('#settings-server', SERVER_URL)
  await page.click('#test-connection')
  await expect(page.locator('#sync-test-result')).toContainText('erreichbar')
  await page.click('#save-sync')
  await expect
    .poll(async () => (await readStore(page, 'settings'))[0].serverUrl)
    .toBe(SERVER_URL)
})

test.describe('touch input', () => {
  test.use({ hasTouch: true })

  test('tapping the connection test with a finger keeps the typed URL', async ({ page }) => {
    await page.route('**/api/health', (route) => route.abort('failed'))

    await openSettings(page)
    await openSync(page)
    await page.check('#settings-sync-enabled')
    await expect(page.locator('#test-connection')).toBeVisible()
    const TYPO_URL = 'https://typo.example.test'
    await page.fill('#settings-server', TYPO_URL)
    await page.evaluate(() => {
      window.__serverInputNode = document.querySelector('#settings-server')
    })

    // A finger tap moves the focus to the button like on a phone.
    await page.tap('#test-connection')
    await expect(page.locator('#sync-test-result')).toContainText('unreachable')

    const after = await page.evaluate(() => ({
      value: document.querySelector('#settings-server').value,
      sameNode: document.querySelector('#settings-server') === window.__serverInputNode,
    }))
    expect(after.value).toBe(TYPO_URL)
    expect(after.sameNode).toBe(true)

    // The user can keep editing and save the corrected value.
    await page.tap('#settings-server')
    await page.fill('#settings-server', SERVER_URL)
    await page.tap('#save-sync')
    await expect
      .poll(async () => (await readStore(page, 'settings'))[0].serverUrl)
      .toBe(SERVER_URL)
  })
})

test.describe('auto-sync draft safety', () => {
  test('a finishing auto-sync keeps a settings draft typed while it was running', async ({ page }) => {
    // The device path the synthetic specs missed: the app opens with pending
    // records (sync enabled), so the auto sync starts at launch and finishes
    // *while* the user is on the settings view typing a server URL. Its
    // completion renders the view – the draft must survive that.
    await openSettings(page)
    await addClub(page)
    await enableSync(page)

    // Hold the sync request open until the draft has been typed.
    let releaseSync
    const syncGate = new Promise((resolve) => {
      releaseSync = resolve
    })
    let markSyncStarted
    const syncStarted = new Promise((resolve) => {
      markSyncStarted = resolve
    })
    await page.route('**/api/sync', async (route) => {
      markSyncStarted()
      await syncGate
      const body = route.request().postDataJSON()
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

    // App open = a fresh page load with pending data: this starts the auto sync.
    await page.reload()
    await syncStarted
    // Reload restores the sync sub-screen from the URL; the draft must be there.
    await openSync(page)
    await expect(page.locator('#settings-server')).toHaveValue(SERVER_URL)

    const TYPO_URL = 'https://typo.example.test'
    await page.fill('#settings-server', TYPO_URL)
    await page.focus('#settings-server')

    // The sync finishes now and re-renders the settings view from the stored
    // settings while the caret is still in the URL field.
    releaseSync()
    await expect(page.locator('#sync-status')).toContainText('Ausstehend: 0')
    await expect(page.locator('#sync-status')).toContainText('Datensätze')

    const after = await page.evaluate(() => ({
      value: document.querySelector('#settings-server').value,
      focused: document.activeElement?.id === 'settings-server',
    }))
    expect(after.value).toBe(TYPO_URL)
    expect(after.focused).toBe(true)

    // The draft was never persisted by the background render.
    const stored = await readStore(page, 'settings')
    expect(stored[0].serverUrl).toBe(SERVER_URL)
  })
})

test('"minimal local" removes a synced session after a successful sync', async ({ page }) => {
  await installVoiceMocks(page)
  const requests = await mockSyncServer(page)

  await openSettings(page)
  await addClub(page)
  await enableSync(page, { storageMode: 'minimal-local', retentionDays: 0 })

  await startSession(page)
  await enterShot(page, 78)
  await endSession(page)

  await expect.poll(() => requests.length, { timeout: 10000 }).toBe(1)

  // The session was synced (ACKed) and is beyond the 0-day window, so the
  // retention cleanup removes it together with its shots.
  await expect
    .poll(async () => (await readStore(page, 'sessions')).length, { timeout: 10000 })
    .toBe(0)
  await expect
    .poll(async () => (await readStore(page, 'shots')).length, { timeout: 10000 })
    .toBe(0)

  // The retention cleanup removed the session while its summary was on
  // screen; the chevron returns to the setup, the hub is one step further.
  await page.click('#stats-back')
  await expect(page.locator('.setup-view')).toBeVisible()
  await page.click('#open-sessions')
  await expect(page.locator('.empty-session')).toContainText('Noch keine Sessions')
})

test('manual "Jetzt synchronisieren" button triggers the same sync', async ({ page }) => {
  const requests = await mockSyncServer(page)

  await openSettings(page)
  await addClub(page)
  await enableSync(page)

  await page.click('#sync-now')

  await expect.poll(() => requests.length, { timeout: 10000 }).toBe(1)
  expect(requests[0].headers.authorization).toBe(`Bearer ${SECRET}`)
  expect(requests[0].body.clubs).toHaveLength(1)
  await expect(page.locator('#sync-status')).toContainText('Letzter Sync')
})
