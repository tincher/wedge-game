import { describe, it, expect } from 'vitest'
import { computeStats } from './stats.js'

describe('computeStats', () => {
  it('calculates total and per-club metrics in yards', () => {
    const shots = [
      { clubId: 'sw', clubName: 'SW', targetDistance: 80, actualDistance: 82, unit: 'yd' },
      { clubId: 'sw', clubName: 'SW', targetDistance: 80, actualDistance: 79, unit: 'yd' },
      { clubId: 'gw', clubName: 'GW', targetDistance: 100, actualDistance: 110, unit: 'yd' },
    ]

    const { total, byClub } = computeStats(shots, {
      toleranceMode: 'absolute',
      tolerance: 5,
      toleranceUnit: 'm',
      displayUnit: 'yd',
    })

    // 5 m ≈ 5.47 yd -> exact comparison: 2 yd and 1 yd inside, 10 yd outside
    expect(total.count).toBe(3)
    expect(total.withinThreshold).toBe(2)
    expect(total.withinThresholdPercent).toBe(67)
    expect(total.averageDeviation).toBe(4)

    expect(byClub).toHaveLength(2)
    const sw = byClub.find((c) => c.clubId === 'sw')
    expect(sw.count).toBe(2)
    expect(sw.withinThreshold).toBe(2)
    expect(sw.averageDeviation).toBe(2)

    const gw = byClub.find((c) => c.clubId === 'gw')
    expect(gw.count).toBe(1)
    expect(gw.withinThreshold).toBe(0)
    expect(gw.averageDeviation).toBe(10)
  })

  it('calculates metrics in meters', () => {
    const shots = [
      { clubId: 'sw', clubName: 'SW', targetDistance: 75, actualDistance: 73, unit: 'yd' },
    ]

    const { total } = computeStats(shots, {
      toleranceMode: 'absolute',
      tolerance: 5,
      toleranceUnit: 'm',
      displayUnit: 'm',
    })
    expect(total.count).toBe(1)
    // |73-75| yd = 2 yd -> 1.8288 m, within threshold 5 m
    expect(total.withinThreshold).toBe(1)
    expect(total.averageDeviation).toBe(2)
  })

  it('returns zero metrics for empty shots', () => {
    const { total, byClub } = computeStats([], {
      toleranceMode: 'absolute',
      tolerance: 5,
      toleranceUnit: 'm',
      displayUnit: 'yd',
    })
    expect(total.count).toBe(0)
    expect(total.withinThreshold).toBe(0)
    expect(total.withinThresholdPercent).toBe(0)
    expect(total.averageDeviation).toBe(0)
    expect(byClub).toHaveLength(0)
  })

  it('uses the percent tolerance relative to the target distance', () => {
    const shots = [
      { clubId: 'sw', clubName: 'SW', targetDistance: 80, actualDistance: 74, unit: 'yd' },
      { clubId: 'sw', clubName: 'SW', targetDistance: 80, actualDistance: 70, unit: 'yd' },
    ]

    const { total } = computeStats(shots, {
      toleranceMode: 'percent',
      tolerance: 10,
      toleranceUnit: 'yd',
      displayUnit: 'yd',
    })

    // 6 <= 80 * 10 / 100 = 8 -> inside; 10 > 8 -> outside
    expect(total.withinThreshold).toBe(1)
    expect(total.withinThresholdPercent).toBe(50)
  })

  it('decides percent identically in another display unit', () => {
    const shots = [
      { clubId: 'sw', clubName: 'SW', targetDistance: 80, actualDistance: 74, unit: 'yd' },
    ]

    const { total } = computeStats(shots, {
      toleranceMode: 'percent',
      tolerance: 10,
      toleranceUnit: 'yd',
      displayUnit: 'm',
    })

    expect(total.withinThreshold).toBe(1)
  })

  it('treats an absolute deviation equal to the threshold as within', () => {
    const shots = [
      { clubId: 'sw', clubName: 'SW', targetDistance: 80, actualDistance: 75, unit: 'yd' },
    ]

    const { total } = computeStats(shots, {
      toleranceMode: 'absolute',
      tolerance: 5,
      toleranceUnit: 'yd',
      displayUnit: 'yd',
    })

    expect(total.withinThreshold).toBe(1)
  })

  it('uses the exact converted threshold without rounding', () => {
    const shots = [
      // 5.4 yd is outside a rounded 5 yd threshold but inside the exact 5 m
      // threshold (5 m = 5.468... yd).
      { clubId: 'sw', clubName: 'SW', targetDistance: 80, actualDistance: 74.6, unit: 'yd' },
    ]

    const { total } = computeStats(shots, {
      toleranceMode: 'absolute',
      tolerance: 5,
      toleranceUnit: 'm',
      displayUnit: 'yd',
    })

    expect(total.withinThreshold).toBe(1)
    expect(total.averageDeviation).toBe(5)
  })
})
