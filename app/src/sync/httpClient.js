/**
 * Server HTTP helpers shared by sync and server export: URL normalization,
 * bearer auth headers and a fetch bounded by an abort timeout.
 */

/**
 * Returns the explicit http(s) base URL without trailing slashes, or `null`
 * when it is empty or not usable. There is deliberately no same-origin
 * `/api` fallback: an empty URL means "not configured".
 */
export function normalizeServerUrl(value) {
  const raw = (value ?? '').trim()
  if (!raw) return null
  try {
    const url = new URL(raw)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
    return raw.replace(/\/+$/, '')
  } catch {
    return null
  }
}

/**
 * `Authorization` header for a request to the data endpoints.
 *
 * Accepts either the bare shared secret (the single-mode call sites and their
 * tests) or a credentials object `{ mode, secret, token }`: in `multi` mode the
 * bearer is the account session token, never the shared secret.
 *
 * @param {string | { mode?: string, secret?: string, token?: string | null } | null} [credentials]
 * @returns {{ Authorization?: string }}
 */
export function authHeaders(credentials) {
  const token =
    credentials && typeof credentials === 'object'
      ? credentials.mode === 'multi'
        ? credentials.token
        : credentials.secret
      : credentials
  return token ? { Authorization: `Bearer ${token}` } : {}
}

/** Fetches `url`, aborting after `timeoutMs`; the timer is always cleared. */
export async function fetchWithTimeout(url, options, timeoutMs) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    return await fetch(url, { ...options, signal: controller.signal })
  } finally {
    clearTimeout(timer)
  }
}
