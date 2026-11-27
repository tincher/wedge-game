import { getDB } from '../db/database.js'
import { generateUUID } from '../logic/uuid.js'

function newId() {
  return generateUUID()
}

export async function getAllSessions() {
  const db = await getDB()
  return db.getAll('sessions')
}

export async function getSession(id) {
  const db = await getDB()
  return db.get('sessions', id)
}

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
    id: newId(),
    clubId,
    clubName,
    mode,
    rangeMin,
    rangeMax,
    unit,
    // Immutable failure threshold for this session. `toleranceMode` is
    // 'absolute' (tolerance in toleranceUnit) or 'percent' (tolerance is a
    // share of the target distance); toleranceUnit is always the session unit
    // so exports/sync can fill the column uniformly.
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

export async function endSession(id) {
  return updateSession(id, { endedAt: new Date().toISOString() })
}

export async function deleteSession(id) {
  const db = await getDB()
  await db.delete('sessions', id)
}

/**
 * Marks exactly the given sessions as synced after a server ACK. Never
 * deletes; records stay available offline for history and exports.
 */
export async function markSessionsSynced(ids) {
  if (!ids?.length) return
  const db = await getDB()
  const transaction = db.transaction('sessions', 'readwrite')
  for (const id of ids) {
    const session = await transaction.store.get(id)
    if (session && session.syncStatus !== 'synced') {
      await transaction.store.put({ ...session, syncStatus: 'synced' })
    }
  }
  await transaction.done
}
