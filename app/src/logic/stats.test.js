import { describe, it, expect } from 'vitest'
import { computeStats } from './stats.js'

describe('computeStats', () => {
  it('calculates total and per-club metrics in yards', () => {
    const shots = [
      { clubId: 'sw', clubName: 'SW', targetDistance: 80, actualDistance: 82, unit: 'yd' },
      { clubId: 'sw', clubName: 'SW', targetDistance: 80, actualDistance: 79, unit: 'yd' },
      { clubId: 'gw', clubName: 'GW', targetDistance: 100, actualDistance: 110, unit: 'yd' },
    ]

    const { total, byClub } = computeStats(shots, { threshold: 5, thresholdUnit: 'm', displayUnit: 'yd' })

    // 5 m ≈ 5.47 yd -> rounded to 5 yd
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

    const { total } = computeStats(shots, { threshold: 5, thresholdUnit: 'm', displayUnit: 'm' })
    expect(total.count).toBe(1)
    // |73-75| yd = 2 yd -> 1.8288 m -> rounded 2 m, within threshold 5 m
    expect(total.withinThreshold).toBe(1)
    expect(total.averageDeviation).toBe(2)
  })

  it('returns zero metrics for empty shots', () => {
    const { total, byClub } = computeStats([], { threshold: 5, thresholdUnit: 'm', displayUnit: 'yd' })
    expect(total.count).toBe(0)
    expect(total.withinThreshold).toBe(0)
    expect(total.withinThresholdPercent).toBe(0)
    expect(total.averageDeviation).toBe(0)
    expect(byClub).toHaveLength(0)
  })
})
