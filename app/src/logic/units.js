/**
 * Distance units: conversion between yards and metres plus German number
 * formatting. Stored records keep their own unit and magnitude; only the shown
 * value is converted and rounded.
 */

const YD_TO_M = 0.9144

const decimalFormatters = new Map()

function decimalFormatter(maxFractionDigits) {
  let formatter = decimalFormatters.get(maxFractionDigits)
  if (!formatter) {
    formatter = new Intl.NumberFormat('de-DE', {
      maximumFractionDigits: maxFractionDigits,
      minimumFractionDigits: 0,
    })
    decimalFormatters.set(maxFractionDigits, formatter)
  }
  return formatter
}

/** Yards to metres. */
export function ydToM(yd) {
  return yd * YD_TO_M
}

/** Metres to yards. */
export function mToYd(m) {
  return m / YD_TO_M
}

/** Converts `distance` from `fromUnit` to `toUnit`; throws for other units. */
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

/** Rounded whole number of display units. */
export function displayValue(distance, fromUnit, displayUnit) {
  return Math.round(convert(distance, fromUnit, displayUnit))
}

/**
 * Formats a distance for display with a German decimal comma and at most
 * `maxFractionDigits` decimal places (no trailing ",0").
 */
export function formatDistance(value, fromUnit, toUnit, { maxFractionDigits = 1 } = {}) {
  return decimalFormatter(maxFractionDigits).format(convert(value, fromUnit, toUnit))
}
