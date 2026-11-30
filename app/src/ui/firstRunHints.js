/**
 * Local "already explained" markers for one-time hints.
 *
 * These hints are read-only help, not user data: they stay in `localStorage`
 * (survives reloads and tabs, resets when the app data is cleared) and are
 * never part of the database, the export or the sync contract.
 */

export const HITRATE_EXPLANATION_KEY = 'wedge.hitrateExplanationShown'

/**
 * `localStorage`, or `null` where the browser denies access (private mode).
 *
 * @returns {Storage | null}
 */
export function safeLocalStorage() {
  try {
    return globalThis.localStorage ?? null
  } catch {
    return null
  }
}

/**
 * Whether the hit-rate explanation was already shown on this device. A missing
 * or broken storage never suppresses the hint – it is simply shown again.
 *
 * @param {Storage | null} [storage]
 * @returns {boolean}
 */
export function wasHitrateExplanationShown(storage = safeLocalStorage()) {
  try {
    return storage?.getItem(HITRATE_EXPLANATION_KEY) === '1'
  } catch {
    return false
  }
}

/**
 * Remembers that the hit-rate explanation was shown; storage failures are quiet.
 *
 * @param {Storage | null} [storage]
 */
export function rememberHitrateExplanation(storage = safeLocalStorage()) {
  try {
    storage?.setItem(HITRATE_EXPLANATION_KEY, '1')
  } catch {
    // The hint is help, not data: a failed write only means it shows again.
  }
}
