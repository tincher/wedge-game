/**
 * Clubs store: the user's bag. Every write marks the club `pending` so the next
 * sync uploads it.
 */

import { getDB } from '../db/database.js'
import { generateUUID } from '../logic/uuid.js'
import { markRecordsSynced } from './markSynced.js'

/** All clubs. */
export async function getAllClubs() {
  const db = await getDB()
  return db.getAll('clubs')
}

/** The club with `id`, or `undefined`. */
export async function getClub(id) {
  const db = await getDB()
  return db.get('clubs', id)
}

/** Creates a pending club with a fresh id. */
export async function createClub({ name, minDistance, maxDistance, unit }) {
  const db = await getDB()
  const club = {
    id: generateUUID(),
    name,
    minDistance,
    maxDistance,
    unit,
    syncStatus: 'pending',
  }
  await db.put('clubs', club)
  return club
}

/** Applies `updates` to the stored club and marks the result pending. */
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

/** Deletes the club with `id`; sessions and shots keep their stored club data. */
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

/** Marks exactly the given clubs as synced after a server ACK. */
export async function markClubsSynced(ids) {
  return markRecordsSynced('clubs', ids)
}
