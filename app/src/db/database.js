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
 *
 * `toleranceMode` ('absolute' | 'percent') and `tolerance` (distance in
 * `toleranceUnit` or percent of the target) are copied from the settings at
 * session start, may be overridden in the setup, and never change afterwards.
 * Only record fields were added after v1 – no store/index migration needed.
 */

import { openDB } from 'idb'

const DB_NAME = 'wedge-game'
const DB_VERSION = 1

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
