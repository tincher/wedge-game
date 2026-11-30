/**
 * Retention cleanup for the "minimal-local" storage mode: deletes synced
 * sessions (and their shots) once they are older than the retention window.
 */

import { getAllSessions, deleteSession } from '../repos/sessionsRepo.js'
import { getShotsBySession, deleteShot } from '../repos/shotsRepo.js'

const DAY_MS = 24 * 60 * 60 * 1000

/**
 * A session is beyond the retention window when it started strictly more than
 * `retentionDays` days ago. Invalid dates never qualify (no accidental data
 * loss), and a negative window is ignored.
 */
export function isBeyondRetention(startedAt, retentionDays, now = new Date()) {
  const started = Date.parse(startedAt)
  const days = Number(retentionDays)
  if (!Number.isFinite(started) || !Number.isFinite(days) || days < 0) return false
  return now.getTime() - started > days * DAY_MS
}

/** Deletes one session together with all of its shots. */
async function removeSessionWithShots(session) {
  const shots = await getShotsBySession(session.id)
  for (const shot of shots) {
    await deleteShot(shot.id)
  }
  await deleteSession(session.id)
}

/**
 * Retention cleanup. Only runs for "minimal-local", only removes sessions that
 * are already `synced` (plus their shots), and only when the caller invokes it
 * after a successful server contact. Unsynced data is never touched; the
 * default mode "local-first" returns immediately.
 */
export async function runRetentionCleanup({ settings, now = new Date() } = {}) {
  if (!settings?.syncEnabled) return { removed: 0 }
  if (settings.storageMode !== 'minimal-local') return { removed: 0 }

  const sessions = await getAllSessions()
  let removed = 0

  for (const session of sessions) {
    if (session.syncStatus !== 'synced') continue
    if (!isBeyondRetention(session.startedAt, settings.retentionDays, now)) continue

    await removeSessionWithShots(session)
    removed += 1
  }

  return { removed }
}
