import { getDB } from '../db/database.js'
import { generateUUID } from '../logic/uuid.js'

function newId() {
  return generateUUID()
}

export async function getAllShots() {
  const db = await getDB()
  return db.getAll('shots')
}

export async function getShot(id) {
  const db = await getDB()
  return db.get('shots', id)
}

export async function getShotsBySession(sessionId) {
  const db = await getDB()
  return db.getAllFromIndex('shots', 'bySession', sessionId)
}

export async function getPendingShots() {
  const db = await getDB()
  return db.getAllFromIndex('shots', 'bySyncStatus', 'pending')
}

export async function createShot({ sessionId, clubId, clubName, targetDistance, actualDistance, unit, mode }) {
  const db = await getDB()
  const shot = {
    id: newId(),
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

/**
 * Marks exactly the given shots as synced after a server ACK. Never deletes;
 * unacknowledged shots stay pending.
 */
export async function markShotsSynced(ids) {
  if (!ids?.length) return
  const db = await getDB()
  const transaction = db.transaction('shots', 'readwrite')
  for (const id of ids) {
    const shot = await transaction.store.get(id)
    if (shot && shot.syncStatus !== 'synced') {
      await transaction.store.put({ ...shot, syncStatus: 'synced' })
    }
  }
  await transaction.done
}
