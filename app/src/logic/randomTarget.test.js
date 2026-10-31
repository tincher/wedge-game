import { describe, it, expect } from 'vitest'
import { randomInteger } from './randomTarget.js'

describe('randomInteger', () => {
  it('returns values within the requested range', () => {
    for (let i = 0; i < 200; i++) {
      const value = randomInteger(60, 110)
      expect(value).toBeGreaterThanOrEqual(60)
      expect(value).toBeLessThanOrEqual(110)
      expect(Number.isInteger(value)).toBe(true)
    }
  })

  it('returns min when min equals max', () => {
    expect(randomInteger(42, 42)).toBe(42)
  })

  it('throws for invalid ranges', () => {
    expect(() => randomInteger(10, 5)).toThrow()
    expect(() => randomInteger(1.5, 5)).toThrow()
  })

  it('produces a roughly uniform distribution over many draws', () => {
    const buckets = new Map()
    const min = 1
    const max = 5
    const draws = 5000
    for (let i = 0; i < draws; i++) {
      const value = randomInteger(min, max)
      buckets.set(value, (buckets.get(value) ?? 0) + 1)
    }

    const expected = draws / (max - min + 1)
    for (let value = min; value <= max; value++) {
      const count = buckets.get(value) ?? 0
      const deviation = Math.abs(count - expected) / expected
      expect(deviation).toBeLessThan(0.15)
    }
  })
})
