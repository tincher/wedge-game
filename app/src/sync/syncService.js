/**
 * One-shot sync: optionally pulls the server snapshot first, then uploads
 * pending clubs, sessions and shots and marks the acknowledged IDs as synced.
 * Never deletes local data; concurrent calls share a single in-flight run.
 */

import { getSettings, updateSettings } from '../repos/settingsRepo.js'
import { getAccount } from '../repos/accountRepo.js'
import { markClubsSynced } from '../repos/clubsRepo.js'
import { markSessionsSynced } from '../repos/sessionsRepo.js'
import { markShotsSynced } from '../repos/shotsRepo.js'
import { runRetentionCleanup } from './retention.js'
import { authHeaders, fetchWithTimeout, normalizeServerUrl } from './httpClient.js'
import { describeError } from './syncErrors.js'
import { buildSnapshot } from './syncPayload.js'
import { pullSnapshot } from './pullService.js'
import { authCredentials } from '../auth/credentials.js'
import { t } from '../i18n/index.js'

export { buildSnapshot, isPending } from './syncPayload.js'
export { normalizeServerUrl } from './httpClient.js'
export { pullSnapshot } from './pullService.js'

const SYNC_TIMEOUT_MS = 15000
const HEALTH_TIMEOUT_MS = 15000

let inflight = null

/**
 * The result that stops a sync before any network contact, or `null` when the
 * settings allow one.
 */
function blockedSyncResult(settings, account) {
  if (!settings.syncEnabled) {
    return { status: 'disabled', message: t('sync.disabled') }
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { status: 'offline', message: t('errors.sync.offline') }
  }
  if (!normalizeServerUrl(settings.serverUrl)) {
    return { status: 'unconfigured', message: t('errors.sync.noServerUrl') }
  }
  // In multi mode the bearer is the account session token; without a session
  // the upload would be rejected, so the data stays local without a request.
  if (settings.authMode === 'multi' && !account?.token) {
    return { status: 'signedOut', message: t('errors.sync.signedOut') }
  }
  return null
}

function hasAckShape(ack) {
  return (
    ack &&
    Array.isArray(ack.ackedClubIds) &&
    Array.isArray(ack.ackedSessionIds) &&
    Array.isArray(ack.ackedShotIds)
  )
}

function invalidAckResult() {
  return { status: 'error', message: t('errors.sync.invalidResponse') }
}

/**
 * POSTs the batch to `/api/sync`.
 *
 * @returns {Promise<{ack: Object}|{failure: Object}>} the parsed acknowledgement
 *   or the user-facing failure result.
 */
async function uploadBatch(baseUrl, credentials, batch) {
  let response
  try {
    response = await fetchWithTimeout(
      `${baseUrl}/api/sync`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...authHeaders(credentials),
        },
        body: JSON.stringify(batch),
      },
      SYNC_TIMEOUT_MS
    )
  } catch (error) {
    return { failure: { status: 'error', message: describeError(error) } }
  }

  if (!response.ok) {
    return {
      failure: {
        status: 'error',
        code: response.status,
        message: describeError(null, response.status),
      },
    }
  }

  let ack
  try {
    ack = await response.json()
  } catch {
    ack = null
  }
  return { ack }
}

/** Keeps only IDs that were part of this snapshot AND acknowledged by the server. */
function acknowledgedIds(batch, ack) {
  const sentClubIds = new Set(batch.clubs.map((club) => club.id))
  const sentSessionIds = new Set(batch.sessions.map((session) => session.id))
  const sentShotIds = new Set(batch.shots.map((shot) => shot.id))

  return {
    clubs: ack.ackedClubIds.filter((id) => sentClubIds.has(id)),
    sessions: ack.ackedSessionIds.filter((id) => sentSessionIds.has(id)),
    shots: ack.ackedShotIds.filter((id) => sentShotIds.has(id)),
  }
}

/** Marks the acknowledged records as synced, records the run and cleans up. */
async function finishSync(settings, batch, ack) {
  const acked = acknowledgedIds(batch, ack)
  await Promise.all([
    markClubsSynced(acked.clubs),
    markSessionsSynced(acked.sessions),
    markShotsSynced(acked.shots),
  ])

  const count = acked.clubs.length + acked.sessions.length + acked.shots.length
  await updateSettings({
    lastSyncAt: new Date().toISOString(),
    lastSyncCount: count,
  })

  // Cleanup is only reachable after a successful server contact; the retention
  // module additionally requires "minimal-local".
  const cleanup = await runRetentionCleanup({ settings })

  return {
    status: 'success',
    count,
    acked: {
      clubs: acked.clubs.length,
      sessions: acked.sessions.length,
      shots: acked.shots.length,
    },
    cleanup,
    message: count === 0 ? t('sync.noPending') : t('sync.synced', { count }),
  }
}

async function runSync({ pull = false } = {}) {
  const [settings, account] = await Promise.all([getSettings(), getAccount()])

  const blocked = blockedSyncResult(settings, account)
  if (blocked) return blocked

  const baseUrl = normalizeServerUrl(settings.serverUrl)

  // Pull first, then push: restored records are `synced` before the upload
  // snapshot is built, so a pull can never trigger a re-upload of the very data
  // it just restored. A failed pull aborts the run – its message says that the
  // data stays local, and the push would most likely fail for the same reason.
  let restored = null
  if (pull) {
    const pulled = await pullSnapshot()
    if (pulled.status === 'error') return pulled
    if (pulled.status === 'success') restored = pulled.restored
  }

  const batch = await buildSnapshot()

  const upload = await uploadBatch(baseUrl, authCredentials(settings, account), batch)
  if (upload.failure) return upload.failure
  if (!hasAckShape(upload.ack)) return invalidAckResult()

  const result = await finishSync(settings, batch, upload.ack)
  return restored ? { ...result, restored } : result
}

/** Whether a sync run is currently in flight. */
export function isSyncInflight() {
  return inflight !== null
}

/**
 * Connection test against `GET /api/health`. Throws an Error with a
 * user-readable message on failure; never touches local data.
 *
 * The health endpoint is public, but the test still carries the credential the
 * next sync would use, so a multi-mode server sees the account session token.
 */
export async function testConnection({ serverUrl, syncSecret, authMode, sessionToken } = {}) {
  const baseUrl = normalizeServerUrl(serverUrl)
  if (!baseUrl) {
    throw new Error(t('errors.sync.noServerUrl'))
  }

  let response
  try {
    response = await fetchWithTimeout(
      `${baseUrl}/api/health`,
      {
        method: 'GET',
        headers: authHeaders({
          mode: authMode === 'multi' ? 'multi' : 'single',
          secret: syncSecret,
          token: sessionToken,
        }),
      },
      HEALTH_TIMEOUT_MS
    )
  } catch (error) {
    if (error?.name === 'AbortError') {
      throw new Error(t('errors.sync.timeout'))
    }
    throw new Error(t('errors.sync.unreachable'))
  }

  if (!response.ok) {
    throw new Error(t('errors.sync.httpStatus', { status: response.status }))
  }

  const data = await response.json().catch(() => null)
  if (data?.status !== 'ok') {
    throw new Error(t('errors.sync.unexpectedResponse'))
  }
  return true
}

/**
 * Runs one sync. Concurrent calls share the in-flight run (inflight guard).
 *
 * `pull: true` restores the server snapshot before the upload (manual "sync
 * now", sign-in and the connection test use it); the automatic triggers
 * (app open, session end) only push, so the app stays offline-first and never
 * contacts the server for a restore on a plain start.
 *
 * Success marks exactly the acknowledged IDs as `synced` (Keep-and-Mark, never
 * delete) and persists `lastSyncAt`/`lastSyncCount`. Any failure leaves every
 * local record unchanged (pending) and returns a readable message.
 */
export function syncNow({ pull = false } = {}) {
  if (inflight) return inflight
  inflight = runSync({ pull }).finally(() => {
    inflight = null
  })
  return inflight
}
