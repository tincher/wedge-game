import { describe, it, expect, beforeEach } from 'vitest'
import {
  HITRATE_EXPLANATION_KEY,
  rememberHitrateExplanation,
  safeLocalStorage,
  wasHitrateExplanationShown,
} from './firstRunHints.js'

function memoryStorage(initial = {}) {
  const values = new Map(Object.entries(initial))
  return {
    getItem: (key) => (values.has(key) ? values.get(key) : null),
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: (key) => values.delete(key),
  }
}

describe('firstRunHints', () => {
  beforeEach(() => {
    globalThis.localStorage?.clear()
  })

  it('reports an unset marker as not shown', () => {
    expect(wasHitrateExplanationShown(memoryStorage())).toBe(false)
  })

  it('round-trips the marker through a storage', () => {
    const storage = memoryStorage()

    rememberHitrateExplanation(storage)

    expect(storage.getItem(HITRATE_EXPLANATION_KEY)).toBe('1')
    expect(wasHitrateExplanationShown(storage)).toBe(true)
  })

  it('uses localStorage by default and resets when it is cleared', () => {
    expect(safeLocalStorage()).toBe(globalThis.localStorage)
    expect(wasHitrateExplanationShown()).toBe(false)

    rememberHitrateExplanation()
    expect(wasHitrateExplanationShown()).toBe(true)

    globalThis.localStorage.clear()
    expect(wasHitrateExplanationShown()).toBe(false)
  })

  it('treats a storage without the methods as not shown and does not throw', () => {
    expect(wasHitrateExplanationShown({})).toBe(false)
    expect(() => rememberHitrateExplanation({})).not.toThrow()
  })

  it('survives a storage that throws (private mode, quota)', () => {
    const throwing = {
      getItem: () => {
        throw new Error('denied')
      },
      setItem: () => {
        throw new Error('denied')
      },
    }

    expect(wasHitrateExplanationShown(throwing)).toBe(false)
    expect(() => rememberHitrateExplanation(throwing)).not.toThrow()
  })
})
