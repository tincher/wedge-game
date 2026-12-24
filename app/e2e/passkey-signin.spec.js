import { test, expect } from './helpers/lang.js'
import { openSettings, openSync, readStore, writeSettings } from './helpers/settings.js'
import {
  ACCOUNT_EMAIL,
  REGISTRATION_OPTIONS,
  SERVER_URL,
  SESSION_TOKEN,
  mockAuthServer,
} from './helpers/accountMocks.js'

/**
 * Passkey sign-in after sign-out: what the browser is asked for decides whether
 * the picker offers the passkey.
 *
 * The WebAuthn ceremony runs against Chrome's CDP virtual authenticator instead
 * of the `navigator.credentials` double of `account.spec.js`, because only a
 * real authenticator models the difference that broke the live iPhone: a
 * credential created *without* discoverability is invisible to a request whose
 * `allowCredentials` is empty, and the picker then offers nothing at all.
 *
 * `hasResidentKey: false` reproduces the credential the app registered before
 * the server asked for `residentKey: "required"`; `hasResidentKey: true` is the
 * authenticator that can answer the discoverable request the fixed server
 * creates passkeys for.
 */

const b64url = (text) => Buffer.from(text, 'utf8').toString('base64url')

/** Adds a virtual authenticator and returns its credentials as base64url. */
async function addVirtualAuthenticator(page, { hasResidentKey }) {
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('WebAuthn.enable')
  const { authenticatorId } = await cdp.send('WebAuthn.addVirtualAuthenticator', {
    options: {
      protocol: 'ctap2',
      ctap2Version: 'ctap2_1',
      transport: 'internal',
      hasResidentKey,
      hasUserVerification: true,
      isUserVerified: true,
      automaticPresenceSimulation: true,
    },
  })
  return {
    async credentials() {
      const { credentials } = await cdp.send('WebAuthn.getCredentials', {
        authenticatorId,
      })
      return credentials.map((credential) => ({
        // WebAuthn.getCredentials answers standard base64, the request needs
        // base64url.
        id: Buffer.from(credential.credentialId, 'base64').toString('base64url'),
        isResidentCredential: credential.isResidentCredential,
        rpId: credential.rpId,
      }))
    },
  }
}

/**
 * Answers the assertion request like the server does: the credential list is
 * narrowed to the posted email, and empty without one.
 */
async function mockAssertionOptions(page, credentialIdOf) {
  const bodies = []
  await page.route('**/api/auth/passkey/assert/options', async (route) => {
    const body = route.request().postDataJSON()
    bodies.push(body)
    const id = body?.email ? credentialIdOf() : null
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        ceremonyId: 'assert-ceremony',
        publicKey: {
          challenge: b64url('challenge'),
          rpId: 'localhost',
          timeout: 60000,
          userVerification: 'preferred',
          allowCredentials: id ? [{ type: 'public-key', id }] : [],
        },
      }),
    })
  })
  return bodies
}

/** Opens the app signed in via the magic-link deep link (mocked server). */
async function openSignedIn(page) {
  await page.goto('/')
  await expect(page.locator('.setup-view')).toBeVisible()
  await writeSettings(page, { serverUrl: SERVER_URL, authMode: 'multi', syncEnabled: true })
  await page.goto('about:blank')
  await page.goto('/#verify=code-abc')
  await expect(page.locator('#auth-account-email')).toContainText(ACCOUNT_EMAIL)
}

/** Registers a passkey for the signed-in account and returns its id. */
async function addPasskey(page, authenticator) {
  await openSettings(page)
  await openSync(page)
  await page.click('#auth-add-passkey')
  await expect(page.locator('#auth-status')).toContainText('Passkey gespeichert.')
  const stored = await authenticator.credentials()
  expect(stored).toHaveLength(1)
  return stored[0]
}

/** Signs out through the warning step. */
async function signOut(page) {
  await page.click('#auth-sign-out')
  await page.click('#auth-signout-confirm')
  await expect(page.locator('#auth-passkey-signin')).toBeEnabled()
}

test('a non-discoverable passkey is still offered after sign-out', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'CDP virtual authenticator needs Chromium')

  await mockAuthServer(page, { authMode: 'multi' })
  const authenticator = await addVirtualAuthenticator(page, { hasResidentKey: false })
  let credentialId = null
  const assertionBodies = await mockAssertionOptions(page, () => credentialId)

  await openSignedIn(page)
  const registered = await addPasskey(page, authenticator)
  credentialId = registered.id
  // Exactly the credential the old server asked for: no discoverability, so
  // only an explicit allowCredentials list can find it.
  expect(registered.isResidentCredential).toBe(false)

  await signOut(page)

  // The account email stays in the field, so the sign-in narrows the request.
  await expect(page.locator('#settings-auth-email')).toHaveValue(ACCOUNT_EMAIL)

  // ... and it survives a reload: the boot seeds the field from the settings.
  await page.reload()
  await openSettings(page)
  await openSync(page)
  await expect(page.locator('#settings-auth-email')).toHaveValue(ACCOUNT_EMAIL)

  await page.click('#auth-passkey-signin')

  await expect(page.locator('#auth-account-email')).toContainText(ACCOUNT_EMAIL)
  expect(assertionBodies).toEqual([{ email: ACCOUNT_EMAIL }])
  expect((await readStore(page, 'account'))[0].token).toBe(SESSION_TOKEN)
})

test('a discoverable passkey signs in with an empty email field', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'CDP virtual authenticator needs Chromium')

  await mockAuthServer(page, { authMode: 'multi' })
  // The server now asks for a discoverable passkey (`residentKey: required`).
  await page.route('**/api/auth/passkey/register/options', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        ...REGISTRATION_OPTIONS,
        publicKey: {
          ...REGISTRATION_OPTIONS.publicKey,
          authenticatorSelection: {
            residentKey: 'required',
            requireResidentKey: true,
            userVerification: 'preferred',
          },
        },
      }),
    })
  )
  const authenticator = await addVirtualAuthenticator(page, { hasResidentKey: true })
  let credentialId = null
  const assertionBodies = await mockAssertionOptions(page, () => credentialId)

  await openSignedIn(page)
  const registered = await addPasskey(page, authenticator)
  credentialId = registered.id
  expect(registered.isResidentCredential).toBe(true)

  await signOut(page)
  await page.fill('#settings-auth-email', '')
  await page.click('#auth-passkey-signin')

  // Empty allowCredentials: the picker lists the site's discoverable passkeys.
  await expect(page.locator('#auth-account-email')).toContainText(ACCOUNT_EMAIL)
  expect(assertionBodies).toEqual([{ email: null }])
})
