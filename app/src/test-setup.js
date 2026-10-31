import 'fake-indexeddb/auto'
import { getDB, resetDBCache } from './db/database.js'

beforeEach(async () => {
  // Close the previously cached connection so deleteDatabase can proceed.
  try {
    const db = await getDB().catch(() => null)
    if (db && typeof db.close === 'function') {
      db.close()
    }
  } catch {
    // ignore
  }
  resetDBCache()
})

afterEach(async () => {
  try {
    const db = await getDB().catch(() => null)
    if (db && typeof db.close === 'function') {
      db.close()
    }
  } catch {
    // ignore
  }
  resetDBCache()

  const databases = await indexedDB.databases()
  for (const { name } of databases) {
    if (name) {
      indexedDB.deleteDatabase(name)
    }
  }
})
