/**
 * Club-list derivations for the settings screens: ordering and the displayed
 * distance range of a club in the active unit. Ordering uses the active
 * language's collation.
 */
import { compareLocale } from '../i18n/format.js'
import { displayValue } from '../logic/units.js'

/** Ascending by displayed min distance, then max distance, then name. */
export function sortClubs(clubs, unit) {
  return [...clubs].sort((a, b) => {
    const aMin = displayValue(a.minDistance, a.unit, unit)
    const bMin = displayValue(b.minDistance, b.unit, unit)
    if (aMin !== bMin) return aMin - bMin
    const aMax = displayValue(a.maxDistance, a.unit, unit)
    const bMax = displayValue(b.maxDistance, b.unit, unit)
    if (aMax !== bMax) return aMax - bMax
    return compareLocale(a.name, b.name)
  })
}

/** Display range of one club in the active unit, e.g. "60–110 yd". */
export function formatClubRange(club, unit) {
  const min = displayValue(club.minDistance, club.unit, unit)
  const max = displayValue(club.maxDistance, club.unit, unit)
  return `${min}–${max} ${unit}`
}
