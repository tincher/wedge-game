import { isWithinTolerance } from './stats.js'

/**
 * The tolerance a session was played with, or `null` when it is missing or
 * unusable (legacy rows written before the session carried its own threshold).
 * Only the session's own values count – the current settings are the default
 * for *new* sessions and must never re-score old shots.
 */
function sessionTolerance(session) {
  const toleranceMode = session?.toleranceMode ?? 'absolute'
  const tolerance = Number(session?.tolerance)
  if (!Number.isFinite(tolerance) || tolerance <= 0) return null
  const toleranceUnit = session?.toleranceUnit ?? session?.unit
  if (!toleranceUnit) return null
  return { toleranceMode, tolerance, toleranceUnit }
}

/**
 * KPI row of the history hub, computed purely from the locally loaded data.
 *
 * Only completed sessions (`endedAt` set) count. Every shot is checked against
 * the immutable threshold of *its own* session; the hit rate is weighted over
 * all scorable shots (`round(within / scorable × 100)`), never the mean of the
 * per-session percentages. Sessions without a valid threshold (legacy data)
 * still count as sessions and shots, but not in the hit rate – their shots are
 * reported as `unscoredShotCount` so the view can explain that quietly.
 *
 * There is deliberately no average deviation across sessions: it would mix
 * clubs, targets and units into a number without meaning.
 *
 * @param {Array} sessions - Sessions from IndexedDB.
 * @param {Array} shots - All shots; only those of completed sessions count.
 * @param {string} displayUnit - Active display unit (e.g. 'yd' or 'm').
 * @returns {{ sessionCount: number, shotCount: number, withinThresholdPercent: number|null, unscoredShotCount: number }}
 */
export function computeHistoryStats(sessions, shots, displayUnit) {
  const completed = new Map()
  for (const session of sessions ?? []) {
    if (session?.endedAt) completed.set(session.id, session)
  }

  let shotCount = 0
  let scorableShotCount = 0
  let withinCount = 0
  let unscoredShotCount = 0

  for (const shot of shots ?? []) {
    const session = completed.get(shot?.sessionId)
    if (!session) continue
    shotCount += 1

    const tolerance = sessionTolerance(session)
    if (!tolerance) {
      unscoredShotCount += 1
      continue
    }

    scorableShotCount += 1
    const unit = displayUnit ?? shot.unit ?? 'yd'
    if (isWithinTolerance(shot, { ...tolerance, displayUnit: unit })) {
      withinCount += 1
    }
  }

  return {
    sessionCount: completed.size,
    shotCount,
    withinThresholdPercent:
      scorableShotCount === 0 ? null : Math.round((withinCount / scorableShotCount) * 100),
    unscoredShotCount,
  }
}
