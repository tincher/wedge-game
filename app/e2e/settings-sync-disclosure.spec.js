import { test, expect } from './helpers/lang.js'
import {
  openSettings,
  openSync,
  addClub,
  expandSyncAdvanced,
  readSettings,
  readStore,
  writeSettings,
} from './helpers/settings.js'
import {
  ACCOUNT_EMAIL,
  SERVER_URL,
  mockAuthMode,
  mockAuthServer,
  expectSignedIn,
} from './helpers/accountMocks.js'

/**
 * Settings sync disclosure and guided flow (Change 3,
 * `settings-sync-disclosure`):
 * - compact sync-off card with a closed "Erweitert" disclosure,
 * - discovery while off without visible credentials, revealed on toggle,
 * - ordered steps that follow the discovered auth mode,
 * - one primary action at a time and a dirty-only sticky save bar,
 * - hidden invalid retention expanding and focusing the error,
 * - deterministic focus after code request / sign-out warning,
 * - a manual sync failure banner in view and focused, dismiss back to trigger.
 */

test.use({ viewport: { width: 390, height: 844 } })

async function writeStoredSync(page, overrides = {}) {
  await page.goto('/')
  await expect(page.locator('.setup-view')).toBeVisible()
  await writeSettings(page, {
    serverUrl: SERVER_URL,
    authMode: 'single',
    syncEnabled: true,
    syncSecret: 'secret',
    ...overrides,
  })
  await page.reload()
  await expect(page.locator('.setup-view')).toBeVisible()
}

async function visiblePrimaryActions(page) {
  return page.evaluate(() =>
    [...document.querySelectorAll('.btn-primary')]
      .filter((el) => {
        const rect = el.getBoundingClientRect()
        const style = getComputedStyle(el)
        return (
          rect.width > 0 &&
          rect.height > 0 &&
          style.display !== 'none' &&
          style.visibility !== 'hidden'
        )
      })
      .map((el) => el.id)
  )
}

async function actionButtonMetrics(page) {
  return page.locator('.sync-actions .btn:visible').evaluateAll((els) =>
    els.map((el) => {
      const rect = el.getBoundingClientRect()
      const style = getComputedStyle(el)
      const range = document.createRange()
      range.selectNodeContents(el)
      const lineTops = new Set(
        [...range.getClientRects()].map((r) => Math.round(r.top))
      )
      const parentRect = el.parentElement.getBoundingClientRect()
      return {
        id: el.id,
        height: rect.height,
        top: rect.top,
        width: rect.width,
        parentWidth: parentRect.width,
        whiteSpace: style.whiteSpace,
        lineCount: lineTops.size,
      }
    })
  )
}

test('default sync-off screen is compact and expands the advanced disclosure', async ({
  page,
}) => {
  await mockAuthMode(page, 'single')
  await openSettings(page)
  await openSync(page)

  const before = await readSettings(page)

  // Compact start state: toggle, hint, status line, server URL, closed
  // disclosure. No credentials, actions, iOS warning or save bar.
  await expect(page.locator('#settings-sync-enabled')).toBeVisible()
  await expect(page.locator('#sync-status')).toBeVisible()
  await expect(page.locator('#settings-server')).toBeVisible()
  const disclosure = page.locator('#sync-advanced-toggle')
  await expect(disclosure).toBeVisible()
  await expect(disclosure).toHaveText('Erweitert')
  await expect(disclosure).toHaveAttribute('aria-expanded', 'false')
  await expect(disclosure).toHaveAttribute('aria-controls', 'sync-advanced')
  expect((await disclosure.boundingBox()).height).toBeGreaterThanOrEqual(44)

  for (const selector of [
    '#sync-credentials',
    '#test-connection',
    '#sync-now',
    '.ios-warning',
    '#sync-save-bar',
    '#save-sync',
    '#sync-advanced',
    '#settings-storage-mode',
    '#settings-retention-days',
  ]) {
    await expect(page.locator(selector), selector).toBeHidden()
  }

  // Expanding reveals storage mode and retention, focuses storage mode.
  await disclosure.click()
  await expect(disclosure).toHaveAttribute('aria-expanded', 'true')
  await expect(page.locator('#sync-advanced')).toBeVisible()
  await expect(page.locator('#settings-storage-mode')).toBeVisible()
  await expect(page.locator('#settings-retention-days')).toBeVisible()
  await expect(page.locator('#settings-storage-mode')).toHaveValue(before.storageMode)
  await expect(page.locator('#settings-retention-days')).toHaveValue(String(before.retentionDays))
  expect(await page.evaluate(() => document.activeElement?.id)).toBe('settings-storage-mode')

  // Collapsing hides the panel again without saving or losing the values.
  await page.fill('#settings-retention-days', '45')
  await disclosure.click()
  await expect(disclosure).toHaveAttribute('aria-expanded', 'false')
  await expect(page.locator('#sync-advanced')).toBeHidden()
  await disclosure.click()
  await expect(page.locator('#settings-retention-days')).toHaveValue('45')
  const after = await readSettings(page)
  expect(after.retentionDays).toBe(before.retentionDays)
  expect(after.syncEnabled).toBe(false)
})

test('typed URL while sync is off probes once without showing credentials and reveals the mode on toggle', async ({
  page,
}) => {
  const requests = await mockAuthServer(page, { authMode: 'multi' })
  await openSettings(page)
  await openSync(page)

  const before = await readSettings(page)
  await page.fill('#settings-server', SERVER_URL)
  await page.evaluate(() => {
    window.__serverNode = document.querySelector('#settings-server')
  })

  await expect.poll(() => requests.mode.length, { timeout: 5000 }).toBe(1)
  await expect(page.locator('#sync-credentials')).toHaveAttribute('data-auth-mode', 'multi')
  await expect(page.locator('#sync-credentials')).toBeHidden()
  expect(requests.magicLink).toHaveLength(0)
  expect(requests.sync).toHaveLength(0)
  expect(requests.data).toHaveLength(0)

  const retained = await page.evaluate(() => ({
    value: document.querySelector('#settings-server').value,
    sameNode: document.querySelector('#settings-server') === window.__serverNode,
    focused: document.activeElement?.id === 'settings-server',
  }))
  expect(retained.value).toBe(SERVER_URL)
  expect(retained.sameNode).toBe(true)
  expect(retained.focused).toBe(true)

  const unsaved = await readSettings(page)
  expect(unsaved.serverUrl).toBe(before.serverUrl)
  expect(unsaved.authMode).toBe(before.authMode)
  expect(unsaved.syncEnabled).toBe(false)

  // Switching sync on without saving reveals the already-discovered flow – no
  // second mode probe, no secret/save needed before the answer.
  await page.check('#settings-sync-enabled')
  await expect(page.locator('#sync-credentials')).toBeVisible()
  await expect(page.locator('#sync-credentials')).toHaveAttribute('data-auth-mode', 'multi')
  await expect(page.locator('#auth-passkey-signin')).toBeVisible()
  await expect(page.locator('#settings-sync-secret')).toHaveCount(0)
  await expect(page.locator('#test-connection')).toBeHidden()
  await expect(page.locator('#sync-now')).toBeHidden()
  expect(requests.mode).toHaveLength(1)
  expect(await page.evaluate(() => document.querySelector('#settings-server') === window.__serverNode)).toBe(
    true
  )
  await expect(page.locator('#settings-server')).toHaveValue(SERVER_URL)

  const afterToggle = await readSettings(page)
  expect(afterToggle.syncEnabled).toBe(false)
  expect(afterToggle.serverUrl).toBe(before.serverUrl)
})

test('unknown mode shows only the neutral mode status with inline retry and no final actions', async ({
  page,
}) => {
  await page.route('**/api/auth/mode', (route) => route.abort('failed'))
  await openSettings(page)
  await openSync(page)
  await page.check('#settings-sync-enabled')

  await expect(page.locator('#auth-mode-status')).toContainText('nicht erreichbar')
  const retry = page.locator('#auth-mode-retry')
  await expect(retry).toBeVisible()
  const sameBlock = await page.evaluate(() => {
    const status = document.querySelector('#auth-mode-status')
    const button = document.querySelector('#auth-mode-retry')
    return {
      sameContainer: status?.parentElement === button?.parentElement,
      containerClass: status?.parentElement?.className ?? '',
      inActionsRow: Boolean(button?.closest('.sync-actions')),
    }
  })
  expect(sameBlock.sameContainer).toBe(true)
  expect(sameBlock.containerClass).toContain('sync-mode-status')
  expect(sameBlock.inActionsRow).toBe(false)

  await expect(page.locator('#settings-sync-secret')).toHaveCount(0)
  await expect(page.locator('#settings-auth-email')).toHaveCount(0)
  await expect(page.locator('#test-connection')).toBeHidden()
  await expect(page.locator('#sync-now')).toBeHidden()
  await expect(page.locator('.error-banner')).toHaveCount(0)
})

test('single mode reveals the secret and final actions with single-line thumb-sized buttons', async ({
  page,
}) => {
  await mockAuthMode(page, 'single')
  await openSettings(page)
  await openSync(page)
  await page.check('#settings-sync-enabled')

  await expect(page.locator('#settings-sync-secret')).toBeVisible()
  await expect(page.locator('#test-connection')).toBeVisible()
  await expect(page.locator('#sync-now')).toBeVisible()
  await expect(page.locator('#auth-send-link')).toHaveCount(0)
  await expect(page.locator('#auth-sign-out')).toHaveCount(0)
  await expect(page.locator('#sync-step-actions')).toBeVisible()

  const metrics = await actionButtonMetrics(page)
  expect(metrics.length).toBeGreaterThanOrEqual(2)
  for (const metric of metrics) {
    expect(metric.height, `${metric.id}: hit height`).toBeGreaterThanOrEqual(44)
    expect(metric.whiteSpace, `${metric.id}: nowrap`).toBe('nowrap')
    expect(metric.lineCount, `${metric.id}: one line`).toBe(1)
    expect(metric.width, `${metric.id}: full width`).toBeGreaterThanOrEqual(
      metric.parentWidth - 1
    )
  }
  expect(metrics[0].top).not.toBe(metrics[1].top)
})

test('multi signed-out hides final actions until sign-in, then reveals them without a secret', async ({
  page,
}) => {
  await mockAuthServer(page, { authMode: 'multi' })
  await writeStoredSync(page, { authMode: 'multi' })
  await openSettings(page)
  await openSync(page)

  await expect(page.locator('#sync-credentials')).toHaveAttribute('data-auth-mode', 'multi')
  await expect(page.locator('#auth-passkey-signin')).toBeVisible()
  await expect(page.locator('#settings-auth-email')).toBeVisible()
  await expect(page.locator('#settings-sync-secret')).toHaveCount(0)
  await expect(page.locator('#test-connection')).toBeHidden()
  await expect(page.locator('#sync-now')).toBeHidden()

  await page.fill('#settings-auth-email', ACCOUNT_EMAIL)
  await page.click('#auth-send-link')
  const code = page.locator('#settings-auth-code')
  await expect(code).toBeVisible()
  await code.fill('K7MQ-2XPD')
  await page.click('#auth-verify-code')
  await expectSignedIn(page)

  await expect(page.locator('#test-connection')).toBeVisible()
  await expect(page.locator('#sync-now')).toBeVisible()
  await expect(page.locator('#settings-sync-secret')).toHaveCount(0)
  await expect(page.locator('#sync-step-actions')).toBeVisible()
})

test('dirty form makes the sticky save the sole primary action and confirms in place', async ({
  page,
}) => {
  await mockAuthMode(page, 'single')
  await openSettings(page)
  await openSync(page)

  const save = page.locator('#save-sync')
  const bar = page.locator('#sync-save-bar')
  const saved = page.locator('#sync-saved')

  // Clean start: no visible save action, no sticky bar, empty live line.
  await expect(save).toBeHidden()
  await expect(bar).toBeHidden()
  await expect(saved).toHaveText('')
  expect(await bar.evaluate((el) => getComputedStyle(el).position)).not.toBe('sticky')

  // Dirty: the save button is the sole visible primary in a sticky bar in view.
  await page.check('#settings-sync-enabled')
  await expect(saved).toHaveText('Ungespeicherte Änderungen')
  await expect(save).toBeVisible()
  await expect(save).toHaveClass(/\bbtn-primary\b/)
  expect(await visiblePrimaryActions(page)).toEqual(['save-sync'])
  expect(await bar.evaluate((el) => getComputedStyle(el).position)).toBe('sticky')
  const saveBox = await save.boundingBox()
  expect(saveBox.height).toBeGreaterThanOrEqual(44)
  expect(saveBox.y + saveBox.height).toBeLessThanOrEqual(844)

  await page.click('#save-sync')
  await expect(saved).toHaveText('Gespeichert')
  expect(await page.evaluate(() => document.activeElement?.id)).toBe('sync-saved')
  await expect(save).toBeHidden()
  expect(await bar.evaluate((el) => getComputedStyle(el).position)).not.toBe('sticky')
  await expect
    .poll(async () => (await readSettings(page)).syncEnabled)
    .toBe(true)
})

test('clean multi code entry makes verify the sole primary and passkey secondary', async ({
  page,
}) => {
  await mockAuthServer(page, { authMode: 'multi' })
  await writeStoredSync(page, { authMode: 'multi' })
  await openSettings(page)
  await openSync(page)

  await page.fill('#settings-auth-email', ACCOUNT_EMAIL)
  await page.click('#auth-send-link')
  await expect(page.locator('#settings-auth-code')).toBeVisible()

  const verify = page.locator('#auth-verify-code')
  const passkey = page.locator('#auth-passkey-signin')
  const resend = page.locator('#auth-send-link')
  await expect(verify).toHaveClass(/\bbtn-primary\b/)
  await expect(passkey).toHaveClass(/\bbtn-secondary\b/)
  await expect(passkey).not.toHaveClass(/\bbtn-primary\b/)
  await expect(resend).toHaveClass(/\bbtn-secondary\b/)
  expect(await visiblePrimaryActions(page)).toEqual(['auth-verify-code'])
})

test('hidden invalid retention expands the disclosure and focuses the error without saving', async ({
  page,
}) => {
  await mockAuthMode(page, 'single')
  await openSettings(page)
  await openSync(page)
  const before = await readSettings(page)

  await expandSyncAdvanced(page)
  await page.fill('#settings-retention-days', '')
  await page.click('#sync-advanced-toggle')
  await expect(page.locator('#sync-advanced')).toBeHidden()

  await page.click('#save-sync')
  await expect(page.locator('#sync-advanced-toggle')).toHaveAttribute('aria-expanded', 'true')
  await expect(page.locator('#sync-advanced')).toBeVisible()
  await expect(page.locator('#settings-retention-error')).toBeVisible()
  const retention = page.locator('#settings-retention-days')
  await expect(retention).toHaveAttribute('aria-invalid', 'true')
  await expect(retention).toBeFocused()

  const after = await readSettings(page)
  expect(after.retentionDays).toBe(before.retentionDays)
  expect(after.serverUrl).toBe(before.serverUrl)
  expect(after.syncEnabled).toBe(before.syncEnabled)
})

test('successful code request focuses the code field and sign-out warning takes focus and priority', async ({
  page,
}) => {
  await mockAuthServer(page, { authMode: 'multi' })
  await writeStoredSync(page, { authMode: 'multi' })
  await openSettings(page)
  await openSync(page)

  await page.fill('#settings-auth-email', ACCOUNT_EMAIL)
  await page.click('#auth-send-link')
  await expect(page.locator('#settings-auth-code')).toBeVisible()
  await expect(page.locator('#settings-auth-code')).toBeFocused()

  await page.fill('#settings-auth-code', 'K7MQ-2XPD')
  await page.click('#auth-verify-code')
  await expectSignedIn(page)

  // A pending club gives the sign-out warning its pending sentence.
  await addClub(page, { name: 'SW', min: '60', max: '110' })
  await openSync(page)

  await page.click('#auth-sign-out')
  const warning = page.locator('#auth-signout-warning')
  await expect(warning).toBeVisible()
  await expect(warning).toHaveAttribute('role', 'alert')
  await expect(warning).toHaveAttribute('tabindex', '-1')
  await expect(warning).toBeFocused()
  await expect(warning).toContainText('nicht auf dem Server')
  await expect(page.locator('#auth-signout-confirm')).toHaveClass(/\bbtn-danger\b/)
  await expect(page.locator('#auth-signout-confirm')).toHaveText('Abmelden und lokal löschen')
  await expect(page.locator('#auth-passkey-offer')).toHaveCount(0)
  await expect(page.locator('#auth-add-passkey')).toHaveCount(0)
  await expect(page.locator('#auth-sign-out')).toHaveCount(0)
  await expect(page.locator('#sync-save-bar')).toBeHidden()
  expect(await visiblePrimaryActions(page)).toEqual([])

  await page.click('#auth-signout-cancel')
  await expect(warning).toBeHidden()
  await expect(page.locator('#auth-sign-out')).toBeVisible()
  await expect(page.locator('#auth-sign-out')).toBeFocused()
  expect(await readStore(page, 'clubs')).toHaveLength(1)
})

test('failed manual sync shows a focused banner in view; retry refocuses and dismiss returns to the trigger', async ({
  page,
}) => {
  const requests = await mockAuthServer(page, { authMode: 'single' })
  await page.unroute('**/api/sync')
  await page.route('**/api/sync', (route) =>
    route.fulfill({
      status: 401,
      contentType: 'application/json',
      body: '{"detail":"rejected"}',
    })
  )
  await writeStoredSync(page, { authMode: 'single' })
  await openSettings(page)
  await openSync(page)

  await expect(page.locator('#sync-now')).toBeVisible()
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
  await page.click('#sync-now')

  const banner = page.locator('.error-banner-sync')
  await expect(banner).toBeVisible()
  await expect(banner).toHaveAttribute('role', 'alert')
  await expect(banner).toHaveAttribute('tabindex', '-1')
  await expect(banner).toBeFocused()
  const message = banner.locator('.error-banner-message')
  await expect(message).toHaveText('Sync refused: check server URL and secret. Data stays local.')
  await expect(banner.locator('#error-banner-retry')).toBeVisible()
  await expect(banner.locator('#error-banner-retry')).toHaveText('Erneut synchronisieren')
  await expect(banner.locator('#error-banner-dismiss')).toBeVisible()
  await expect(banner.locator('#error-banner-dismiss')).toHaveText('Schließen')

  const firstBox = await banner.boundingBox()
  expect(firstBox.x).toBeGreaterThanOrEqual(0)
  expect(firstBox.y).toBeGreaterThanOrEqual(0)
  expect(firstBox.x + firstBox.width).toBeLessThanOrEqual(390)
  expect(firstBox.y + firstBox.height).toBeLessThanOrEqual(844)
  expect(requests.sync).toHaveLength(0)

  const firstBannerHandle = await banner.elementHandle()
  await page.click('#error-banner-retry')
  await expect(banner).toBeVisible()
  await expect(banner).toBeFocused()
  const secondBannerHandle = await banner.elementHandle()
  expect(await secondBannerHandle.evaluate((el) => el === el)).toBe(true)
  expect(
    await page.evaluate((el) => el.isConnected, firstBannerHandle)
  ).toBe(false)

  await page.click('#error-banner-dismiss')
  await expect(page.locator('.error-banner-sync')).toHaveCount(0)
  await expect(page.locator('#sync-now')).toBeFocused()
  expect(await readStore(page, 'shots')).toHaveLength(0)
})
