import { test, expect } from './helpers/lang.js'
import { openSettings, addClub, openSync } from './helpers/voiceMocks.js'
import { readSettings, readStore, writeSettings } from './helpers/settings.js'
import {
  ACCOUNT_EMAIL,
  SERVER_URL,
  SESSION_TOKEN,
  b64urlFixture,
  expectSignedIn,
  installWebAuthnMock,
  mockAuthServer,
} from './helpers/accountMocks.js'

/**
 * App half of the multi-user identity change: mode discovery, the sign-in /
 * account UI, the sign-in-code deep link at boot, the session-token sync
 * header and sign-out with the pending-data warning.
 *
 * Everything runs against a mocked server (see helpers/accountMocks.js); the
 * WebAuthn ceremony uses a `navigator.credentials` double, so no real
 * authenticator and no HTTPS relying party are needed.
 */

/**
 * Opens the app with a verify fragment as a fresh document. Navigating to the
 * same URL with only a different fragment is a same-document navigation and
 * would not run the boot handler at all.
 */
async function openWithVerifyCode(page, code) {
  await page.goto('about:blank')
  await page.goto(`/#verify=${code}`)
}

async function writeAccountSettings(page, overrides = {}) {
  await page.goto('/')
  // Wait for the first boot: it persists the detected UI language into the
  // settings record, so writing earlier would be overwritten by that boot.
  await expect(page.locator('.setup-view')).toBeVisible()
  await writeSettings(page, {
    serverUrl: SERVER_URL,
    authMode: 'multi',
    syncEnabled: true,
    ...overrides,
  })
}

test('a typed multi server switches to sign-in immediately, without a secret or a test', async ({
  page,
}) => {
  const requests = await mockAuthServer(page, { authMode: 'multi' })

  await openSettings(page)
  await openSync(page)
  // The field the user is typing into must survive the mode discovery.
  await page.fill('#settings-server', SERVER_URL)
  await page.evaluate(() => {
    window.__serverNode = document.querySelector('#settings-server')
  })

  // No connection test, no secret, no save: the public mode endpoint is enough
  // to know that a shared secret is not the credential and that an account is
  // required. While sync is off the credential surface stays hidden; switching
  // sync on reveals the already-discovered answer without a second probe.
  await expect.poll(() => requests.mode.length).toBeGreaterThanOrEqual(1)
  await expect(page.locator('#sync-credentials')).toBeHidden()
  await page.check('#settings-sync-enabled')

  // The sign-in gate appears right here, on connect.
  await expect(page.locator('#sync-credentials')).toHaveAttribute('data-auth-mode', 'multi')
  await expect(page.locator('#auth-passkey-signin')).toBeVisible()
  await expect(page.locator('#auth-passkey-signin')).toHaveText('Mit Passkey anmelden')
  await expect(page.locator('#auth-send-link')).toBeVisible()
  await expect(page.locator('#auth-send-link')).toHaveText('Code senden')
  await expect(page.locator('#settings-auth-email')).toBeVisible()
  await expect(page.locator('#settings-sync-secret')).toHaveCount(0)
  await expect.poll(() => requests.mode.length).toBeGreaterThanOrEqual(1)

  // No full render: the same URL node still holds the typed value.
  const after = await page.evaluate(() => ({
    value: document.querySelector('#settings-server').value,
    sameNode: document.querySelector('#settings-server') === window.__serverNode,
  }))
  expect(after.value).toBe(SERVER_URL)
  expect(after.sameNode).toBe(true)

  // Typing is not saving: the stored server and its mode stay as they were.
  const stored = await readSettings(page)
  expect(stored.serverUrl).toBe('https://tincher.de')
  // The neutral default: this installation never stored a mode.
  expect(stored.authMode).toBeNull()

  // The code request from the sign-in flow goes to the typed server and opens
  // the code entry below the email field.
  await page.fill('#settings-auth-email', ACCOUNT_EMAIL)
  await page.click('#auth-send-link')
  await expect(page.locator('#auth-status')).toContainText('Anmeldecode unterwegs')
  await expect(page.locator('#settings-auth-code')).toBeVisible()
  await expect(page.locator('#auth-verify-code')).toHaveText('Anmelden')
  await expect(page.locator('#auth-send-link')).toHaveText('Neuen Code senden')
  expect(requests.magicLink).toHaveLength(1)
  expect(requests.magicLink[0].body).toEqual({ email: ACCOUNT_EMAIL })
  // The account action saves the URL together with its discovered mode, so a
  // later visit (also offline) shows the sign-in flow again.
  await expect.poll(async () => (await readSettings(page)).authMode).toBe('multi')
})

test('the boot discovery gates a stored multi server behind sign-in, without a secret', async ({
  page,
}) => {
  const requests = await mockAuthServer(page, { authMode: 'multi' })

  // An existing installation that still believes its server is single.
  await page.goto('/')
  await expect(page.locator('.setup-view')).toBeVisible()
  await writeSettings(page, {
    serverUrl: SERVER_URL,
    syncEnabled: true,
    authMode: 'single',
  })

  await page.reload()
  await expect(page.locator('.setup-view')).toBeVisible()
  // Boot discovery runs without a secret and without a connection test.
  await expect.poll(async () => (await readSettings(page)).authMode).toBe('multi')
  expect(requests.mode.length).toBeGreaterThanOrEqual(1)

  await page.getByRole('button', { name: 'Einstellungen' }).click()
  await openSync(page)
  await expect(page.locator('#sync-credentials')).toHaveAttribute('data-auth-mode', 'multi')
  await expect(page.locator('#auth-send-link')).toBeVisible()
  await expect(page.locator('#settings-sync-secret')).toHaveCount(0)
})

test('saving an untouched prefilled multi URL gates immediately, without a restart', async ({
  page,
}) => {
  const requests = await mockAuthServer(page, { authMode: 'multi' })

  // A device that has the server URL stored and sync still off – the first
  // enablement. The URL is prefilled and stays untouched.
  await page.goto('/')
  await expect(page.locator('.setup-view')).toBeVisible()
  await writeSettings(page, {
    serverUrl: SERVER_URL,
    syncEnabled: false,
    authMode: 'single',
  })

  await openSettings(page)
  await openSync(page)
  await expect(page.locator('#settings-server')).toHaveValue(SERVER_URL)
  await page.check('#settings-sync-enabled')
  await page.click('#save-sync')

  // "Speichern" is the connection: the public mode probe runs, the sign-in gate
  // replaces the secret field and the connection line says so – no restart.
  await expect(page.locator('#sync-credentials')).toHaveAttribute('data-auth-mode', 'multi')
  await expect(page.locator('#auth-send-link')).toBeVisible()
  await expect(page.locator('#settings-sync-secret')).toHaveCount(0)
  await expect(page.locator('#sync-test-result')).toContainText('Anmeldung erforderlich')
  await expect.poll(async () => (await readSettings(page)).authMode).toBe('multi')
  expect(requests.mode.length).toBeGreaterThanOrEqual(1)

  // The very next push takes the account gate: no shared-secret request, no
  // misleading "check URL and secret" banner. The final actions are hidden
  // while signed out (guided flow), so trigger the same manual-sync handler
  // programmatically to prove the credential gate still holds.
  await page.evaluate(() => document.querySelector('#sync-now').click())
  await expect(page.locator('#sync-status')).toContainText('Sign-in required')
  expect(requests.sync).toHaveLength(0)
  await expect(page.locator('.error-banner')).toHaveCount(0)
})

test('an offline start stays local and probes no auth mode', async ({ page }) => {
  const requests = await mockAuthServer(page, { authMode: 'multi' })
  await page.goto('/')
  await expect(page.locator('.setup-view')).toBeVisible()
  await writeSettings(page, { serverUrl: SERVER_URL, syncEnabled: true, authMode: 'multi' })
  await page.evaluate(() => navigator.serviceWorker.ready)

  await page.context().setOffline(true)
  await page.reload()
  await expect(page.locator('.setup-view')).toBeVisible()

  // Offline is a silent no-op: no probe, local play unchanged.
  await page.waitForTimeout(500)
  expect(requests.mode).toHaveLength(0)

  // The stored mode still opens the sign-in gate; the secret never appears.
  await page.getByRole('button', { name: 'Einstellungen' }).click()
  await openSync(page)
  await expect(page.locator('#auth-send-link')).toBeVisible()
  await expect(page.locator('#settings-sync-secret')).toHaveCount(0)
  await page.context().setOffline(false)
})

test('a fresh sync screen shows neither credential until the mode is known', async ({ page }) => {
  const requests = await mockAuthServer(page, { authMode: 'multi' })

  // An installation without a configured server URL: enabling sync on the
  // fresh screen keeps the neutral status visible without probing a server.
  await page.goto('/')
  await expect(page.locator('.setup-view')).toBeVisible()
  await writeSettings(page, { serverUrl: '', authMode: null, syncEnabled: true })
  await page.reload()
  await expect(page.locator('.setup-view')).toBeVisible()

  await openSettings(page)
  await openSync(page)

  // The neutral default: no shared secret and no account flow are guessed, and
  // nothing is asked before the user acts (typing, toggling, saving).
  await expect(page.locator('#sync-credentials')).toHaveAttribute('data-auth-mode', 'unknown')
  await expect(page.locator('#settings-sync-secret')).toHaveCount(0)
  await expect(page.locator('#auth-send-link')).toHaveCount(0)
  await expect(page.locator('#auth-mode-status')).toBeVisible()
  await expect(page.locator('#auth-mode-status')).toContainText(
    'Noch unbekannt, ob dieser Server Konten nutzt'
  )
  expect(requests.mode).toHaveLength(0)
})

test('switching sync on reveals the account flow of a prefilled multi URL, without a save', async ({
  page,
}) => {
  const requests = await mockAuthServer(page, { authMode: 'multi' })

  // A device with the server URL stored, sync still off and no mode known yet.
  await page.goto('/')
  await expect(page.locator('.setup-view')).toBeVisible()
  await writeSettings(page, { serverUrl: SERVER_URL, syncEnabled: false, authMode: null })
  await page.reload()
  await expect(page.locator('.setup-view')).toBeVisible()

  await page.getByRole('button', { name: 'Einstellungen' }).click()
  await openSync(page)
  await expect(page.locator('#sync-credentials')).toHaveAttribute('data-auth-mode', 'unknown')
  await expect(page.locator('#settings-sync-secret')).toHaveCount(0)

  // "Sync aktivieren" is the explicit connect gesture: it probes the URL the
  // form already shows and opens the matching credential field – no save, no
  // reload, no restart.
  await page.check('#settings-sync-enabled')

  await expect(page.locator('#sync-credentials')).toHaveAttribute('data-auth-mode', 'multi')
  await expect(page.locator('#auth-send-link')).toBeVisible()
  await expect(page.locator('#settings-sync-secret')).toHaveCount(0)
  expect(requests.mode.length).toBeGreaterThanOrEqual(1)
  // The toggle itself still saves nothing (the discovered mode is server data).
  expect((await readSettings(page)).syncEnabled).toBe(false)
  await expect.poll(async () => (await readSettings(page)).authMode).toBe('multi')
})

test('an unreachable server leaves the credential area neutral and silent', async ({ page }) => {
  await page.route('**/api/auth/mode', (route) => route.abort('failed'))

  await page.goto('/')
  await expect(page.locator('.setup-view')).toBeVisible()
  await writeSettings(page, { serverUrl: SERVER_URL, syncEnabled: false, authMode: null })
  await page.reload()
  await expect(page.locator('.setup-view')).toBeVisible()

  await page.getByRole('button', { name: 'Einstellungen' }).click()
  await openSync(page)
  await page.check('#settings-sync-enabled')

  // No answer means no guess: neither credential appears, but the neutral line
  // says the server is unreachable and offers one retry – never an error banner.
  await expect(page.locator('#auth-mode-status')).toContainText('nicht erreichbar')
  await expect(page.locator('#auth-mode-retry')).toBeVisible()
  await expect(page.locator('#settings-sync-secret')).toHaveCount(0)
  await expect(page.locator('#auth-send-link')).toHaveCount(0)
  await expect(page.locator('.error-banner')).toHaveCount(0)
})

test('single mode keeps the shared-secret field and no account UI', async ({ page }) => {
  const requests = await mockAuthServer(page, { authMode: 'single' })

  await openSettings(page)
  await openSync(page)
  await page.fill('#settings-server', SERVER_URL)
  await page.check('#settings-sync-enabled')

  // The mode is discovered on connect (no secret) and `single` keeps the
  // shared-secret flow exactly as before.
  await expect.poll(() => requests.mode.length).toBeGreaterThanOrEqual(1)
  await expect(page.locator('#settings-sync-secret')).toBeVisible()

  await page.click('#test-connection')
  await expect(page.locator('#sync-test-result')).toContainText('erreichbar')
  await expect(page.locator('#sync-credentials')).toHaveAttribute('data-auth-mode', 'single')
  await expect(page.locator('#auth-send-link')).toHaveCount(0)
  await expect(page.locator('#auth-sign-out')).toHaveCount(0)
})

test('a sign-in-code deep link signs in at boot, once, and strips the code', async ({
  page,
}) => {
  const requests = await mockAuthServer(page, { authMode: 'multi' })
  await writeAccountSettings(page)

  await openWithVerifyCode(page, 'code-abc')

  // The app lands on the account's sync screen with the email shown.
  await expect(page.locator('.sync-view')).toBeVisible()
  await expectSignedIn(page)
  expect(requests.verify).toHaveLength(1)
  expect(requests.verify[0].body).toEqual({ code: 'code-abc' })
  expect(page.url()).not.toContain('verify=')

  // The token lives in the account store (never in the settings record).
  const account = await readStore(page, 'account')
  expect(account).toHaveLength(1)
  expect(account[0].token).toBe(SESSION_TOKEN)
  const settings = await readSettings(page)
  expect(JSON.stringify(settings)).not.toContain(SESSION_TOKEN)

  // The stripped fragment is not replayed on a reload; the stored session stays.
  await page.reload()
  await expect.poll(async () => (await readStore(page, 'account'))[0]?.token).toBe(
    SESSION_TOKEN
  )
  expect(requests.verify).toHaveLength(1)
})

test('an invalid verify code shows the English error and leaves the user signed out', async ({
  page,
}) => {
  const requests = await mockAuthServer(page, { authMode: 'multi', verifyStatus: 401 })
  await writeAccountSettings(page)

  await openWithVerifyCode(page, 'used-code')

  await expect(page.locator('.error-banner')).toContainText(
    'This sign-in code is invalid or has expired.'
  )
  expect(requests.verify).toHaveLength(1)
  expect(page.url()).not.toContain('verify=')
  expect(await readStore(page, 'account')).toHaveLength(0)

  // The sync area still offers the sign-in flow (still signed out).
  await page.getByRole('button', { name: 'Einstellungen' }).click()
  await openSync(page)
  await expect(page.locator('#auth-passkey-signin')).toBeVisible()
  await expect(page.locator('#auth-send-link')).toBeVisible()
  await expect(page.locator('#auth-account-email')).toHaveCount(0)
})

test('sync carries the account session token, never the shared secret', async ({ page }) => {
  const requests = await mockAuthServer(page, { authMode: 'multi' })
  await writeAccountSettings(page, { syncEnabled: true, syncSecret: 'shared-secret' })

  await openWithVerifyCode(page, 'code-abc')
  await expectSignedIn(page)

  await openSettings(page)
  await addClub(page)
  await openSync(page)
  await page.click('#sync-now')

  await expect.poll(() => requests.sync.length, { timeout: 10000 }).toBe(1)
  expect(requests.sync[0].headers.authorization).toBe(`Bearer ${SESSION_TOKEN}`)
  expect(requests.sync[0].headers.authorization).not.toBe('Bearer shared-secret')
  expect(requests.sync[0].body.clubs).toHaveLength(1)
})

test('passkey sign-in and passkey registration use the WebAuthn ceremony', async ({ page }) => {
  const requests = await mockAuthServer(page, { authMode: 'multi' })
  await installWebAuthnMock(page)
  await writeAccountSettings(page)

  await openSettings(page)
  await openSync(page)
  await page.fill('#settings-auth-email', ACCOUNT_EMAIL)
  await page.click('#auth-passkey-signin')

  await expectSignedIn(page)
  expect(requests.assertOptions).toHaveLength(1)
  expect(requests.assertOptions[0].body).toEqual({ email: ACCOUNT_EMAIL })
  expect(requests.assertVerify).toHaveLength(1)
  expect(requests.assertVerify[0].body.ceremonyId).toBe('assert-ceremony')
  // The browser result was serialized back to base64url JSON.
  const assertion = requests.assertVerify[0].body.credential
  expect(assertion.rawId).toBe(b64urlFixture('cred-1'))
  expect(assertion.response.signature).toBe(b64urlFixture('signature'))

  // The app handed the browser ArrayBuffers, not the server's JSON strings.
  const calls = await page.evaluate(() => window.__E2E_WEBAUTHN__.calls)
  expect(calls).toEqual([{ kind: 'get', challenge: true }])

  // Registering a passkey for the signed-in account.
  await page.click('#auth-add-passkey')
  await expect(page.locator('#auth-status')).toContainText('Passkey gespeichert.')
  expect(requests.registerOptions).toHaveLength(1)
  expect(requests.registerOptions[0].authorization).toBe(`Bearer ${SESSION_TOKEN}`)
  expect(requests.registerVerify).toHaveLength(1)
  expect(requests.registerVerify[0].body.credential.response.attestationObject).toBe(
    b64urlFixture('attestation')
  )
})

test('sign-out warns about pending data first, then clears local data', async ({ page }) => {
  const requests = await mockAuthServer(page, { authMode: 'multi' })
  await writeAccountSettings(page)

  await openWithVerifyCode(page, 'code-abc')
  await expectSignedIn(page)

  // An unsynced club: the record is only local, so sign-out would lose it.
  await openSettings(page)
  await addClub(page)
  await openSync(page)

  await page.click('#auth-sign-out')

  const warning = page.locator('#auth-signout-warning')
  await expect(warning).toBeVisible()
  await expect(warning).toContainText('nicht auf dem Server')
  await expect(warning).toContainText('beim Abmelden verloren')

  // Warn, then discard: nothing is deleted before the confirmation.
  expect(await readStore(page, 'clubs')).toHaveLength(1)

  await page.click('#auth-signout-confirm')

  await expect(page.locator('#auth-send-link')).toBeVisible()
  await expect(page.locator('#auth-account-email')).toHaveCount(0)
  await expect.poll(async () => (await readStore(page, 'clubs')).length).toBe(0)
  expect(await readStore(page, 'sessions')).toHaveLength(0)
  expect(await readStore(page, 'shots')).toHaveLength(0)
  expect(await readStore(page, 'account')).toHaveLength(0)

  // The session was revoked on the server with the account token.
  expect(requests.logout).toHaveLength(1)
  expect(requests.logout[0].authorization).toBe(`Bearer ${SESSION_TOKEN}`)
})
