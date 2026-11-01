import { openDB } from 'idb'

const DB_NAME = 'wedge-game'
const DB_VERSION = 1

/**
 * Opens the Wedge Game IndexedDB.
 *
 * Object stores:
 *  - clubs:    { id, name, minDistance, maxDistance, unit }
 *  - settings: { id: "global", unit, threshold, thresholdUnit, ttsLang, serverUrl }
 *  - sessions: { id, clubId, clubName, mode, rangeMin, rangeMax, unit, startedAt, endedAt, syncStatus }
 *  - shots:    { id, sessionId, clubId, clubName, targetDistance, actualDistance, unit, mode, createdAt, syncStatus }
 */
export async function openWedgeDB() {
  return openDB(DB_NAME, DB_VERSION, {
    upgrade(db) {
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
    },
  })
}

let dbPromise = null

export function getDB() {
  if (!dbPromise) {
    dbPromise = openWedgeDB()
  }
  return dbPromise
}

export function resetDBCache() {
  dbPromise = null
}
