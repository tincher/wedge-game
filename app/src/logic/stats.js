/**
 * Session statistics: per-shot verdicts and the summary (total plus per club)
 * with the session's own failure threshold.
 */

import { convert, displayValue, formatDistance } from './units.js'

function average(values) {
  if (values.length === 0) return 0
  return values.reduce((a, b) => a + b, 0) / values.length
}

function rawDeviation(shot, displayUnit) {
  return Math.abs(convert(shot.actualDistance, shot.unit, displayUnit) - convert(shot.targetDistance, shot.unit, displayUnit))
}

/**
 * Decides whether a shot is within the session's tolerance.
 *
 * The comparison is exact (no rounding): `absolute` compares the deviation to
 * the threshold converted into the display unit, `percent` compares it to the
 * target distance × tolerance / 100. Both the deviation and the target are
 * converted into the display unit, so the decision does not depend on it.
 */
export function isWithinTolerance(shot, { toleranceMode, tolerance, toleranceUnit, displayUnit }) {
  const deviation = rawDeviation(shot, displayUnit)
  if (toleranceMode === 'percent') {
    const target = convert(shot.targetDistance, shot.unit, displayUnit)
    return deviation <= (target * tolerance) / 100
  }
  const toleranceInDisplayUnit = convert(tolerance, toleranceUnit, displayUnit)
  return deviation <= toleranceInDisplayUnit
}

/**
 * Per-shot verdict for the summary list.
 *
 * The within/outside decision is the exact one from `isWithinTolerance`; the
 * shown amount is the difference of the two displayed (rounded) values, so a
 * row adds up. Only when the exact deviation is below one display unit is the
 * amount written with one decimal place – a failure must never read "0".
 * Direction follows the exact sign, so a sub-unit miss still says which way.
 *
 * Returns `null` for a record whose distances are not finite numbers.
 */
export function shotVerdict(shot, { toleranceMode, tolerance, toleranceUnit, displayUnit }) {
  const target = Number(shot.targetDistance)
  const actual = Number(shot.actualDistance)
  if (!Number.isFinite(target) || !Number.isFinite(actual)) return null

  const options = { toleranceMode, tolerance, toleranceUnit, displayUnit }
  const exactDeviation = rawDeviation(shot, displayUnit)
  const exactDifference =
    convert(actual, shot.unit, displayUnit) - convert(target, shot.unit, displayUnit)

  // Semantic, not a sentence: the view renders it in the active language.
  const direction = exactDifference > 0 ? 'far' : exactDifference < 0 ? 'short' : null

  let amount
  if (exactDeviation === 0) {
    amount = '0'
  } else if (exactDeviation < 1) {
    amount = formatDistance(exactDeviation, displayUnit, displayUnit)
  } else {
    const shownTarget = displayValue(target, shot.unit, displayUnit)
    const shownActual = displayValue(actual, shot.unit, displayUnit)
    amount = String(Math.abs(shownActual - shownTarget))
  }

  return {
    within: isWithinTolerance(shot, options),
    amount,
    direction,
  }
}

function buildStats(shots, tolerance) {
  if (shots.length === 0) {
    return {
      count: 0,
      withinThreshold: 0,
      withinThresholdPercent: 0,
      averageDeviation: 0,
    }
  }

  // The displayed Ø deviation stays rounded per shot; the within/outside
  // decision uses the raw values.
  const deviations = shots.map((shot) => Math.round(rawDeviation(shot, tolerance.displayUnit)))
  const withinThresholdCount = shots.filter((shot) => isWithinTolerance(shot, tolerance)).length

  return {
    count: shots.length,
    withinThreshold: withinThresholdCount,
    withinThresholdPercent: Math.round((withinThresholdCount / shots.length) * 100),
    averageDeviation: Math.round(average(deviations)),
  }
}

/**
 * Computes session statistics with the session's own failure threshold.
 *
 * @param {Array} shots - Shots with targetDistance, actualDistance, unit, clubId, clubName.
 * @param {Object} options
 * @param {'absolute'|'percent'} options.toleranceMode - How tolerance is interpreted.
 * @param {number} options.tolerance - Threshold in toleranceUnit (absolute) or percent.
 * @param {string} options.toleranceUnit - Unit of the absolute threshold (e.g. 'm').
 * @param {string} options.displayUnit - Active display unit (e.g. 'yd' or 'm').
 */
export function computeStats(shots, { toleranceMode, tolerance, toleranceUnit, displayUnit }) {
  const toleranceOptions = { toleranceMode, tolerance, toleranceUnit, displayUnit }

  // Attach the active display unit to each shot for calculations.
  const shotsWithDisplayUnit = shots.map((shot) => ({ ...shot, displayUnit }))

  const total = buildStats(shotsWithDisplayUnit, toleranceOptions)

  const byClubMap = new Map()
  for (const shot of shotsWithDisplayUnit) {
    const key = shot.clubId
    if (!byClubMap.has(key)) {
      byClubMap.set(key, {
        clubId: shot.clubId,
        clubName: shot.clubName,
        shots: [],
      })
    }
    byClubMap.get(key).shots.push(shot)
  }

  const byClub = Array.from(byClubMap.values()).map((group) => ({
    ...buildStats(group.shots, toleranceOptions),
    clubId: group.clubId,
    clubName: group.clubName,
  }))

  return { total, byClub }
}
