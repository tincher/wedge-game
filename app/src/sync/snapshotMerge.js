/**
 * Merge of a server snapshot (``GET /api/data``) into the local database.
 *
 * Records are upserted by their client-generated UUID, so a record that already
 * exists locally is refreshed in place instead of duplicated. Pulled records are
 * marked `synced` because the server is authoritative for them.
 *
 * Pending local records are never overwritten and never deleted: they are the
 * device's own unsynced work and the next push (which runs after the pull)
 * carries them to the server. That keeps the pull from silently discarding a
 * local edit, which a push would otherwise resolve the other way round.
 */

import { getDB } from '../db/database.js'
import { isPending } from './syncPayload.js'

const TRAINING_STORES = ['clubs', 'sessions', 'shots']

/** Whether `value` looks like a snapshot: all three record lists present. */
export function isSnapshotShape(value) {
  return (
    Boolean(value) &&
    Array.isArray(value.clubs) &&
    Array.isArray(value.sessions) &&
    Array.isArray(value.shots)
  )
}

/** Server club → local club record (marked synced). */
export function clubRecord(club) {
  return {
    id: club.id,
    name: club.name,
    minDistance: club.minDistance,
    maxDistance: club.maxDistance,
    unit: club.unit,
    syncStatus: 'synced',
  }
}

/**
 * Server session → local session record (marked synced).
 *
 * A late `endedAt` is never erased: sessions are append-only, so a snapshot
 * without an end keeps a locally stored one (the same rule the server's upsert
 * follows).
 */
export function sessionRecord(session, existing = null) {
  return {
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
    endedAt: session.endedAt ?? existing?.endedAt ?? null,
    syncStatus: 'synced',
  }
}

/** Server shot → local shot record (marked synced). */
export function shotRecord(shot) {
  return {
    id: shot.id,
    sessionId: shot.sessionId,
    clubId: shot.clubId,
    clubName: shot.clubName,
    targetDistance: shot.targetDistance,
    actualDistance: shot.actualDistance,
    unit: shot.unit,
    mode: shot.mode,
    createdAt: shot.createdAt,
    syncStatus: 'synced',
  }
}

/**
 * Writes one snapshot into the local stores in a single transaction.
 *
 * @param {{clubs: object[], sessions: object[], shots: object[]}} snapshot
 * @returns {Promise<{clubs: number, sessions: number, shots: number, kept: number}>}
 *   Number of records written per store and of pending records left untouched.
 */
export async function mergeSnapshot(snapshot) {
  const db = await getDB()
  const transaction = db.transaction(TRAINING_STORES, 'readwrite')
  const clubs = transaction.objectStore('clubs')
  const sessions = transaction.objectStore('sessions')
  const shots = transaction.objectStore('shots')
  const merged = { clubs: 0, sessions: 0, shots: 0, kept: 0 }

  for (const club of snapshot.clubs) {
    if (!club?.id) continue
    const existing = await clubs.get(club.id)
    if (existing && isPending(existing)) {
      merged.kept += 1
      continue
    }
    await clubs.put(clubRecord(club))
    merged.clubs += 1
  }

  for (const session of snapshot.sessions) {
    if (!session?.id) continue
    const existing = await sessions.get(session.id)
    if (existing && isPending(existing)) {
      merged.kept += 1
      continue
    }
    await sessions.put(sessionRecord(session, existing))
    merged.sessions += 1
  }

  for (const shot of snapshot.shots) {
    if (!shot?.id) continue
    const existing = await shots.get(shot.id)
    if (existing && isPending(existing)) {
      merged.kept += 1
      continue
    }
    await shots.put(shotRecord(shot))
    merged.shots += 1
  }

  await transaction.done
  return merged
}
