/**
 * Sessions store: one practice session per club and range. The session carries
 * its immutable tolerance, so old shots are never re-scored by later settings.
 */

import { getDB } from '../db/database.js'
import { generateUUID } from '../logic/uuid.js'
import { findStaleOpenSessions, STALE_SESSION_MAX_AGE_MS } from '../logic/staleSessions.js'
import { getAllShots } from './shotsRepo.js'
import { markRecordsSynced } from './markSynced.js'

/** All sessions. */
export async function getAllSessions() {
  const db = await getDB()
  return db.getAll('sessions')
}

/** The session with `id`, or `undefined`. */
export async function getSession(id) {
  const db = await getDB()
  return db.get('sessions', id)
}

/**
 * Starts a pending session with a fresh id.
 *
 * `toleranceMode` is 'absolute' (tolerance in toleranceUnit) or 'percent'
 * (tolerance is a share of the target distance); toleranceUnit is always the
 * session unit so exports and sync can fill the column uniformly.
 */
export async function createSession({
  clubId,
  clubName,
  mode,
  rangeMin,
  rangeMax,
  unit,
  toleranceMode,
  tolerance,
  toleranceUnit,
}) {
  const db = await getDB()
  const session = {
    id: generateUUID(),
    clubId,
    clubName,
    mode,
    rangeMin,
    rangeMax,
    unit,
    toleranceMode,
    tolerance,
    toleranceUnit,
    startedAt: new Date().toISOString(),
    endedAt: null,
    syncStatus: 'pending',
  }
  await db.put('sessions', session)
  return session
}

/** Applies `updates` to the stored session and marks the result pending. */
export async function updateSession(id, updates) {
  const db = await getDB()
  const existing = await db.get('sessions', id)
  if (!existing) {
    throw new Error(`Session ${id} not found`)
  }
  const session = { ...existing, ...updates, id, syncStatus: 'pending' }
  await db.put('sessions', session)
  return session
}

/** Ends the session with `id` now. */
export async function endSession(id) {
  return updateSession(id, { endedAt: new Date().toISOString() })
}

/**
 * Closes orphaned open sessions (browser back, app kill, crash) whose last
 * activity is older than `maxAgeMs`, with `endedAt` = that last activity.
 * Local only; the update marks each session `pending` so the next sync carries
 * the late end to the server. Idempotent: closed sessions are not open anymore,
 * so a second call changes nothing. Returns the number of sessions closed.
 */
export async function closeStaleSessions({
  now = new Date(),
  maxAgeMs = STALE_SESSION_MAX_AGE_MS,
} = {}) {
  const [sessions, shots] = await Promise.all([getAllSessions(), getAllShots()])
  const stale = findStaleOpenSessions(sessions, shots, { now, maxAgeMs })
  for (const { id, endedAt } of stale) {
    await updateSession(id, { endedAt })
  }
  return stale.length
}

/** Deletes the session with `id`; its shots are left in place. */
export async function deleteSession(id) {
  const db = await getDB()
  await db.delete('sessions', id)
}

/** Marks exactly the given sessions as synced after a server ACK. */
export async function markSessionsSynced(ids) {
  return markRecordsSynced('sessions', ids)
}
