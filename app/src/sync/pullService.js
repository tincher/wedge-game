/**
 * Pull restore: reads the authenticated user's complete data set from
 * `GET /api/data` and merges it into the local database (see `snapshotMerge`).
 *
 * The pull is a pure read plus local upserts – it never uploads and never
 * deletes. The upload path (`POST /api/sync`) stays unchanged; a sync run that
 * pulls calls this first, so restored records are already `synced` and are not
 * pushed back.
 *
 * It runs only on an explicit user action (sign-in, connection test, manual
 * "sync now"), never at plain app start: offline-first stays intact.
 */

import { getSettings } from '../repos/settingsRepo.js'
import { getAccount } from '../repos/accountRepo.js'
import { authCredentials } from '../auth/credentials.js'
import { authHeaders, fetchWithTimeout, normalizeServerUrl } from './httpClient.js'
import { describeError } from './syncErrors.js'
import { isSnapshotShape, mergeSnapshot } from './snapshotMerge.js'
import { t } from '../i18n/index.js'

const PULL_TIMEOUT_MS = 15000
// A server from before this change has no snapshot endpoint. That is not a
// failure: the app keeps working with the unchanged push, it just cannot
// restore anything yet.
const UNSUPPORTED_STATUSES = new Set([404, 405])

/**
 * Why the pull cannot run, or `null` when it can.
 *
 * The sync switch is deliberately not checked: restoring on an explicit sign-in
 * or connection test is the user's action, and without it a signed-in user
 * would see an empty device until they enable the switch.
 */
function blockedPullResult(baseUrl, credentials) {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { status: 'offline', message: t('errors.sync.offline') }
  }
  if (!baseUrl) {
    return { status: 'unconfigured', message: t('errors.sync.noServerUrl') }
  }
  if (credentials.mode === 'multi' && !credentials.token) {
    return { status: 'signedOut', message: t('errors.sync.signedOut') }
  }
  // Single mode without a stored secret: there is nothing to authenticate with,
  // and the push reports the resulting 401 as before.
  if (credentials.mode !== 'multi' && !credentials.secret) {
    return { status: 'skipped', reason: 'no-credential' }
  }
  return null
}

/** Reads the snapshot body, or `null` when it is not JSON. */
async function readSnapshot(response) {
  try {
    return await response.json()
  } catch {
    return null
  }
}

/**
 * Fetches `GET /api/data` and merges the snapshot locally.
 *
 * The stored settings and account supply the defaults; the parameters override
 * them, which is what the connection test needs (it pulls with the URL and
 * secret the user just typed, before they are saved).
 *
 * @param {{serverUrl?: string, syncSecret?: string, authMode?: string, sessionToken?: string|null}} [options]
 * @returns {Promise<
 *   | {status: 'success', restored: {clubs: number, sessions: number, shots: number, kept: number}}
 *   | {status: 'error', code?: number, message: string}
 *   | {status: 'offline'|'unconfigured'|'signedOut', message: string}
 *   | {status: 'skipped', reason: 'no-credential'|'unsupported'}
 * >}
 */
export async function pullSnapshot({ serverUrl, syncSecret, authMode, sessionToken } = {}) {
  const [settings, account] = await Promise.all([getSettings(), getAccount()])
  const credentials = authCredentials(
    { authMode: authMode ?? settings?.authMode, syncSecret: syncSecret ?? settings?.syncSecret },
    { token: sessionToken ?? account?.token }
  )
  const baseUrl = normalizeServerUrl(serverUrl ?? settings?.serverUrl)

  const blocked = blockedPullResult(baseUrl, credentials)
  if (blocked) return blocked

  let response
  try {
    response = await fetchWithTimeout(
      `${baseUrl}/api/data`,
      { method: 'GET', headers: authHeaders(credentials) },
      PULL_TIMEOUT_MS
    )
  } catch (error) {
    return { status: 'error', message: describeError(error) }
  }

  if (UNSUPPORTED_STATUSES.has(response.status)) {
    return { status: 'skipped', reason: 'unsupported' }
  }
  if (!response.ok) {
    return {
      status: 'error',
      code: response.status,
      message: describeError(null, response.status),
    }
  }

  const snapshot = await readSnapshot(response)
  if (!isSnapshotShape(snapshot)) {
    return { status: 'error', message: t('errors.sync.invalidResponse') }
  }

  try {
    return { status: 'success', restored: await mergeSnapshot(snapshot) }
  } catch (error) {
    return { status: 'error', message: describeError(error) }
  }
}
