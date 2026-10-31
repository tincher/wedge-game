import { displayValue, convert } from './units.js'

function average(values) {
  if (values.length === 0) return 0
  return values.reduce((a, b) => a + b, 0) / values.length
}

function buildStats(shots, thresholdInDisplayUnit) {
  if (shots.length === 0) {
    return {
      count: 0,
      withinThreshold: 0,
      withinThresholdPercent: 0,
      averageDeviation: 0,
    }
  }

  const deviations = shots.map((shot) =>
    displayValue(Math.abs(shot.actualDistance - shot.targetDistance), shot.unit, shot.displayUnit)
  )
  const withinThresholdCount = deviations.filter((d) => d <= thresholdInDisplayUnit).length

  return {
    count: shots.length,
    withinThreshold: withinThresholdCount,
    withinThresholdPercent: Math.round((withinThresholdCount / shots.length) * 100),
    averageDeviation: Math.round(average(deviations)),
  }
}

/**
 * Computes session statistics.
 *
 * @param {Array} shots - Shots with targetDistance, actualDistance, unit, clubId, clubName.
 * @param {Object} options
 * @param {number} options.threshold - Threshold value in thresholdUnit.
 * @param {string} options.thresholdUnit - Unit of the threshold (e.g. 'm').
 * @param {string} options.displayUnit - Active display unit (e.g. 'yd' or 'm').
 */
export function computeStats(shots, { threshold, thresholdUnit, displayUnit }) {
  const thresholdInDisplayUnit = Math.round(convert(threshold, thresholdUnit, displayUnit))

  // Attach the active display unit to each shot for calculations.
  const shotsWithDisplayUnit = shots.map((shot) => ({ ...shot, displayUnit }))

  const total = buildStats(shotsWithDisplayUnit, thresholdInDisplayUnit)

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
    ...buildStats(group.shots, thresholdInDisplayUnit),
    clubId: group.clubId,
    clubName: group.clubName,
  }))

  return { thresholdInDisplayUnit, total, byClub }
}
