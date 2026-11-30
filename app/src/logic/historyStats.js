/**
 * History scoring: rates every session against its own immutable threshold and
 * produces the KPI row plus the per-row result of the history view.
 */

import { isWithinTolerance } from './stats.js'
import { formatDistance } from './units.js'
import { t } from '../i18n/index.js'

/** The identity of a threshold, used to decide whether it is uniform. */
function toleranceKey(tolerance) {
  return `${tolerance.toleranceMode}|${tolerance.tolerance}|${tolerance.toleranceUnit}`
}

function groupShotsBySession(shots) {
  const bySession = new Map()
  for (const shot of shots ?? []) {
    if (!shot?.sessionId) continue
    if (!bySession.has(shot.sessionId)) bySession.set(shot.sessionId, [])
    bySession.get(shot.sessionId).push(shot)
  }
  return bySession
}

/** Splits sessions into completed ones and a count of the still open ones. */
function splitByEnded(sessions) {
  const completed = []
  let openSessionCount = 0
  for (const session of sessions ?? []) {
    if (!session) continue
    if (session.endedAt) completed.push(session)
    else openSessionCount += 1
  }
  return { completed, openSessionCount }
}

/** Adds up the scores of all completed sessions and resolves their threshold. */
function summarizeCompleted(completed, shotsBySession, displayUnit) {
  const toleranceKeys = new Set()
  let representativeTolerance = null
  const totals = {
    shotCount: 0,
    scorableShotCount: 0,
    withinCount: 0,
    unscoredShotCount: 0,
  }

  for (const session of completed) {
    const score = scoreSessionShots(session, shotsBySession.get(session.id) ?? [], displayUnit)
    totals.shotCount += score.shotCount
    totals.scorableShotCount += score.scorableShotCount
    totals.withinCount += score.withinCount
    totals.unscoredShotCount += score.unscoredShotCount
    // Only a session that actually contributes a scorable shot can make the
    // threshold mixed; an empty session with an old threshold must not.
    if (score.scorableShotCount > 0 && score.tolerance) {
      toleranceKeys.add(toleranceKey(score.tolerance))
      representativeTolerance ??= score.tolerance
    }
  }

  const hasUniformTolerance = toleranceKeys.size === 1
  return {
    ...totals,
    hasUniformTolerance,
    toleranceLabel:
      hasUniformTolerance && representativeTolerance
        ? formatTolerance(representativeTolerance, displayUnit)
        : null,
  }
}

/**
 * The tolerance a session was played with, or `null` when it is missing or
 * unusable (legacy rows written before the session carried its own threshold).
 * Only the session's own values count – the current settings are the default
 * for *new* sessions and must never re-score old shots.
 */
export function sessionTolerance(session) {
  const toleranceMode = session?.toleranceMode ?? 'absolute'
  const tolerance = Number(session?.tolerance)
  if (!Number.isFinite(tolerance) || tolerance <= 0) return null
  const toleranceUnit = session?.toleranceUnit ?? session?.unit
  if (!toleranceUnit) return null
  return { toleranceMode, tolerance, toleranceUnit }
}

/** `1 Schlag`, `2 Schläge`, `0 Schläge` in the active language. */
export function pluralShots(count) {
  return t('common.shots', { count })
}

/**
 * `± 5,5 yd` for an absolute threshold, `± 5 %` for a relative one. The value is
 * converted into the active display unit for display only, exactly like a
 * distance; the stored session keeps its own unit.
 */
export function formatTolerance(tolerance, displayUnit) {
  const { toleranceMode, tolerance: value, toleranceUnit } = tolerance
  if (toleranceMode === 'percent') {
    return `± ${formatDistance(value, toleranceUnit, toleranceUnit)} %`
  }
  const unit = displayUnit ?? toleranceUnit
  return `± ${formatDistance(value, toleranceUnit, unit)} ${unit}`
}

/**
 * Scores the shots of one session against the session's own threshold. This is
 * the single place the per-session hit decision is made; the KPI row and the
 * per-row result both go through it.
 *
 * @param {Object} session - Session row (carries its own tolerance).
 * @param {Array} sessionShots - Shots that belong to this session.
 * @param {string} displayUnit - Active display unit (e.g. 'yd' or 'm').
 * @returns {{ shotCount: number, scorableShotCount: number, withinCount: number, unscoredShotCount: number, tolerance: Object|null }}
 */
export function scoreSessionShots(session, sessionShots, displayUnit) {
  const tolerance = sessionTolerance(session)
  let scorableShotCount = 0
  let withinCount = 0
  let unscoredShotCount = 0

  for (const shot of sessionShots ?? []) {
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
    shotCount: (sessionShots ?? []).length,
    scorableShotCount,
    withinCount,
    unscoredShotCount,
    tolerance,
  }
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
 * The hit rate names its basis (`scorableShotCount` and `withinCount`) and the
 * threshold, but only when that threshold is the same for every session that
 * contributes a scorable shot – a single `± 5,5 yd` over mixed thresholds would
 * lie. `openSessionCount` keeps running sessions out of the cards while still
 * letting the view reconcile list and numbers.
 *
 * There is deliberately no average deviation across sessions: it would mix
 * clubs, targets and units into a number without meaning.
 *
 * @param {Array} sessions - Sessions from IndexedDB.
 * @param {Array} shots - All shots; only those of completed sessions count.
 * @param {string} displayUnit - Active display unit (e.g. 'yd' or 'm').
 * @returns {{
 *   sessionCount: number,
 *   shotCount: number,
 *   scorableShotCount: number,
 *   withinCount: number,
 *   withinThresholdPercent: number|null,
 *   unscoredShotCount: number,
 *   openSessionCount: number,
 *   hasUniformTolerance: boolean,
 *   toleranceLabel: string|null,
 * }}
 */
export function computeHistoryStats(sessions, shots, displayUnit) {
  const { completed, openSessionCount } = splitByEnded(sessions)
  const summary = summarizeCompleted(completed, groupShotsBySession(shots), displayUnit)

  return {
    sessionCount: completed.length,
    shotCount: summary.shotCount,
    scorableShotCount: summary.scorableShotCount,
    withinCount: summary.withinCount,
    withinThresholdPercent:
      summary.scorableShotCount === 0
        ? null
        : Math.round((summary.withinCount / summary.scorableShotCount) * 100),
    unscoredShotCount: summary.unscoredShotCount,
    openSessionCount,
    hasUniformTolerance: summary.hasUniformTolerance,
    toleranceLabel: summary.toleranceLabel,
  }
}

/**
 * The result a single history row carries, derived from the same per-session
 * hit decision as the KPI row.
 *
 * - scored: `X von Y in Schwelle` (X inside, Y scorable)
 * - legacy: `N Schlag/Schläge · ohne Schwelle` (no usable threshold)
 * - empty:  `keine Schläge`
 *
 * @param {Object} session - Session row.
 * @param {Array} shots - All shots; only this session's are used.
 * @param {string} displayUnit - Active display unit.
 * @returns {{ kind: 'scored'|'legacy'|'empty', label: string, shotCount: number, scorableShotCount: number, withinCount: number }}
 */
export function computeSessionResult(session, shots, displayUnit) {
  const sessionShots = (shots ?? []).filter((shot) => shot?.sessionId === session?.id)

  if (sessionShots.length === 0) {
    return {
      kind: 'empty',
      label: t('sessions.noShots'),
      shotCount: 0,
      scorableShotCount: 0,
      withinCount: 0,
    }
  }

  const score = scoreSessionShots(session, sessionShots, displayUnit)
  if (!score.tolerance) {
    return {
      kind: 'legacy',
      label: `${pluralShots(sessionShots.length)} · ${t('stats.hitrateNoThreshold')}`,
      shotCount: sessionShots.length,
      scorableShotCount: 0,
      withinCount: 0,
    }
  }

  return {
    kind: 'scored',
    label: t('sessions.resultScored', {
      within: score.withinCount,
      scorable: score.scorableShotCount,
    }),
    shotCount: sessionShots.length,
    scorableShotCount: score.scorableShotCount,
    withinCount: score.withinCount,
  }
}
