import { describe, it, expect } from 'vitest'
import { ydToM, mToYd, convert, displayValue, formatDistance } from './units.js'

describe('units', () => {
  it('converts yards to meters', () => {
    expect(ydToM(1)).toBeCloseTo(0.9144)
    expect(ydToM(100)).toBeCloseTo(91.44)
  })

  it('converts meters to yards', () => {
    expect(mToYd(0.9144)).toBeCloseTo(1)
    expect(mToYd(91.44)).toBeCloseTo(100)
  })

  it('rounds display values to integers', () => {
    expect(displayValue(100, 'yd', 'm')).toBe(91)
    expect(displayValue(91, 'm', 'yd')).toBe(100)
    expect(displayValue(1, 'yd', 'm')).toBe(1)
  })

  it('handles rounding edge cases', () => {
    expect(displayValue(1.5, 'yd', 'm')).toBe(1)
    expect(displayValue(1.6, 'yd', 'm')).toBe(1)
    expect(displayValue(1.7, 'yd', 'm')).toBe(2)
    expect(displayValue(2.4, 'm', 'yd')).toBe(3)
    expect(displayValue(2.5, 'm', 'yd')).toBe(3)
  })

  it('returns same value when units match', () => {
    expect(convert(75, 'yd', 'yd')).toBe(75)
    expect(displayValue(75, 'yd', 'yd')).toBe(75)
  })
})

describe('formatDistance', () => {
  it('formats a converted distance with a German comma and one decimal place', () => {
    expect(formatDistance(5, 'm', 'yd')).toBe('5,5')
    expect(formatDistance(100, 'yd', 'm')).toBe('91,4')
  })

  it('omits a trailing ",0"', () => {
    expect(formatDistance(5, 'yd', 'yd')).toBe('5')
    expect(formatDistance(10, 'm', 'm')).toBe('10')
  })

  it('keeps a small fraction visible instead of rounding to zero', () => {
    expect(formatDistance(0.4, 'yd', 'yd')).toBe('0,4')
  })

  it('honours a caller-chosen maximum of fraction digits', () => {
    expect(formatDistance(5, 'm', 'yd', { maxFractionDigits: 0 })).toBe('5')
  })
})
