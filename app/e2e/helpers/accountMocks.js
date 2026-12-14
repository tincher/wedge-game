import { expect } from '@playwright/test'

/**
 * Mocked multi-user server for the account spec.
 *
 * Everything the app talks to in `multi` mode is routed here: mode discovery,
 * sign-in code request, verify, logout, the WebAuthn option/verify endpoints
 * and the data endpoints. The spec therefore needs no real server and no SMTP.
 *
 * The WebAuthn ceremony itself is covered by `installWebAuthnMock` (a
 * `navigator.credentials` double), not by `page.route`: the app must hand the
 * browser real ArrayBuffers and serialize the result back to base64url.
 */

export const SERVER_URL = 'https://sync.example.test'
export const SESSION_TOKEN = 'session-token-123'
export const ACCOUNT_EMAIL = 'player@example.com'

const b64url = (text) => Buffer.from(text, 'utf8').toString('base64url')

export const REGISTRATION_OPTIONS = {
  ceremonyId: 'register-ceremony',
  publicKey: {
    challenge: b64url('challenge'),
    rp: { id: 'localhost', name: 'Wedge Game' },
    user: { id: b64url('user-1'), name: ACCOUNT_EMAIL, displayName: ACCOUNT_EMAIL },
    pubKeyCredParams: [{ type: 'public-key', alg: -7 }],
    timeout: 60000,
    attestation: 'none',
  },
}

export const ASSERTION_OPTIONS = {
  ceremonyId: 'assert-ceremony',
  publicKey: {
    challenge: b64url('challenge'),
    rpId: 'localhost',
    allowCredentials: [{ type: 'public-key', id: b64url('cred-1') }],
    userVerification: 'preferred',
  },
}

/** The session payload the verify/assert endpoints answer with. */
export function sessionPayload() {
  return {
    token: SESSION_TOKEN,
    expiresAt: '2026-12-04T00:00:00Z',
    user: { id: 'user-1', email: ACCOUNT_EMAIL },
  }
}

/** An empty restore snapshot (nothing to restore yet). */
export function emptySnapshot() {
  return { clubs: [], sessions: [], shots: [] }
}

function json(route, body, status = 200, headers = {}) {
  return route.fulfill({
    status,
    contentType: 'application/json',
    headers,
    body: JSON.stringify(body),
  })
}

/** The server's case- and separator-insensitive code normalization. */
export function normalizeSignInCode(value) {
  return String(value ?? '')
    .trim()
    .toUpperCase()
    .replace(/[-\s]+/g, '')
}

/**
 * Answers the public auth-mode endpoint with a fixed mode.
 *
 * The app probes `GET /api/auth/mode` as soon as a server URL is typed (and at
 * boot when sync is configured) – without a secret. Specs that only exercise
 * the settings draft or another server endpoint still have to answer this
 * request, otherwise it would leave the browser towards a made-up host.
 *
 * @param {import('@playwright/test').Page} page
 * @param {'single'|'multi'} [authMode]
 */
export async function mockAuthMode(page, authMode = 'single') {
  await page.route('**/api/auth/mode', (route) => json(route, { authMode }))
}

/**
 * Installs the mocked auth server and returns the recorded requests.
 *
 * @param {import('@playwright/test').Page} page
 * @param {{
 *   authMode?: 'single'|'multi',
 *   verifyCode?: string,
 *   verifyStatus?: number,
 *   verifyDetail?: string,
 *   snapshot?: {clubs: object[], sessions: object[], shots: object[]},
 * }} [options] `verifyCode` is the sign-in code the mocked verify endpoint
 *   accepts (case- and separator-insensitive); any other code is rejected with
 *   `verifyDetail`. Without it every verify request succeeds unless
 *   `verifyStatus` says otherwise. `snapshot` is what `GET /api/data` answers
 *   (the restore pull).
 */
export async function mockAuthServer(
  page,
  {
    authMode = 'multi',
    verifyCode = null,
    verifyStatus = 200,
    verifyDetail = 'This sign-in code is invalid or has expired.',
    snapshot = emptySnapshot(),
  } = {}
) {
  const requests = {
    mode: [],
    magicLink: [],
    verify: [],
    logout: [],
    assertOptions: [],
    assertVerify: [],
    registerOptions: [],
    registerVerify: [],
    sync: [],
    data: [],
  }

  await page.route('**/api/health', (route) =>
    json(route, { status: 'ok' })
  )

  await page.route('**/api/auth/mode', async (route) => {
    requests.mode.push({ url: route.request().url() })
    await json(route, { authMode })
  })

  await page.route('**/api/auth/magic-link', async (route) => {
    requests.magicLink.push({ body: route.request().postDataJSON() })
    await json(route, { status: 'accepted' }, 202)
  })

  await page.route('**/api/auth/verify', async (route) => {
    const body = route.request().postDataJSON()
    requests.verify.push({ body })
    const codeMatches =
      verifyCode === null ||
      normalizeSignInCode(body?.code) === normalizeSignInCode(verifyCode)
    if (verifyStatus !== 200 || !codeMatches) {
      const status = verifyStatus !== 200 ? verifyStatus : 401
      await json(route, { detail: verifyDetail }, status, {
        'WWW-Authenticate': 'Bearer',
      })
      return
    }
    await json(route, sessionPayload())
  })

  await page.route('**/api/auth/logout', async (route) => {
    requests.logout.push({ authorization: route.request().headers().authorization })
    await route.fulfill({ status: 204, body: '' })
  })

  await page.route('**/api/auth/passkey/assert/options', async (route) => {
    requests.assertOptions.push({
      body: route.request().postDataJSON(),
      authorization: route.request().headers().authorization,
    })
    await json(route, ASSERTION_OPTIONS)
  })

  await page.route('**/api/auth/passkey/assert/verify', async (route) => {
    requests.assertVerify.push({ body: route.request().postDataJSON() })
    await json(route, sessionPayload())
  })

  await page.route('**/api/auth/passkey/register/options', async (route) => {
    requests.registerOptions.push({
      authorization: route.request().headers().authorization,
    })
    await json(route, REGISTRATION_OPTIONS)
  })

  await page.route('**/api/auth/passkey/register/verify', async (route) => {
    requests.registerVerify.push({ body: route.request().postDataJSON() })
    await json(route, { status: 'registered' }, 201)
  })

  await page.route('**/api/sync', async (route) => {
    const body = route.request().postDataJSON()
    requests.sync.push({ headers: route.request().headers(), body })
    await json(route, {
      ackedClubIds: body.clubs.map((club) => club.id),
      ackedSessionIds: body.sessions.map((session) => session.id),
      ackedShotIds: body.shots.map((shot) => shot.id),
    })
  })

  // The restore snapshot (`pull-restore-sync`): a sign-in, a successful
  // connection test and the manual "sync now" read it before pushing.
  await page.route('**/api/data', async (route) => {
    requests.data.push({
      headers: route.request().headers(),
      method: route.request().method(),
    })
    await json(route, snapshot)
  })

  return requests
}

/**
 * Replaces `navigator.credentials` with a deterministic WebAuthn double.
 *
 * The returned credentials carry ArrayBuffers (like the real API), so the
 * spec proves the app's base64url conversion, not a pre-encoded shortcut.
 */
export async function installWebAuthnMock(page) {
  await page.addInitScript(() => {
    window.__E2E_WEBAUTHN__ = { calls: [] }
    const bytes = (text) => new TextEncoder().encode(text).buffer
    const credential = (kind) => ({
      id: 'cred-1',
      rawId: bytes('cred-1'),
      type: 'public-key',
      response:
        kind === 'create'
          ? {
              clientDataJSON: bytes('client-data'),
              attestationObject: bytes('attestation'),
              getTransports: () => ['internal'],
            }
          : {
              clientDataJSON: bytes('client-data'),
              authenticatorData: bytes('auth-data'),
              signature: bytes('signature'),
              userHandle: bytes('user-1'),
            },
      getClientExtensionResults: () => ({}),
    })

    Object.defineProperty(navigator, 'credentials', {
      configurable: true,
      value: {
        create: async (options) => {
          window.__E2E_WEBAUTHN__.calls.push({
            kind: 'create',
            challenge: options.publicKey.challenge instanceof ArrayBuffer,
          })
          return credential('create')
        },
        get: async (options) => {
          window.__E2E_WEBAUTHN__.calls.push({
            kind: 'get',
            challenge: options.publicKey.challenge instanceof ArrayBuffer,
          })
          return credential('get')
        },
      },
    })
  })
}

/** Waits until the account is signed in (email shown in the sync screen). */
export async function expectSignedIn(page) {
  await expect(page.locator('#auth-account-email')).toContainText(ACCOUNT_EMAIL)
}

/** Base64url of a short ASCII fixture, for assertions on the posted credential. */
export const b64urlFixture = b64url
