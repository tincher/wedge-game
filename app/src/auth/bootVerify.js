/**
 * Magic-link deep link at boot.
 *
 * The link points at `<server-or-app URL>#verify=<code>`, which collides with
 * the app's hash router (an unknown fragment would be canonicalized to the
 * setup screen and the code lost). The app therefore reads and strips the
 * fragment *before* the router starts, calls the verify endpoint exactly once
 * and stores the returned session in the account store.
 *
 * Offline-first: this is the only network call at boot, and only when the URL
 * actually carries a code. A failed verification leaves the app signed out and
 * reports the server's English error.
 */

import { verifyMagicLink } from './authService.js'
import { saveSession } from '../repos/accountRepo.js'
import { t } from '../i18n/index.js'

/**
 * The `#verify=<code>` value, or `null` when the fragment is a normal route.
 *
 * @param {string} [hash] e.g. '#verify=abc' or '#/einstellungen'
 * @returns {string | null}
 */
export function parseVerifyCode(hash) {
  const raw = String(hash ?? '')
  if (!raw.startsWith('#')) return null
  const code = new URLSearchParams(raw.slice(1)).get('verify')
  return code && code.trim() ? code.trim() : null
}

/**
 * Removes the `#verify=` fragment in place (no history entry), keeping path and
 * query string. Returns whether a verify fragment was present.
 */
export function stripVerifyFragment({
  location = globalThis.location,
  history = globalThis.history,
} = {}) {
  if (!location || !parseVerifyCode(location.hash)) return false
  const url = `${location.pathname ?? ''}${location.search ?? ''}`
  try {
    history?.replaceState?.(history.state ?? null, '', url)
  } catch {
    // A sandboxed/blocked history still gets the code out of the visible URL.
    try {
      location.hash = ''
    } catch {
      // Nothing else can be done; the code is single-use and short-lived.
    }
  }
  return true
}

/**
 * Handles a magic-link fragment: strip it, verify once, store the session.
 *
 * @param {{
 *   settings?: { serverUrl?: string } | null,
 *   verify?: typeof verifyMagicLink,
 *   store?: typeof saveSession,
 *   location?: Location,
 *   history?: History,
 * }} [options]
 * @returns {Promise<{account: object} | {error: string} | null>}
 *   `null` when the URL carries no verify fragment.
 */
export async function handleBootVerify({
  settings,
  verify = verifyMagicLink,
  store = saveSession,
  location = globalThis.location,
  history = globalThis.history,
} = {}) {
  const code = parseVerifyCode(location?.hash)
  if (!code) return null

  // Strip before the request: a slow or failing verification must never leave
  // the code in the address bar, and a reload must not replay it.
  stripVerifyFragment({ location, history })

  try {
    const session = await verify({ serverUrl: settings?.serverUrl, code })
    return { account: await store(session) }
  } catch (error) {
    return {
      error: error instanceof Error && error.message ? error.message : t('errors.auth.verifyFailed'),
    }
  }
}
