import { describe, it, expect } from 'vitest'
import {
  computeHistoryStats,
  computeSessionResult,
  formatTolerance,
  pluralShots,
} from './historyStats.js'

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

/** Fields an older assertion may not care about; keeps `toEqual` readable. */
function baseStats(overrides = {}) {
  return {
    sessionCount: 0,
    shotCount: 0,
    scorableShotCount: 0,
    withinCount: 0,
    withinThresholdPercent: null,
    unscoredShotCount: 0,
    openSessionCount: 0,
    hasUniformTolerance: false,
    toleranceLabel: null,
    ...overrides,
  }
}

describe('computeHistoryStats', () => {
  it('counts completed sessions and their shots', () => {
    const sessions = [makeSession(), makeSession({ id: 'session-2', clubName: 'PW' })]
    const shots = [
      makeShot(),
      makeShot({ id: 'shot-2', sessionId: 'session-2', targetDistance: 100, actualDistance: 98 }),
    ]

    expect(computeHistoryStats(sessions, shots, 'yd')).toEqual(
      baseStats({
        sessionCount: 2,
        shotCount: 2,
        scorableShotCount: 2,
        withinCount: 2,
        withinThresholdPercent: 100,
        hasUniformTolerance: true,
        toleranceLabel: '± 5 yd',
      })
    )
  })

  it('excludes open sessions and their shots, but counts them as open', () => {
    const sessions = [makeSession(), makeSession({ id: 'session-open', endedAt: null })]
    const shots = [makeShot(), makeShot({ id: 'shot-open', sessionId: 'session-open' })]

    expect(computeHistoryStats(sessions, shots, 'yd')).toMatchObject({
      sessionCount: 1,
      shotCount: 1,
      openSessionCount: 1,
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
      makeShot({
        id: 'shot-legacy',
        sessionId: 'session-legacy',
        targetDistance: 100,
        actualDistance: 60,
      }),
    ]

    const stats = computeHistoryStats(sessions, shots, 'yd')
    expect(stats.sessionCount).toBe(2)
    expect(stats.shotCount).toBe(2)
    expect(stats.scorableShotCount).toBe(1)
    expect(stats.unscoredShotCount).toBe(1)
    // The legacy session does not make the one real threshold non-uniform.
    expect(stats.hasUniformTolerance).toBe(true)
    expect(stats.toleranceLabel).toBe('± 5 yd')
    // Only the one scorable shot counts, so the legacy miss cannot lower it.
    expect(stats.withinThresholdPercent).toBe(100)
  })

  it('returns null instead of 0 % when nothing is scorable', () => {
    const sessions = [makeSession({ tolerance: null })]
    const shots = [makeShot()]

    const stats = computeHistoryStats(sessions, shots, 'yd')
    expect(stats.withinThresholdPercent).toBeNull()
    expect(stats.unscoredShotCount).toBe(1)
    expect(stats.hasUniformTolerance).toBe(false)
    expect(stats.toleranceLabel).toBeNull()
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

    const stats = computeHistoryStats(sessions, shots, 'yd')
    expect(stats.withinThresholdPercent).toBe(50)
    expect(stats.withinCount).toBe(2)
    expect(stats.scorableShotCount).toBe(4)
  })

  it('scores every shot against the threshold of its own session', () => {
    // Same 6 yd deviation: outside session A's 5 yd, inside session B's 10 yd.
    const sessions = [makeSession(), makeSession({ id: 'session-2', tolerance: 10 })]
    const shots = [
      makeShot({ targetDistance: 80, actualDistance: 74 }),
      makeShot({ id: 'shot-2', sessionId: 'session-2', targetDistance: 80, actualDistance: 74 }),
    ]

    const stats = computeHistoryStats(sessions, shots, 'yd')
    expect(stats.withinThresholdPercent).toBe(50)
    // Different values: no single number may be named.
    expect(stats.hasUniformTolerance).toBe(false)
    expect(stats.toleranceLabel).toBeNull()
  })

  it('treats a different unit as a different threshold', () => {
    const sessions = [
      makeSession(),
      // 5 m is not the same threshold as 5 yd even though both are "5".
      makeSession({ id: 'session-2', tolerance: 5, toleranceUnit: 'm' }),
    ]
    const shots = [
      makeShot(),
      makeShot({ id: 'shot-2', sessionId: 'session-2', targetDistance: 80, actualDistance: 78, unit: 'm' }),
    ]

    const stats = computeHistoryStats(sessions, shots, 'yd')
    expect(stats.hasUniformTolerance).toBe(false)
    expect(stats.toleranceLabel).toBeNull()
  })

  it('treats a different mode as a different threshold', () => {
    const sessions = [
      makeSession(),
      makeSession({ id: 'session-2', toleranceMode: 'percent', tolerance: 5 }),
    ]
    const shots = [
      makeShot(),
      makeShot({ id: 'shot-2', sessionId: 'session-2', targetDistance: 80, actualDistance: 78 }),
    ]

    expect(computeHistoryStats(sessions, shots, 'yd').hasUniformTolerance).toBe(false)
  })

  it('shows the threshold in the active display unit', () => {
    // 5 m shown in yards is 5,5 yd – converted for display only.
    const sessions = [makeSession({ tolerance: 5, toleranceUnit: 'm' })]

    const stats = computeHistoryStats(sessions, [makeShot({ unit: 'm', targetDistance: 73, actualDistance: 71 })], 'yd')
    expect(stats.toleranceLabel).toBe('± 5,5 yd')
  })

  it('names a percent threshold as a percentage', () => {
    const sessions = [makeSession({ toleranceMode: 'percent', tolerance: 8 })]

    const stats = computeHistoryStats(sessions, [makeShot()], 'yd')
    expect(stats.toleranceLabel).toBe('± 8 %')
  })

  it('ignores the threshold of a session without scorable shots', () => {
    const sessions = [
      makeSession(),
      // No shots at all: its old 10 yd threshold must not turn the row mixed.
      makeSession({ id: 'session-empty', tolerance: 10 }),
    ]

    const stats = computeHistoryStats(sessions, [makeShot()], 'yd')
    expect(stats.hasUniformTolerance).toBe(true)
    expect(stats.toleranceLabel).toBe('± 5 yd')
  })

  it('ignores shots whose session is not loaded or has no end', () => {
    const sessions = [makeSession()]
    const shots = [makeShot(), makeShot({ id: 'orphan', sessionId: 'unknown' })]

    expect(computeHistoryStats(sessions, shots, 'yd').shotCount).toBe(1)
  })

  it('handles empty input', () => {
    expect(computeHistoryStats([], [], 'yd')).toEqual(baseStats())
  })
})

describe('computeSessionResult', () => {
  it('labels a scored session as X von Y in Schwelle', () => {
    const session = makeSession()
    const shots = [
      makeShot(),
      makeShot({ id: 'shot-2', actualDistance: 90 }),
    ]

    expect(computeSessionResult(session, shots, 'yd')).toMatchObject({
      kind: 'scored',
      label: '1 von 2 in Schwelle',
      withinCount: 1,
      scorableShotCount: 2,
    })
  })

  it('scores a session only against its own threshold', () => {
    // 6 yd off is outside 5 yd …
    const shots = [makeShot({ targetDistance: 80, actualDistance: 74 })]
    expect(computeSessionResult(makeSession(), shots, 'yd').label).toBe('0 von 1 in Schwelle')
    // … and inside 10 yd.
    expect(computeSessionResult(makeSession({ tolerance: 10 }), shots, 'yd').label).toBe(
      '1 von 1 in Schwelle'
    )
  })

  it('labels legacy rows without a threshold', () => {
    const session = makeSession({ tolerance: undefined, toleranceUnit: undefined })
    expect(computeSessionResult(session, [makeShot()], 'yd')).toMatchObject({
      kind: 'legacy',
      label: '1 Schlag · ohne Schwelle',
    })
    expect(computeSessionResult(session, [makeShot(), makeShot({ id: 'shot-2' })], 'yd').label).toBe(
      '2 Schläge · ohne Schwelle'
    )
  })

  it('labels an empty session', () => {
    expect(computeSessionResult(makeSession(), [], 'yd')).toMatchObject({
      kind: 'empty',
      label: 'keine Schläge',
    })
  })

  it('only uses the shots of its own session', () => {
    const shots = [makeShot(), makeShot({ id: 'shot-2', sessionId: 'session-2' })]
    expect(computeSessionResult(makeSession(), shots, 'yd').label).toBe('1 von 1 in Schwelle')
  })
})

describe('pluralShots', () => {
  it('uses the singular only for one', () => {
    expect(pluralShots(0)).toBe('0 Schläge')
    expect(pluralShots(1)).toBe('1 Schlag')
    expect(pluralShots(2)).toBe('2 Schläge')
  })
})

describe('formatTolerance', () => {
  it('formats absolute and percent thresholds', () => {
    expect(
      formatTolerance({ toleranceMode: 'absolute', tolerance: 5.5, toleranceUnit: 'yd' }, 'yd')
    ).toBe('± 5,5 yd')
    expect(
      formatTolerance({ toleranceMode: 'percent', tolerance: 5, toleranceUnit: 'yd' }, 'yd')
    ).toBe('± 5 %')
  })
})
