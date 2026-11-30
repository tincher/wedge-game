/**
 * Shots store: one recorded shot per session. Every write marks the shot
 * `pending` so the next sync uploads it; shots are queried per session and by
 * sync status.
 */

import { getDB } from '../db/database.js'
import { generateUUID } from '../logic/uuid.js'
import { markRecordsSynced } from './markSynced.js'

/** All shots. */
export async function getAllShots() {
  const db = await getDB()
  return db.getAll('shots')
}

/** The shot with `id`, or `undefined`. */
export async function getShot(id) {
  const db = await getDB()
  return db.get('shots', id)
}

/** Shots of one session, in store order. */
export async function getShotsBySession(sessionId) {
  const db = await getDB()
  return db.getAllFromIndex('shots', 'bySession', sessionId)
}

/** Shots that still need an upload. */
export async function getPendingShots() {
  const db = await getDB()
  return db.getAllFromIndex('shots', 'bySyncStatus', 'pending')
}

/** Records a pending shot with a fresh id and the current time. */
export async function createShot({ sessionId, clubId, clubName, targetDistance, actualDistance, unit, mode }) {
  const db = await getDB()
  const shot = {
    id: generateUUID(),
    sessionId,
    clubId,
    clubName,
    targetDistance,
    actualDistance,
    unit,
    mode,
    createdAt: new Date().toISOString(),
    syncStatus: 'pending',
  }
  await db.put('shots', shot)
  return shot
}

/** Applies `updates` to the stored shot and marks the result pending. */
export async function updateShot(id, updates) {
  const db = await getDB()
  const existing = await db.get('shots', id)
  if (!existing) {
    throw new Error(`Shot ${id} not found`)
  }
  const shot = { ...existing, ...updates, id, syncStatus: 'pending' }
  await db.put('shots', shot)
  return shot
}

/** Deletes the shot with `id`. */
export async function deleteShot(id) {
  const db = await getDB()
  await db.delete('shots', id)
}

/**
 * Writes a remembered shot record back unchanged (same id, same values, same
 * `syncStatus`). Used by the summary's undo after a delete: a record that was
 * already synced stays synced, so the restore never triggers a second upload.
 * Other records are not touched.
 */
export async function restoreShot(shot) {
  if (!shot?.id) throw new Error('restoreShot needs a shot with an id')
  const db = await getDB()
  await db.put('shots', shot)
  return shot
}

/** Marks exactly the given shots as synced after a server ACK. */
export async function markShotsSynced(ids) {
  return markRecordsSynced('shots', ids)
}
