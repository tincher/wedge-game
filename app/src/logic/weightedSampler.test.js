import { describe, it, expect } from 'vitest'
import { buildCdf, cryptoUniform, modelRange, sampleDistance } from './weightedSampler.js'

/** Weights over 60–110 m with one clearly dominant distance (80 m). */
const WEIGHTS = [
  { distance: 60, weight: 0.05 },
  { distance: 70, weight: 0.1 },
  { distance: 80, weight: 0.7 },
  { distance: 90, weight: 0.1 },
  { distance: 100, weight: 0.05 },
]

describe('buildCdf', () => {
  it('accumulates and normalizes the weights', () => {
    const cdf = buildCdf([
      { distance: 80, weight: 0.25 },
      { distance: 90, weight: 0.75 },
    ])
    expect(cdf.distances).toEqual([80, 90])
    expect(cdf.cumulative).toEqual([0.25, 1])
  })

  it('normalizes weights that do not sum to exactly 1', () => {
    const cdf = buildCdf([
      { distance: 80, weight: 1 },
      { distance: 90, weight: 1 },
    ])
    expect(cdf.cumulative).toEqual([0.5, 1])
  })

  it('rejects unusable weight lists', () => {
    expect(buildCdf([])).toBeNull()
    expect(buildCdf(undefined)).toBeNull()
    expect(buildCdf([{ distance: 80, weight: 0 }])).toBeNull()
    expect(buildCdf([{ distance: 80, weight: -1 }])).toBeNull()
    expect(buildCdf([{ distance: 'x', weight: 1 }])).toBeNull()
  })
})

describe('sampleDistance', () => {
  it('draws deterministically from an injected random sequence', () => {
    const cdf = buildCdf(WEIGHTS)
    // Cumulative: 0.05, 0.15, 0.85, 0.95, 1
    // Values sit inside a bin, not on its edge: normalization can leave an edge
    // a rounding step above its nominal value.
    const sequence = [0.01, 0.04, 0.06, 0.14, 0.16, 0.5, 0.84, 0.86, 0.94, 0.96, 0.999]
    const drawn = sequence.map((value) => sampleDistance(cdf, () => value))
    expect(drawn).toEqual([60, 60, 70, 70, 80, 80, 80, 90, 90, 100, 100])
  })

  it('treats an out-of-range random value as the last bin', () => {
    const cdf = buildCdf(WEIGHTS)
    expect(sampleDistance(cdf, () => 1)).toBe(100)
    expect(sampleDistance(cdf, () => -1)).toBe(60)
    expect(sampleDistance(cdf, () => Number.NaN)).toBe(100)
  })

  it('follows the weights over 20,000 draws within rough tolerance bands', () => {
    const cdf = buildCdf(WEIGHTS)
    const counts = new Map()
    const draws = 20000
    for (let index = 0; index < draws; index += 1) {
      const distance = sampleDistance(cdf)
      counts.set(distance, (counts.get(distance) ?? 0) + 1)
    }

    for (const { distance, weight } of WEIGHTS) {
      const share = (counts.get(distance) ?? 0) / draws
      // Rough bands only (design: no hard statistical thresholds). A 0.7 weight
      // must clearly dominate, a 0.05 weight must stay rare.
      expect(share, `${distance} m`).toBeGreaterThan(weight - 0.03)
      expect(share, `${distance} m`).toBeLessThan(weight + 0.03)
    }
    // The most frequent distance is announced significantly more often.
    expect(counts.get(80)).toBeGreaterThan(counts.get(60) * 3)
  })

  it('always returns a distance covered by the model', () => {
    const cdf = buildCdf(WEIGHTS)
    const distances = new Set(cdf.distances)
    for (let index = 0; index < 2000; index += 1) {
      expect(distances.has(sampleDistance(cdf))).toBe(true)
    }
  })
})

describe('cryptoUniform', () => {
  it('stays inside [0, 1)', () => {
    for (let index = 0; index < 1000; index += 1) {
      const value = cryptoUniform()
      expect(value).toBeGreaterThanOrEqual(0)
      expect(value).toBeLessThan(1)
    }
  })
})

describe('modelRange', () => {
  it('reports the covered range in the model unit', () => {
    expect(modelRange(WEIGHTS)).toEqual({ min: 60, max: 100 })
    expect(modelRange([])).toBeNull()
    expect(modelRange(undefined)).toBeNull()
  })
})
