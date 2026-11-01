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
