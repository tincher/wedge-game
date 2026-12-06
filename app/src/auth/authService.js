/**
 * Auth API client of the multi-user server.
 *
 * The app and the API are same-origin (Caddy proxies `/api/*`), so every call
 * goes to the configured server URL. The endpoints mirror the server contract:
 * mode discovery, magic-link request/verify, sign-out and the two WebAuthn
 * ceremonies. Errors are English (server detail or the `errors.auth` catalog)
 * and carry the HTTP status, so the UI never has to parse a message.
 */

import { t } from '../i18n/index.js'
import { authHeaders, fetchWithTimeout, normalizeServerUrl } from '../sync/httpClient.js'

const AUTH_TIMEOUT_MS = 15000
// A WebAuthn ceremony waits for the user (Face ID, security key); the HTTP
// calls around it stay short, only the browser prompt gets its own budget.
const PASSKEY_OPTIONS_TIMEOUT_MS = 15000

/** An auth failure with the server's English detail and the HTTP status. */
export class AuthError extends Error {
  constructor(message, { status = 0, code = 'auth' } = {}) {
    super(message)
    this.name = 'AuthError'
    this.status = status
    this.code = code
  }
}

function baseUrlOf(serverUrl) {
  const baseUrl = normalizeServerUrl(serverUrl)
  if (!baseUrl) throw new AuthError(t('errors.sync.noServerUrl'), { code: 'unconfigured' })
  return baseUrl
}

/** The server's English `detail` for a failed response, or `null`. */
async function readDetail(response) {
  let data = null
  try {
    data = await response.json()
  } catch {
    return null
  }
  const detail = data?.detail
  return typeof detail === 'string' && detail.trim() ? detail : null
}

/** POSTs JSON with an optional session bearer; network failures become AuthError. */
async function postJson(url, { body, token = null, timeoutMs = AUTH_TIMEOUT_MS } = {}) {
  try {
    return await fetchWithTimeout(
      url,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...authHeaders(token ? { mode: 'multi', token } : null),
        },
        body: JSON.stringify(body ?? {}),
      },
      timeoutMs
    )
  } catch {
    throw new AuthError(t('errors.auth.unreachable'), { code: 'offline' })
  }
}

function failure(response, fallbackKey) {
  return readDetail(response).then(
    (detail) =>
      new AuthError(detail ?? t(fallbackKey, { status: response.status }), {
        status: response.status,
      })
  )
}

/**
 * Reads the server's auth mode, or `null` when there is no usable answer.
 *
 * The endpoint is public (no secret, no account), so this is the one call the
 * app may make as soon as a server URL exists – before any credential is
 * entered. `null` covers an unreachable server, an older server without the
 * endpoint (404) and an unexpected body: the caller then keeps whatever mode it
 * has instead of downgrading a `multi` server to `single`.
 *
 * @param {string} serverUrl
 * @returns {Promise<'single'|'multi'|null>}
 */
export async function probeAuthMode(serverUrl) {
  const baseUrl = normalizeServerUrl(serverUrl)
  if (!baseUrl) return null
  try {
    const response = await fetchWithTimeout(
      `${baseUrl}/api/auth/mode`,
      { method: 'GET' },
      AUTH_TIMEOUT_MS
    )
    if (!response.ok) return null
    const data = await response.json().catch(() => null)
    if (data?.authMode === 'multi') return 'multi'
    if (data?.authMode === 'single') return 'single'
    return null
  } catch {
    return null
  }
}

/**
 * Reads the server's auth mode with the fail-safe `single` answer.
 *
 * `single` keeps the unchanged shared-secret flow when the server cannot be
 * asked (older server, network failure). Use `probeAuthMode` where "no answer"
 * must not be mistaken for a real `single`.
 *
 * @param {string} serverUrl
 * @returns {Promise<'single'|'multi'>}
 */
export async function discoverAuthMode(serverUrl) {
  return (await probeAuthMode(serverUrl)) ?? 'single'
}

/**
 * Requests a magic link for `email`. The answer is deliberately identical for
 * new, existing and registration-disabled addresses (anti-enumeration).
 */
export async function requestMagicLink({ serverUrl, email }) {
  const response = await postJson(`${baseUrlOf(serverUrl)}/api/auth/magic-link`, {
    body: { email },
  })
  if (!response.ok) throw await failure(response, 'errors.auth.requestFailed')
  return true
}

/**
 * Exchanges a magic-link code for a session. A single-use, expired or unknown
 * code fails with the server's English detail.
 *
 * @returns {Promise<{token: string, expiresAt?: string, user: {id: string, email: string}}>}
 */
export async function verifyMagicLink({ serverUrl, code }) {
  const response = await postJson(`${baseUrlOf(serverUrl)}/api/auth/verify`, {
    body: { code },
  })
  if (!response.ok) throw await failure(response, 'errors.auth.verifyFailed')
  const session = await response.json().catch(() => null)
  if (!session?.token) throw new AuthError(t('errors.auth.verifyFailed'))
  return session
}

/** Revokes the session token on the server (sign-out). */
export async function revokeSession({ serverUrl, token }) {
  const response = await postJson(`${baseUrlOf(serverUrl)}/api/auth/logout`, { token })
  if (!response.ok) throw await failure(response, 'errors.auth.logoutFailed')
  return true
}

// --- WebAuthn ---------------------------------------------------------------

function base64urlToBytes(value) {
  const normalized = String(value ?? '')
    .replace(/-/g, '+')
    .replace(/_/g, '/')
  const padded = normalized.padEnd(
    normalized.length + ((4 - (normalized.length % 4)) % 4),
    '='
  )
  const binary = atob(padded)
  const bytes = new Uint8Array(binary.length)
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index)
  }
  return bytes
}

function bytesToBase64url(value) {
  // `ArrayBuffer.isView` is realm-independent (internal slots), unlike
  // `instanceof`, which fails for buffers created by another realm (jsdom,
  // iframes, some test doubles).
  const bytes = ArrayBuffer.isView(value) ? value : new Uint8Array(value)
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function isArrayBuffer(value) {
  return (
    value instanceof ArrayBuffer ||
    Object.prototype.toString.call(value) === '[object ArrayBuffer]'
  )
}

/** An ArrayBuffer/typed array as base64url; strings are already encoded. */
function encoded(value) {
  if (!value) return null
  if (typeof value === 'string') return value
  if (isArrayBuffer(value)) return bytesToBase64url(new Uint8Array(value))
  if (ArrayBuffer.isView(value)) return bytesToBase64url(value)
  return null
}

function descriptorToBuffer(descriptor) {
  if (!descriptor?.id) return descriptor
  return { ...descriptor, id: base64urlToBytes(descriptor.id).buffer }
}

/** Server JSON options → `PublicKeyCredentialCreationOptions`. */
export function decodeCreationOptions(publicKey) {
  const options = { ...publicKey, challenge: base64urlToBytes(publicKey.challenge).buffer }
  if (publicKey.user?.id) {
    options.user = { ...publicKey.user, id: base64urlToBytes(publicKey.user.id).buffer }
  }
  if (Array.isArray(publicKey.excludeCredentials)) {
    options.excludeCredentials = publicKey.excludeCredentials.map(descriptorToBuffer)
  }
  return options
}

/** Server JSON options → `PublicKeyCredentialRequestOptions`. */
export function decodeRequestOptions(publicKey) {
  const options = { ...publicKey, challenge: base64urlToBytes(publicKey.challenge).buffer }
  if (Array.isArray(publicKey.allowCredentials)) {
    options.allowCredentials = publicKey.allowCredentials.map(descriptorToBuffer)
  }
  return options
}

function credentialIdOf(credential) {
  // `rawId` is the binary id; `id` is its base64url form (WebAuthn spec).
  return encoded(credential?.rawId) ?? credential?.id ?? null
}

/** Registration result → the base64url JSON the server verifies. */
export function serializeRegistrationCredential(credential) {
  const id = credentialIdOf(credential)
  return {
    id,
    rawId: id,
    type: credential?.type ?? 'public-key',
    response: {
      clientDataJSON: encoded(credential?.response?.clientDataJSON),
      attestationObject: encoded(credential?.response?.attestationObject),
      transports: credential?.response?.getTransports?.() ?? [],
    },
    clientExtensionResults: credential?.getClientExtensionResults?.() ?? {},
  }
}

/** Assertion result → the base64url JSON the server verifies. */
export function serializeAssertionCredential(credential) {
  const id = credentialIdOf(credential)
  return {
    id,
    rawId: id,
    type: credential?.type ?? 'public-key',
    response: {
      clientDataJSON: encoded(credential?.response?.clientDataJSON),
      authenticatorData: encoded(credential?.response?.authenticatorData),
      signature: encoded(credential?.response?.signature),
      userHandle: encoded(credential?.response?.userHandle),
    },
    clientExtensionResults: credential?.getClientExtensionResults?.() ?? {},
  }
}

/** Whether this browser can run a WebAuthn ceremony. */
export function isPasskeySupported() {
  return (
    typeof navigator !== 'undefined' &&
    typeof navigator.credentials?.create === 'function' &&
    typeof navigator.credentials?.get === 'function' &&
    typeof globalThis.PublicKeyCredential !== 'undefined'
  )
}

async function runCeremony(run) {
  try {
    return await run()
  } catch (error) {
    if (error instanceof AuthError) throw error
    throw new AuthError(t('errors.auth.passkeyFailed'), { code: 'ceremony' })
  }
}

/**
 * Registers a passkey for the signed-in account.
 *
 * @param {{serverUrl: string, token: string}} options
 */
export async function registerPasskey({ serverUrl, token }) {
  if (!isPasskeySupported()) throw new AuthError(t('errors.auth.passkeyUnsupported'))
  const baseUrl = baseUrlOf(serverUrl)

  const optionsResponse = await postJson(`${baseUrl}/api/auth/passkey/register/options`, {
    token,
    timeoutMs: PASSKEY_OPTIONS_TIMEOUT_MS,
  })
  if (!optionsResponse.ok) throw await failure(optionsResponse, 'errors.auth.passkeyRegisterFailed')
  const { ceremonyId, publicKey } = await optionsResponse.json().catch(() => ({}))

  const credential = await runCeremony(() =>
    navigator.credentials.create({ publicKey: decodeCreationOptions(publicKey) })
  )
  if (!credential) throw new AuthError(t('errors.auth.passkeyCancelled'))

  const verifyResponse = await postJson(`${baseUrl}/api/auth/passkey/register/verify`, {
    token,
    body: { ceremonyId, credential: serializeRegistrationCredential(credential) },
  })
  if (!verifyResponse.ok) throw await failure(verifyResponse, 'errors.auth.passkeyRegisterFailed')
  return true
}

/**
 * Signs in with a passkey. `email` narrows the offered credentials to that
 * account; an empty address keeps discoverable credentials.
 *
 * @param {{serverUrl: string, email?: string}} options
 * @returns {Promise<{token: string, expiresAt?: string, user: {id: string, email: string}}>}
 */
export async function signInWithPasskey({ serverUrl, email }) {
  if (!isPasskeySupported()) throw new AuthError(t('errors.auth.passkeyUnsupported'))
  const baseUrl = baseUrlOf(serverUrl)

  const optionsResponse = await postJson(`${baseUrl}/api/auth/passkey/assert/options`, {
    body: { email: email || null },
    timeoutMs: PASSKEY_OPTIONS_TIMEOUT_MS,
  })
  if (!optionsResponse.ok) throw await failure(optionsResponse, 'errors.auth.passkeyFailed')
  const { ceremonyId, publicKey } = await optionsResponse.json().catch(() => ({}))

  const credential = await runCeremony(() =>
    navigator.credentials.get({ publicKey: decodeRequestOptions(publicKey) })
  )
  if (!credential) throw new AuthError(t('errors.auth.passkeyCancelled'))

  const verifyResponse = await postJson(`${baseUrl}/api/auth/passkey/assert/verify`, {
    body: { ceremonyId, credential: serializeAssertionCredential(credential) },
  })
  if (!verifyResponse.ok) throw await failure(verifyResponse, 'errors.auth.passkeyFailed')
  const session = await verifyResponse.json().catch(() => null)
  if (!session?.token) throw new AuthError(t('errors.auth.passkeyFailed'))
  return session
}
