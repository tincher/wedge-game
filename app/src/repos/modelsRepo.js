/**
 * Locally cached distance models: one record per club.
 *
 * A record is `{ clubId, payload, fetchedAt }` – `payload` is the server's model
 * JSON unchanged (`training-pipeline`), `fetchedAt` is when this device
 * downloaded it. Models are device-local and never synced: the server trains
 * them and stays the source of truth, the app only caches an explicit download
 * so the model works offline.
 */

import { getDB } from '../db/database.js'

/**
 * The cached model payload of `clubId`, or `null` when none was downloaded.
 *
 * @param {string} clubId
 * @returns {Promise<object|null>}
 */
export async function getStoredModel(clubId) {
  if (!clubId) return null
  const db = await getDB()
  const record = await db.get('models', clubId)
  return record?.payload ?? null
}

/** Every cached model record (`{ clubId, payload, fetchedAt }`). */
export async function getAllStoredModels() {
  const db = await getDB()
  return db.getAll('models')
}

/**
 * Stores `payload` under its own club id. A previously cached model of the same
 * club is replaced (loading again is the update path).
 *
 * @param {object} payload - Validated server model JSON with `club_id`.
 * @param {{ fetchedAt?: string }} [options]
 * @returns {Promise<{ clubId: string, payload: object, fetchedAt: string }>}
 */
export async function saveModel(payload, { fetchedAt = new Date().toISOString() } = {}) {
  const clubId = payload?.club_id
  if (!clubId) throw new Error('Model payload has no club_id')
  const record = { clubId, payload, fetchedAt }
  const db = await getDB()
  await db.put('models', record)
  return record
}

/** Drops the cached model of `clubId` (no-op when nothing was cached). */
export async function deleteStoredModel(clubId) {
  const db = await getDB()
  await db.delete('models', clubId)
}
