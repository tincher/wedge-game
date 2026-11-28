import { expect } from '@playwright/test'

/**
 * Moves a session and its shots into the past by rewriting their timestamps in
 * IndexedDB. This is the only data change the history specs allow: it makes a
 * session's last activity older without faking the UI flow that created it.
 * Returns the written ISO timestamp so a test can assert `endedAt`.
 */
export async function ageSession(page, sessionId, hours = 25) {
  return page.evaluate(
    async ({ id, hours }) => {
      const openDb = () =>
        new Promise((resolve, reject) => {
          const request = indexedDB.open('wedge-game')
          request.onerror = () => reject(request.error)
          request.onsuccess = () => resolve(request.result)
        })
      const readAll = (db, store) =>
        new Promise((resolve, reject) => {
          const request = db.transaction(store, 'readonly').objectStore(store).getAll()
          request.onsuccess = () => resolve(request.result)
          request.onerror = () => reject(request.error)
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
      const sessions = await readAll(db, 'sessions')
      const shots = await readAll(db, 'shots')
      const past = new Date(Date.now() - hours * 60 * 60 * 1000).toISOString()
      const session = sessions.find((row) => row.id === id)
      if (!session) throw new Error(`session ${id} not found`)
      await put(db, 'sessions', { ...session, startedAt: past })
      for (const shot of shots.filter((row) => row.sessionId === id)) {
        await put(db, 'shots', { ...shot, createdAt: past })
      }
      db.close()
      return past
    },
    { id: sessionId, hours }
  )
}

/**
 * Turns a session into the legacy shape written before sessions carried their
 * own threshold: the tolerance fields are missing, so it may count as a
 * session and its shots, but not in the hit rate.
 */
export async function stripSessionTolerance(page, sessionId) {
  return page.evaluate(
    async (id) => {
      const openDb = () =>
        new Promise((resolve, reject) => {
          const request = indexedDB.open('wedge-game')
          request.onerror = () => reject(request.error)
          request.onsuccess = () => resolve(request.result)
        })
      const readAll = (db, store) =>
        new Promise((resolve, reject) => {
          const request = db.transaction(store, 'readonly').objectStore(store).getAll()
          request.onsuccess = () => resolve(request.result)
          request.onerror = () => reject(request.error)
        })
      const put = (db, record) =>
        new Promise((resolve, reject) => {
          const tx = db.transaction('sessions', 'readwrite')
          tx.objectStore('sessions').put(record)
          tx.oncomplete = () => resolve()
          tx.onerror = () => reject(tx.error)
          tx.onabort = () => reject(tx.error)
        })

      const db = await openDb()
      const sessions = await readAll(db, 'sessions')
      const session = sessions.find((row) => row.id === id)
      if (!session) throw new Error(`session ${id} not found`)
      const legacy = { ...session }
      delete legacy.toleranceMode
      delete legacy.tolerance
      delete legacy.toleranceUnit
      await put(db, legacy)
      db.close()
      return true
    },
    sessionId
  )
}

/**
 * Deterministic local timestamp `daysAgo` calendar days ago at `hour:minute`.
 * Computed in Node (same timezone as the browser), so day buckets in the hub
 * ("Heute", "Gestern", …) are unambiguous.
 */
export function localTimestamp(daysAgo, hour = 12, minute = 0) {
  const now = new Date()
  return new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() - daysAgo,
    hour,
    minute
  ).toISOString()
}

/**
 * Writes prepared history fixtures into IndexedDB: clubs, completed or running
 * sessions with their own threshold, and shots. This makes KPI scopes, line
 * results and day/club groups deterministic without replaying the whole UI
 * flow. Reload the page afterwards so the app reads the seeded rows.
 *
 * Each session: `{ id, clubName, clubId?, mode?, rangeMin?, rangeMax?, unit?,
 * toleranceMode?, tolerance?, toleranceUnit?, startedAt, endedAt, shots? }`;
 * each shot: `{ id?, targetDistance, actualDistance, unit? }`.
 */
export async function seedHistory(page, { clubs = [], sessions = [] } = {}) {
  return page.evaluate(
    async ({ clubs, sessions }) => {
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
      for (const club of clubs) {
        await put(db, 'clubs', {
          minDistance: 60,
          maxDistance: 110,
          unit: 'yd',
          ...club,
        })
      }
      for (const session of sessions) {
        const { shots = [], ...row } = session
        await put(db, 'sessions', {
          clubId: 'club-seed',
          mode: 'carry',
          rangeMin: 60,
          rangeMax: 110,
          unit: 'yd',
          toleranceMode: 'absolute',
          tolerance: 5,
          toleranceUnit: 'yd',
          syncStatus: 'synced',
          ...row,
        })
        for (const [index, shot] of shots.entries()) {
          await put(db, 'shots', {
            id: `${row.id}-shot-${index + 1}`,
            sessionId: row.id,
            clubId: row.clubId ?? 'club-seed',
            clubName: row.clubName ?? 'SW',
            mode: row.mode ?? 'carry',
            unit: row.unit ?? 'yd',
            createdAt: row.startedAt,
            syncStatus: 'synced',
            ...shot,
          })
        }
      }
      db.close()
      return sessions.map((session) => session.id)
    },
    { clubs, sessions }
  )
}

/** Reads the session row of `id` from IndexedDB (for end/close assertions). */
export async function readSession(page, sessionId) {
  const sessions = await page.evaluate(
    () =>
      new Promise((resolve, reject) => {
        const request = indexedDB.open('wedge-game')
        request.onerror = () => reject(request.error)
        request.onsuccess = () => {
          const db = request.result
          const getAll = db.transaction('sessions', 'readonly').objectStore('sessions').getAll()
          getAll.onsuccess = () => resolve(getAll.result)
          getAll.onerror = () => reject(getAll.error)
        }
      })
  )
  const session = sessions.find((row) => row.id === sessionId)
  expect(session, `session ${sessionId} exists`).toBeTruthy()
  return session
}
