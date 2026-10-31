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
