/**
 * Opens the Wedge Game IndexedDB and caches the connection for the app's
 * lifetime.
 *
 * Object stores:
 *  - clubs:    { id, name, minDistance, maxDistance, unit }
 *  - settings: { id: "global", unit, thresholdMode, threshold, thresholdUnit,
 *                voiceModels, voiceEnabled, serverUrl, syncEnabled, syncSecret,
 *                storageMode, retentionDays, lastSyncAt, lastSyncCount, language }
 *  - sessions: { id, clubId, clubName, mode, rangeMin, rangeMax, unit,
 *                toleranceMode, tolerance, toleranceUnit, startedAt, endedAt, syncStatus }
 *  - shots:    { id, sessionId, clubId, clubName, targetDistance, actualDistance, unit, mode, createdAt, syncStatus }
 *  - account:  { id: "global", token, email, userId, expiresAt, signedIn }
 *              (the multi-user session token; never mirrored into a draft)
 *  - models:   { clubId, payload, fetchedAt } – unused leftover of the withdrawn
 *              model-inference feature; kept so devices that already opened
 *              that build keep opening (see DB_VERSION)
 *
 * `toleranceMode` ('absolute' | 'percent') and `tolerance` (distance in
 * `toleranceUnit` or percent of the target) are copied from the settings at
 * session start, may be overridden in the setup, and never change afterwards.
 * Only record fields were added after v1 – no store/index migration needed.
 */

import { openDB } from 'idb'

const DB_NAME = 'wedge-game'
// v2 adds the `account` store (multi-user session token), v3 the `models`
// store (downloaded distance models). Both upgrades are purely additive, so an
// existing database keeps every training record. v3 stays even though the
// app no longer reads the `models` store: devices that already opened the
// model-building version must keep opening, and IndexedDB cannot be
// downgraded without deleting their data.
const DB_VERSION = 3

let dbPromise = null

function upgrade(db) {
  if (!db.objectStoreNames.contains('clubs')) {
    db.createObjectStore('clubs', { keyPath: 'id' })
  }

  if (!db.objectStoreNames.contains('settings')) {
    db.createObjectStore('settings', { keyPath: 'id' })
  }

  if (!db.objectStoreNames.contains('sessions')) {
    db.createObjectStore('sessions', { keyPath: 'id' })
  }

  if (!db.objectStoreNames.contains('shots')) {
    const shotStore = db.createObjectStore('shots', { keyPath: 'id' })
    shotStore.createIndex('bySession', 'sessionId', { unique: false })
    shotStore.createIndex('bySyncStatus', 'syncStatus', { unique: false })
  }

  // The account is a separate store on purpose: the session token is a
  // credential and must never travel through the settings record (or its
  // draft mirror), which is exported and synced.
  if (!db.objectStoreNames.contains('account')) {
    db.createObjectStore('account', { keyPath: 'id' })
  }

  // Kept although nothing reads it any more: it is the v3 store, and dropping
  // it would need a fourth version (or a delete of the user's database).
  if (!db.objectStoreNames.contains('models')) {
    db.createObjectStore('models', { keyPath: 'clubId' })
  }
}

/** Opens the database; use `getDB` for the shared connection. */
export async function openWedgeDB() {
  return openDB(DB_NAME, DB_VERSION, { upgrade })
}

/** The shared connection, opened on first use. */
export function getDB() {
  if (!dbPromise) {
    dbPromise = openWedgeDB()
  }
  return dbPromise
}

/** Drops the cached connection so the next `getDB` reopens the database. */
export function resetDBCache() {
  dbPromise = null
}
