import { getSettings, updateSettings } from '../repos/settingsRepo.js'
import { getAllClubs, markClubsSynced } from '../repos/clubsRepo.js'
import { getAllSessions, markSessionsSynced } from '../repos/sessionsRepo.js'
import { getAllShots, markShotsSynced } from '../repos/shotsRepo.js'
import { runRetentionCleanup } from './retention.js'
import { t } from '../i18n/index.js'

const SYNC_TIMEOUT_MS = 15000
const HEALTH_TIMEOUT_MS = 15000

/**
 * Returns the explicit sync base URL or `null` when it is not configured.
 * There is deliberately no same-origin `/api` fallback: an empty URL means
 * "not configured", and only http(s) URLs are accepted.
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

export function isPending(record) {
  return (record?.syncStatus ?? 'pending') !== 'synced'
}

/**
 * Snapshot of everything that still needs an upload, in FK order:
 * clubs → sessions → shots. Records are mapped to the server payload without
 * local-only fields. New shots recorded during an upload are not part of this
 * snapshot and stay pending.
 */
export async function buildSnapshot() {
  const [clubs, sessions, shots, settings] = await Promise.all([
    getAllClubs(),
    getAllSessions(),
    getAllShots(),
    getSettings(),
  ])

  return {
    // Settings are push-only: the language is sent so a server can mirror the
    // device's choice, but nothing here is ever read back over it.
    settings: {
      language: settings.language ?? null,
    },
    clubs: clubs.filter(isPending).map((club) => ({
      id: club.id,
      name: club.name,
      minDistance: club.minDistance,
      maxDistance: club.maxDistance,
      unit: club.unit,
    })),
    sessions: sessions.filter(isPending).map((session) => ({
      id: session.id,
      clubId: session.clubId,
      clubName: session.clubName,
      mode: session.mode,
      rangeMin: session.rangeMin,
      rangeMax: session.rangeMax,
      unit: session.unit,
      toleranceMode: session.toleranceMode,
      tolerance: session.tolerance,
      toleranceUnit: session.toleranceUnit,
      startedAt: session.startedAt,
      endedAt: session.endedAt ?? null,
    })),
    shots: shots.filter(isPending).map((shot) => ({
      id: shot.id,
      sessionId: shot.sessionId,
      clubId: shot.clubId,
      clubName: shot.clubName,
      targetDistance: shot.targetDistance,
      actualDistance: shot.actualDistance,
      unit: shot.unit,
      mode: shot.mode,
      createdAt: shot.createdAt,
    })),
  }
}

async function fetchWithTimeout(url, options, timeoutMs) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    return await fetch(url, { ...options, signal: controller.signal })
  } finally {
    clearTimeout(timer)
  }
}

/**
 * Headers shared by every server request (sync, health, export): the Bearer
 * secret when one is configured. There is no `Accept-Language`: server error
 * texts are English for every request (see server-message-localization).
 *
 * @param {string} [secret]
 * @returns {Record<string, string>}
 */
export function serverHeaders(secret) {
  return secret ? { Authorization: `Bearer ${secret}` } : {}
}

/**
 * Connection test against `GET /api/health`. Throws an Error with a
 * user-readable message on failure; never touches local data.
 */
export async function testConnection({ serverUrl, syncSecret } = {}) {
  const baseUrl = normalizeServerUrl(serverUrl)
  if (!baseUrl) {
    throw new Error(t('errors.sync.noServerUrl'))
  }

  let response
  try {
    response = await fetchWithTimeout(
      `${baseUrl}/api/health`,
      { method: 'GET', headers: serverHeaders(syncSecret) },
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

function describeError(error, responseStatus) {
  if (responseStatus === 401 || responseStatus === 403) {
    // No HTTP code in the lead: the action is the message (app-startup,
    // "Sync-Fehler ist ein ruhiger, schließbarer Hinweis").
    return t('errors.sync.rejected')
  }
  if (responseStatus) {
    return t('errors.sync.serverError', { status: responseStatus })
  }
  if (error?.name === 'AbortError') {
    return t('errors.sync.syncTimeout')
  }
  if (error instanceof TypeError) {
    return t('errors.sync.syncUnreachable')
  }
  if (error instanceof Error && error.message) {
    return t('errors.sync.withDetail', { message: error.message })
  }
  return t('errors.sync.failed')
}

function assertAckShape(ack) {
  return (
    ack &&
    Array.isArray(ack.ackedClubIds) &&
    Array.isArray(ack.ackedSessionIds) &&
    Array.isArray(ack.ackedShotIds)
  )
}

let inflight = null

export function isSyncInflight() {
  return inflight !== null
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

async function runSync() {
  const settings = await getSettings()

  if (!settings.syncEnabled) {
    return { status: 'disabled', message: t('sync.disabled') }
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { status: 'offline', message: t('errors.sync.offline') }
  }

  const baseUrl = normalizeServerUrl(settings.serverUrl)
  if (!baseUrl) {
    return { status: 'unconfigured', message: t('errors.sync.noServerUrl') }
  }

  const batch = await buildSnapshot()
  let response
  try {
    response = await fetchWithTimeout(
      `${baseUrl}/api/sync`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...serverHeaders(settings.syncSecret),
        },
        body: JSON.stringify(batch),
      },
      SYNC_TIMEOUT_MS
    )
  } catch (error) {
    return { status: 'error', message: describeError(error) }
  }

  if (!response.ok) {
    return {
      status: 'error',
      code: response.status,
      message: describeError(null, response.status),
    }
  }

  let ack
  try {
    ack = await response.json()
  } catch {
    ack = null
  }
  if (!assertAckShape(ack)) {
    return {
      status: 'error',
      message: t('errors.sync.invalidResponse'),
    }
  }

  // Mark only IDs that were part of this snapshot AND acknowledged by the
  // server – never anything else.
  const sentClubIds = new Set(batch.clubs.map((club) => club.id))
  const sentSessionIds = new Set(batch.sessions.map((session) => session.id))
  const sentShotIds = new Set(batch.shots.map((shot) => shot.id))
  const ackedClubIds = ack.ackedClubIds.filter((id) => sentClubIds.has(id))
  const ackedSessionIds = ack.ackedSessionIds.filter((id) => sentSessionIds.has(id))
  const ackedShotIds = ack.ackedShotIds.filter((id) => sentShotIds.has(id))

  await Promise.all([
    markClubsSynced(ackedClubIds),
    markSessionsSynced(ackedSessionIds),
    markShotsSynced(ackedShotIds),
  ])

  const count = ackedClubIds.length + ackedSessionIds.length + ackedShotIds.length
  await updateSettings({
    lastSyncAt: new Date().toISOString(),
    lastSyncCount: count,
  })

  // Cleanup is only reachable after a successful server contact and the
  // retention module additionally requires "minimal-local".
  const cleanup = await runRetentionCleanup({ settings })

  return {
    status: 'success',
    count,
    acked: {
      clubs: ackedClubIds.length,
      sessions: ackedSessionIds.length,
      shots: ackedShotIds.length,
    },
    cleanup,
    message:
      count === 0
        ? t('sync.noPending')
        : t('sync.synced', { count }),
  }
}
