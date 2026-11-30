import { formatNumber } from '../i18n/format.js'

const YD_TO_M = 0.9144

export function ydToM(yd) {
  return yd * YD_TO_M
}

export function mToYd(m) {
  return m / YD_TO_M
}

export function convert(distance, fromUnit, toUnit) {
  if (fromUnit === toUnit) {
    return distance
  }
  if (fromUnit === 'yd' && toUnit === 'm') {
    return ydToM(distance)
  }
  if (fromUnit === 'm' && toUnit === 'yd') {
    return mToYd(distance)
  }
  throw new Error(`Unsupported unit conversion: ${fromUnit} -> ${toUnit}`)
}

export function displayValue(distance, fromUnit, displayUnit) {
  return Math.round(convert(distance, fromUnit, displayUnit))
}

/**
 * Formats a distance for display with the active language's decimal separator
 * and at most `maxFractionDigits` decimal places (no trailing zero fraction).
 * Only the shown value is converted; the stored record keeps its own unit and
 * magnitude.
 */
export function formatDistance(value, fromUnit, toUnit, { maxFractionDigits = 1 } = {}) {
  return formatNumber(convert(value, fromUnit, toUnit), { maximumFractionDigits: maxFractionDigits })
}
