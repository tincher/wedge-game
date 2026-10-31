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

export async function createSession({ clubId, clubName, mode, rangeMin, rangeMax, unit }) {
  const db = await getDB()
  const session = {
    id: newId(),
    clubId,
    clubName,
    mode,
    rangeMin,
    rangeMax,
    unit,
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
