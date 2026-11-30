/**
 * One-shot upload sync: tests the server connection, uploads pending clubs,
 * sessions and shots and marks the acknowledged IDs as synced. Never deletes
 * local data; concurrent calls share a single in-flight run.
 */

import { getSettings, updateSettings } from '../repos/settingsRepo.js'
import { markClubsSynced } from '../repos/clubsRepo.js'
import { markSessionsSynced } from '../repos/sessionsRepo.js'
import { markShotsSynced } from '../repos/shotsRepo.js'
import { runRetentionCleanup } from './retention.js'
import { authHeaders, fetchWithTimeout, normalizeServerUrl } from './httpClient.js'
import { describeError } from './syncErrors.js'
import { buildSnapshot } from './syncPayload.js'

export { buildSnapshot, isPending } from './syncPayload.js'
export { normalizeServerUrl } from './httpClient.js'

const SYNC_TIMEOUT_MS = 15000
const HEALTH_TIMEOUT_MS = 15000

let inflight = null

/**
 * The result that stops a sync before any network contact, or `null` when the
 * settings allow one.
 */
function blockedSyncResult(settings) {
  if (!settings.syncEnabled) {
    return { status: 'disabled', message: 'Sync ist deaktiviert.' }
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { status: 'offline', message: 'Offline – Daten bleiben lokal.' }
  }
  if (!normalizeServerUrl(settings.serverUrl)) {
    return { status: 'unconfigured', message: 'Keine Server-URL konfiguriert.' }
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
  return { status: 'error', message: 'Ungültige Server-Antwort. Daten bleiben lokal.' }
}

/**
 * POSTs the batch to `/api/sync`.
 *
 * @returns {Promise<{ack: Object}|{failure: Object}>} the parsed acknowledgement
 *   or the user-facing failure result.
 */
async function uploadBatch(baseUrl, settings, batch) {
  let response
  try {
    response = await fetchWithTimeout(
      `${baseUrl}/api/sync`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...authHeaders(settings.syncSecret),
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
    message:
      count === 0
        ? 'Keine ausstehenden Daten – Server-Kontakt erfolgreich.'
        : `${count} Datensätze synchronisiert.`,
  }
}

async function runSync() {
  const settings = await getSettings()

  const blocked = blockedSyncResult(settings)
  if (blocked) return blocked

  const baseUrl = normalizeServerUrl(settings.serverUrl)
  const batch = await buildSnapshot()

  const upload = await uploadBatch(baseUrl, settings, batch)
  if (upload.failure) return upload.failure
  if (!hasAckShape(upload.ack)) return invalidAckResult()

  return finishSync(settings, batch, upload.ack)
}

/** Whether a sync run is currently in flight. */
export function isSyncInflight() {
  return inflight !== null
}

/**
 * Connection test against `GET /api/health`. Throws an Error with a
 * user-readable message on failure; never touches local data.
 */
export async function testConnection({ serverUrl, syncSecret } = {}) {
  const baseUrl = normalizeServerUrl(serverUrl)
  if (!baseUrl) {
    throw new Error('Keine Server-URL konfiguriert.')
  }

  let response
  try {
    response = await fetchWithTimeout(
      `${baseUrl}/api/health`,
      { method: 'GET', headers: authHeaders(syncSecret) },
      HEALTH_TIMEOUT_MS
    )
  } catch (error) {
    if (error?.name === 'AbortError') {
      throw new Error('Zeitüberschreitung – Server nicht erreichbar.')
    }
    throw new Error('Server nicht erreichbar.')
  }

  if (!response.ok) {
    throw new Error(`Server antwortet mit HTTP ${response.status}.`)
  }

  const data = await response.json().catch(() => null)
  if (data?.status !== 'ok') {
    throw new Error('Unerwartete Antwort vom Server.')
  }
  return true
}

/**
 * Runs one sync. Concurrent calls share the in-flight run (inflight guard).
 *
 * Success marks exactly the acknowledged IDs as `synced` (Keep-and-Mark, never
 * delete) and persists `lastSyncAt`/`lastSyncCount`. Any failure leaves every
 * local record unchanged (pending) and returns a readable message.
 */
export function syncNow() {
  if (inflight) return inflight
  inflight = runSync().finally(() => {
    inflight = null
  })
  return inflight
}
