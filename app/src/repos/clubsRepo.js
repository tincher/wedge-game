import { getDB } from '../db/database.js'
import { generateUUID } from '../logic/uuid.js'

function newId() {
  return generateUUID()
}

export async function getAllClubs() {
  const db = await getDB()
  return db.getAll('clubs')
}

export async function getClub(id) {
  const db = await getDB()
  return db.get('clubs', id)
}

export async function createClub({ name, minDistance, maxDistance, unit }) {
  const db = await getDB()
  const club = {
    id: newId(),
    name,
    minDistance,
    maxDistance,
    unit,
    syncStatus: 'pending',
  }
  await db.put('clubs', club)
  return club
}

export async function updateClub(id, updates) {
  const db = await getDB()
  const existing = await db.get('clubs', id)
  if (!existing) {
    throw new Error(`Club ${id} not found`)
  }
  const club = { ...existing, ...updates, id, syncStatus: 'pending' }
  await db.put('clubs', club)
  return club
}

export async function deleteClub(id) {
  const db = await getDB()
  await db.delete('clubs', id)
}

/**
 * Restores a previously deleted club with its original id (undo). Keeping the
 * id preserves the club references of recorded sessions and shots. The record
 * is marked pending so it re-syncs to the server.
 */
export async function restoreClub(club) {
  const db = await getDB()
  const restored = { ...club, syncStatus: 'pending' }
  await db.put('clubs', restored)
  return restored
}

/**
 * Marks exactly the given clubs as synced (Keep-and-Mark after a server ACK).
 * Never deletes anything; IDs that no longer exist are ignored.
 */
export async function markClubsSynced(ids) {
  if (!ids?.length) return
  const db = await getDB()
  const transaction = db.transaction('clubs', 'readwrite')
  for (const id of ids) {
    const club = await transaction.store.get(id)
    if (club && club.syncStatus !== 'synced') {
      await transaction.store.put({ ...club, syncStatus: 'synced' })
    }
  }
  await transaction.done
}
