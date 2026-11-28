/**
 * Seeds records straight into IndexedDB, bypassing the UI. This is the attack
 * path the security spec proves against: club names (and the session/shot
 * copies of them) can arrive from the sync server, so the local database is
 * not a trusted source. The app must have been loaded once so the database
 * and its stores exist.
 */
export async function seedSecurityData(page, { clubs = [], sessions = [], shots = [] }) {
  return page.evaluate(
    async ({ clubs, sessions, shots }) => {
      const openDb = () =>
        new Promise((resolve, reject) => {
          const request = indexedDB.open('wedge-game')
          request.onerror = () => reject(request.error)
          request.onsuccess = () => resolve(request.result)
        })
      const put = (db, store, record) =>
        new Promise((resolve, reject) => {
          const tx = db.transaction(store, 'readwrite')
          tx.objectStore(store).put(record)
          tx.oncomplete = () => resolve()
          tx.onerror = () => reject(tx.error)
          tx.onabort = () => reject(tx.error)
        })

      const db = await openDb()
      for (const club of clubs) await put(db, 'clubs', club)
      for (const session of sessions) await put(db, 'sessions', session)
      for (const shot of shots) await put(db, 'shots', shot)
      db.close()
      return true
    },
    { clubs, sessions, shots }
  )
}