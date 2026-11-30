/**
 * Stale session detection: finds open sessions whose last activity is older
 * than a maximum age, so the app can close them on start.
 */

/** Default inactivity limit after which an open session counts as stale. */
export const STALE_SESSION_MAX_AGE_MS = 24 * 60 * 60 * 1000

/** Milliseconds of a usable timestamp, or `null` for anything unparseable. */
function timestampMs(value) {
  if (value === null || value === undefined || value === '') return null
  const ms = new Date(value).getTime()
  return Number.isFinite(ms) ? ms : null
}

/** Latest valid shot timestamp per session id. */
function lastShotMsBySession(shots) {
  const bySession = new Map()
  for (const shot of shots ?? []) {
    if (!shot?.sessionId) continue
    const createdAtMs = timestampMs(shot.createdAt)
    if (createdAtMs === null) continue
    const previousMs = bySession.get(shot.sessionId)
    if (previousMs === undefined || createdAtMs > previousMs) {
      bySession.set(shot.sessionId, createdAtMs)
    }
  }
  return bySession
}

/**
 * Finds open sessions that have been inactive for longer than `maxAgeMs`.
 *
 * A session is open while `endedAt` is empty. Its last activity is the latest
 * valid `createdAt` of its own shots; sessions without shots (or without a
 * valid shot timestamp) fall back to `startedAt`. Only strictly older than the
 * limit counts – a session at exactly 24 hours stays open and resumable.
 *
 * The returned `endedAt` is the last activity, not "now": a session abandoned
 * three days ago lands on its actual day in the history. Sessions without any
 * usable timestamp are left untouched, as are shots of other sessions.
 *
 * @returns {Array<{ id: string, endedAt: string }>} the sessions to close
 */
export function findStaleOpenSessions(
  sessions,
  shots,
  { now = Date.now(), maxAgeMs = STALE_SESSION_MAX_AGE_MS } = {}
) {
  const referenceMs = timestampMs(now) ?? Date.now()
  const limitMs = Number.isFinite(maxAgeMs) ? maxAgeMs : STALE_SESSION_MAX_AGE_MS
  const lastActivityBySession = lastShotMsBySession(shots)

  const stale = []
  for (const session of sessions ?? []) {
    if (!session?.id || session.endedAt) continue
    const lastActivityMs =
      lastActivityBySession.get(session.id) ?? timestampMs(session.startedAt)
    if (lastActivityMs === null || lastActivityMs === undefined) continue
    if (referenceMs - lastActivityMs > limitMs) {
      stale.push({ id: session.id, endedAt: new Date(lastActivityMs).toISOString() })
    }
  }
  return stale
}
