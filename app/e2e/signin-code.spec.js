import { test, expect } from './helpers/lang.js'
import { addClub, openSettings, openSync, readSettings, readStore, writeSettings } from './helpers/settings.js'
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
 * Sign-in with a typed emailed code (`pwa-compatible-signin`): the `multi`
 * account flow that works inside an installed PWA without any deep link or
 * cross-container hand-off.
 *
 * Everything runs against the mocked server of `helpers/accountMocks.js`; the
 * German UI comes from the auto fixture in `helpers/lang.js`. The passkey
 * registration ceremony uses the deterministic `navigator.credentials` double
 * of the mocked WebAuthn support.
 */

const SIGN_IN_CODE = 'K7MQ-2XPD'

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

test('the passkey button is the primary action of the signed-out block', async ({ page }) => {
  const requests = await mockAuthServer(page, { authMode: 'multi' })
  await writeAccountSettings(page, { syncEnabled: true })

  await openSettings(page)
  await openSync(page)
  await expect.poll(() => requests.mode.length).toBeGreaterThanOrEqual(1)

  await expect(page.locator('#sync-credentials')).toHaveAttribute('data-auth-mode', 'multi')
  const passkey = page.locator('#auth-passkey-signin')
  await expect(passkey).toBeVisible()
  await expect(passkey).toHaveText('Mit Passkey anmelden')
  await expect(passkey).toHaveClass(/\bbtn-primary\b/)

  const email = page.locator('#settings-auth-email')
  const sendCode = page.locator('#auth-send-link')
  await expect(email).toBeVisible()
  await expect(sendCode).toBeVisible()
  await expect(sendCode).toHaveText('Code senden')
  await expect(sendCode).toHaveClass(/\bbtn-secondary\b/)
  await expect(page.locator('#settings-sync-secret')).toHaveCount(0)
  await expect(page.locator('#settings-auth-code')).toHaveCount(0)

  // The passkey sits above the email fallback, not merely styled as primary.
  const passkeyBox = await passkey.boundingBox()
  const emailBox = await email.boundingBox()
  expect(passkeyBox).not.toBeNull()
  expect(emailBox).not.toBeNull()
  expect(passkeyBox.y).toBeLessThan(emailBox.y)
})

test('typing the emailed code signs in and the next sync uses the session bearer', async ({
  page,
}) => {
  const requests = await mockAuthServer(page, {
    authMode: 'multi',
    verifyCode: SIGN_IN_CODE,
  })
  await writeAccountSettings(page, { syncEnabled: true, syncSecret: 'shared-secret' })

  await openSettings(page)
  await openSync(page)
  await page.fill('#settings-auth-email', ACCOUNT_EMAIL)
  await page.click('#auth-send-link')

  // The code request is recorded and the code entry replaces the request copy.
  await expect(page.locator('#auth-status')).toContainText('Anmeldecode unterwegs')
  await expect(page.locator('#auth-status')).toContainText('Gib den Code in der App ein')
  expect(requests.magicLink).toHaveLength(1)
  expect(requests.magicLink[0].body).toEqual({ email: ACCOUNT_EMAIL })

  const codeInput = page.locator('#settings-auth-code')
  await expect(codeInput).toBeVisible()
  await expect(codeInput).toHaveAttribute('inputmode', 'text')
  await expect(codeInput).toHaveAttribute('autocomplete', 'one-time-code')
  await expect(codeInput).toHaveAttribute('autocapitalize', 'characters')
  await expect(page.locator('#auth-verify-code')).toHaveText('Anmelden')
  await expect(page.locator('#auth-send-link')).toHaveText('Neuen Code senden')

  // Typed the way a user copies it from the mail: lowercase, no separator.
  await codeInput.fill('k7mq2xpd')
  await page.click('#auth-verify-code')

  await expectSignedIn(page)
  expect(requests.verify).toHaveLength(1)
  expect(requests.verify[0].body).toEqual({ code: 'K7MQ2XPD' })

  // The session lives in the account store, never in the settings record.
  const account = await readStore(page, 'account')
  expect(account).toHaveLength(1)
  expect(account[0].token).toBe(SESSION_TOKEN)
  const settings = await readSettings(page)
  expect(JSON.stringify(settings)).not.toContain(SESSION_TOKEN)

  // The next sync carries the session bearer, never the stored shared secret.
  await openSettings(page)
  await addClub(page)
  await openSync(page)
  await page.click('#sync-now')

  await expect.poll(() => requests.sync.length, { timeout: 10000 }).toBe(1)
  expect(requests.sync[0].headers.authorization).toBe(`Bearer ${SESSION_TOKEN}`)
  expect(requests.sync[0].headers.authorization).not.toBe('Bearer shared-secret')
  expect(requests.sync[0].body.clubs).toHaveLength(1)
})

test('a wrong code stays signed out with the server English error and keeps the field', async ({
  page,
}) => {
  const requests = await mockAuthServer(page, {
    authMode: 'multi',
    verifyCode: SIGN_IN_CODE,
  })
  await writeAccountSettings(page)

  await openSettings(page)
  await openSync(page)
  await page.fill('#settings-auth-email', ACCOUNT_EMAIL)
  await page.click('#auth-send-link')

  const codeInput = page.locator('#settings-auth-code')
  await expect(codeInput).toBeVisible()
  await codeInput.fill('ZZZZ-ZZZZ')
  await page.click('#auth-verify-code')

  await expect(page.locator('#auth-error')).toHaveText(
    'This sign-in code is invalid or has expired.'
  )
  expect(requests.verify).toHaveLength(1)
  expect(requests.verify[0].body).toEqual({ code: 'ZZZZZZZZ' })

  // Still signed out, the code field stays rendered and editable with the
  // typed value so the user can correct a mistyped code.
  await expect(page.locator('#auth-account-email')).toHaveCount(0)
  await expect(page.locator('#auth-passkey-offer')).toHaveCount(0)
  await expect(codeInput).toBeVisible()
  await expect(codeInput).toBeEnabled()
  await expect(codeInput).toHaveValue('ZZZZ-ZZZZ')
  expect(await readStore(page, 'account')).toHaveLength(0)
})

test('a code sign-in offers to save a passkey and starts the registration ceremony', async ({
  page,
}) => {
  const requests = await mockAuthServer(page, {
    authMode: 'multi',
    verifyCode: SIGN_IN_CODE,
  })
  await installWebAuthnMock(page)
  await writeAccountSettings(page)

  await openSettings(page)
  await openSync(page)
  await page.fill('#settings-auth-email', ACCOUNT_EMAIL)
  await page.click('#auth-send-link')
  await page.locator('#settings-auth-code').fill('k7mq-2xpd')
  await page.click('#auth-verify-code')

  await expectSignedIn(page)
  const offer = page.locator('#auth-passkey-offer')
  await expect(offer).toBeVisible()
  await expect(page.locator('#auth-passkey-offer-save')).toHaveText('Passkey speichern')
  await expect(page.locator('#auth-passkey-offer-dismiss')).toHaveText('Später')

  await page.click('#auth-passkey-offer-save')
  await expect(page.locator('#auth-status')).toContainText('Passkey gespeichert.')
  await expect(offer).toHaveCount(0)

  expect(requests.registerOptions).toHaveLength(1)
  expect(requests.registerOptions[0].authorization).toBe(`Bearer ${SESSION_TOKEN}`)
  expect(requests.registerVerify).toHaveLength(1)
  expect(requests.registerVerify[0].body.credential.response.attestationObject).toBe(
    b64urlFixture('attestation')
  )

  // The browser was handed real ArrayBuffers for the creation ceremony.
  const calls = await page.evaluate(() => window.__E2E_WEBAUTHN__.calls)
  expect(calls).toEqual([{ kind: 'create', challenge: true }])
})
