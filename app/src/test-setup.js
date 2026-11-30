import 'fake-indexeddb/auto'
import { getDB, resetDBCache } from './db/database.js'
import { changeLanguage } from './i18n/index.js'

beforeEach(async () => {
  // Tests assert the German UI copy; pin the browser language and the active
  // language so a runner with an English locale stays deterministic. Tests
  // that exercise language resolution override both explicitly.
  if (globalThis.navigator) {
    Object.defineProperty(globalThis.navigator, 'language', {
      value: 'de-DE',
      configurable: true,
    })
  }
  await changeLanguage('de')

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
