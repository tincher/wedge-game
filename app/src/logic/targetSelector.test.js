import { describe, it, expect, vi } from 'vitest'
import { createTargetSelector } from './targetSelector.js'

/** Model whose whole weight sits on one distance (metres). */
function singleBinModel(clubId, distance) {
  return {
    club_id: clubId,
    unit: 'm',
    weights: [{ distance, weight: 1 }],
  }
}

function modelWith(weights) {
  return { club_id: 'club-1', unit: 'm', weights }
}

describe('TargetSelector', () => {
  it('announces the model distance in the display unit (80 m → 87 yd)', () => {
    const selector = createTargetSelector({
      getModel: (clubId) => singleBinModel(clubId, 80),
    })

    const drawn = selector.selectTarget('club-1', 60, 110, 'yd')

    expect(drawn).toEqual({ distance: 87, source: 'model' })
  })

  it('keeps the model distance in metres for a metre display', () => {
    const selector = createTargetSelector({
      getModel: (clubId) => singleBinModel(clubId, 80),
    })

    expect(selector.selectTarget('club-1', 55, 100, 'm')).toEqual({
      distance: 80,
      source: 'model',
    })
  })

  it('draws weighted and reports the model source', () => {
    const payload = modelWith([
      { distance: 80, weight: 0.5 },
      { distance: 100, weight: 0.5 },
    ])
    const random = vi.fn(() => 0.25)
    const drawInteger = vi.fn(() => 60)
    const selector = createTargetSelector({ getModel: () => payload, random, drawInteger })

    const drawn = selector.selectTarget('club-1', 60, 110, 'm')

    expect(random).toHaveBeenCalledTimes(1)
    expect(drawInteger).not.toHaveBeenCalled()
    expect(drawn).toEqual({ distance: 80, source: 'model' })
  })

  it('falls back to the uniform range without a model', () => {
    const drawInteger = vi.fn(() => 73)
    const random = vi.fn(() => 0.5)
    const selector = createTargetSelector({ getModel: () => null, drawInteger, random })

    const drawn = selector.selectTarget('club-1', 60, 110, 'yd')

    expect(drawInteger).toHaveBeenCalledWith(60, 110)
    expect(random).not.toHaveBeenCalled()
    expect(drawn).toEqual({ distance: 73, source: 'random' })
  })

  it('draws uniformly in the configured range without a model (default source)', () => {
    const selector = createTargetSelector({ getModel: () => null })
    const counts = new Map()
    for (let index = 0; index < 5000; index += 1) {
      const { distance, source } = selector.selectTarget('club-1', 60, 70, 'yd')
      expect(source).toBe('random')
      expect(Number.isInteger(distance)).toBe(true)
      expect(distance).toBeGreaterThanOrEqual(60)
      expect(distance).toBeLessThanOrEqual(70)
      counts.set(distance, (counts.get(distance) ?? 0) + 1)
    }
    // Exactly uniform over the inclusive range: 11 values, ~455 draws each.
    expect(counts.size).toBe(11)
    for (const count of counts.values()) {
      expect(count).toBeGreaterThan(350)
    }
  })

  it('asks for the model of the announced club only', () => {
    const getModel = vi.fn((clubId) =>
      clubId === 'club-2' ? singleBinModel(clubId, 100) : null
    )
    const selector = createTargetSelector({ getModel, drawInteger: () => 60 })

    expect(selector.selectTarget('club-1', 60, 110, 'm').source).toBe('random')
    expect(selector.selectTarget('club-2', 60, 110, 'm')).toEqual({
      distance: 100,
      source: 'model',
    })
    expect(getModel.mock.calls).toEqual([['club-1'], ['club-2']])
  })

  it('falls back to random when the model bins are unusable', () => {
    const selector = createTargetSelector({
      getModel: () => modelWith([{ distance: 80, weight: 0 }]),
      drawInteger: () => 64,
    })

    expect(selector.selectTarget('club-1', 60, 110, 'yd')).toEqual({
      distance: 64,
      source: 'random',
    })
  })

  it('reuses the prepared CDF for an unchanged payload', () => {
    const payload = modelWith([{ distance: 80, weight: 1 }])
    const selector = createTargetSelector({ getModel: () => payload })
    const first = selector.selectTarget('club-1', 60, 110, 'm')
    const second = selector.selectTarget('club-1', 60, 110, 'm')
    expect(first).toEqual(second)
    expect(first.distance).toBe(80)
  })
})
