/**
 * Local CSV export: builds the export document for one session or for all
 * stored sessions from IndexedDB and hands it to the download. Fully local, no
 * server involved.
 */

import { getAllSessions, getSession } from '../repos/sessionsRepo.js'
import { getAllShots, getShotsBySession } from '../repos/shotsRepo.js'
import { buildCsv, sessionCsvFileName, allSessionsCsvFileName } from '../logic/csv.js'
import { downloadCsv } from './download.js'

function newestFirst(a, b) {
  return String(b.startedAt ?? '').localeCompare(String(a.startedAt ?? ''))
}

function groupShotsBySession(shots) {
  const shotsBySession = new Map()
  for (const shot of shots) {
    const list = shotsBySession.get(shot.sessionId)
    if (list) {
      list.push(shot)
    } else {
      shotsBySession.set(shot.sessionId, [shot])
    }
  }
  return shotsBySession
}

/**
 * Exports exactly the shots of one session. A session without shots produces
 * a header-only file.
 *
 * @param {string} sessionId
 * @param {{download?: typeof downloadCsv}} [options]
 * @returns {Promise<{ok: true, fileName: string, rowCount: number, csv: string}>}
 */
export async function exportSessionCsv(sessionId, { download = downloadCsv } = {}) {
  const [session, shots] = await Promise.all([getSession(sessionId), getShotsBySession(sessionId)])
  if (!session) {
    throw new Error(`Session ${sessionId} not found`)
  }

  const csv = buildCsv([{ session, shots }])
  const fileName = sessionCsvFileName(session)
  if (download) download(csv, fileName)

  return { ok: true, fileName, rowCount: shots.length, csv }
}

/**
 * Exports all locally stored sessions (synced and unsynced) into one file,
 * newest session first. Without any session no file is produced; the caller
 * shows a hint instead (`ok: false`).
 *
 * @param {{download?: typeof downloadCsv}} [options]
 * @returns {Promise<{ok: boolean, reason?: string, fileName?: string, rowCount?: number, csv?: string}>}
 */
export async function exportAllSessionsCsv({ download = downloadCsv } = {}) {
  const [sessions, allShots] = await Promise.all([getAllSessions(), getAllShots()])
  if (sessions.length === 0) {
    return { ok: false, reason: 'no-sessions', rowCount: 0 }
  }

  const shotsBySession = groupShotsBySession(allShots)
  const entries = [...sessions]
    .sort(newestFirst)
    .map((session) => ({ session, shots: shotsBySession.get(session.id) ?? [] }))

  const csv = buildCsv(entries)
  const fileName = allSessionsCsvFileName()
  if (download) download(csv, fileName)

  const rowCount = entries.reduce((count, entry) => count + entry.shots.length, 0)
  return { ok: true, fileName, rowCount, csv }
}
