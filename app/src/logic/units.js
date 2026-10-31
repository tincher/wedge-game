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
