import { describe, it, expect } from 'vitest'
import { computeHistoryStats } from './historyStats.js'

function makeSession(overrides = {}) {
  return {
    id: 'session-1',
    clubName: 'SW',
    unit: 'yd',
    toleranceMode: 'absolute',
    tolerance: 5,
    toleranceUnit: 'yd',
    startedAt: '2026-10-31T10:00:00.000Z',
    endedAt: '2026-10-31T10:30:00.000Z',
    ...overrides,
  }
}

function makeShot(overrides = {}) {
  return {
    id: 'shot-1',
    sessionId: 'session-1',
    targetDistance: 80,
    actualDistance: 78,
    unit: 'yd',
    ...overrides,
  }
}

describe('computeHistoryStats', () => {
  it('counts completed sessions and their shots', () => {
    const sessions = [
      makeSession(),
      makeSession({ id: 'session-2', clubName: 'PW' }),
    ]
    const shots = [
      makeShot(),
      makeShot({ id: 'shot-2', sessionId: 'session-2', targetDistance: 100, actualDistance: 98 }),
    ]

    expect(computeHistoryStats(sessions, shots, 'yd')).toEqual({
      sessionCount: 2,
      shotCount: 2,
      withinThresholdPercent: 100,
      unscoredShotCount: 0,
    })
  })

  it('excludes open sessions and their shots', () => {
    const sessions = [
      makeSession(),
      makeSession({ id: 'session-open', endedAt: null }),
    ]
    const shots = [
      makeShot(),
      makeShot({ id: 'shot-open', sessionId: 'session-open' }),
    ]

    expect(computeHistoryStats(sessions, shots, 'yd')).toMatchObject({
      sessionCount: 1,
      shotCount: 1,
      withinThresholdPercent: 100,
    })
  })

  it('counts legacy shots as shots but not in the hit rate', () => {
    const sessions = [
      makeSession(),
      makeSession({ id: 'session-legacy', tolerance: undefined, toleranceUnit: undefined }),
    ]
    const shots = [
      makeShot(),
      makeShot({ id: 'shot-legacy', sessionId: 'session-legacy', targetDistance: 100, actualDistance: 60 }),
    ]

    const stats = computeHistoryStats(sessions, shots, 'yd')
    expect(stats.sessionCount).toBe(2)
    expect(stats.shotCount).toBe(2)
    expect(stats.unscoredShotCount).toBe(1)
    // Only the one scorable shot counts, so the legacy miss cannot lower it.
    expect(stats.withinThresholdPercent).toBe(100)
  })

  it('returns null instead of 0 % when nothing is scorable', () => {
    const sessions = [makeSession({ tolerance: null })]
    const shots = [makeShot()]

    const stats = computeHistoryStats(sessions, shots, 'yd')
    expect(stats.withinThresholdPercent).toBeNull()
    expect(stats.unscoredShotCount).toBe(1)
  })

  it('weights the hit rate over shots instead of averaging session percentages', () => {
    // Session A: 1/1 inside. Session B: 1/3 inside. Mean of percentages would
    // be 67 %, the weighted rate is 2/4 = 50 %.
    const sessions = [makeSession(), makeSession({ id: 'session-2' })]
    const shots = [
      makeShot(),
      makeShot({ id: 'b1', sessionId: 'session-2', targetDistance: 100, actualDistance: 98 }),
      makeShot({ id: 'b2', sessionId: 'session-2', targetDistance: 100, actualDistance: 80 }),
      makeShot({ id: 'b3', sessionId: 'session-2', targetDistance: 100, actualDistance: 70 }),
    ]

    expect(computeHistoryStats(sessions, shots, 'yd').withinThresholdPercent).toBe(50)
  })

  it('scores every shot against the threshold of its own session', () => {
    // Same 6 yd deviation: outside session A's 5 yd, inside session B's 10 yd.
    const sessions = [
      makeSession(),
      makeSession({ id: 'session-2', tolerance: 10 }),
    ]
    const shots = [
      makeShot({ targetDistance: 80, actualDistance: 74 }),
      makeShot({ id: 'shot-2', sessionId: 'session-2', targetDistance: 80, actualDistance: 74 }),
    ]

    const stats = computeHistoryStats(sessions, shots, 'yd')
    expect(stats.withinThresholdPercent).toBe(50)
  })

  it('ignores shots whose session is not loaded or has no end', () => {
    const sessions = [makeSession()]
    const shots = [
      makeShot(),
      makeShot({ id: 'orphan', sessionId: 'unknown' }),
    ]

    expect(computeHistoryStats(sessions, shots, 'yd').shotCount).toBe(1)
  })

  it('handles empty input', () => {
    expect(computeHistoryStats([], [], 'yd')).toEqual({
      sessionCount: 0,
      shotCount: 0,
      withinThresholdPercent: null,
      unscoredShotCount: 0,
    })
  })
})
