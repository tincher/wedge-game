import { describe, it, expect } from 'vitest'
import { buildNumberGrammar, numberToWord, MAX_NUMBER_WORD } from './numberWords.js'

describe('numberToWord', () => {
  it('converts units, teens, tens and compounds', () => {
    expect(numberToWord(1)).toBe('eins')
    expect(numberToWord(9)).toBe('neun')
    expect(numberToWord(10)).toBe('zehn')
    expect(numberToWord(11)).toBe('elf')
    expect(numberToWord(12)).toBe('zwölf')
    expect(numberToWord(20)).toBe('zwanzig')
    expect(numberToWord(21)).toBe('einundzwanzig')
    expect(numberToWord(73)).toBe('dreiundsiebzig')
    expect(numberToWord(100)).toBe('hundert')
    expect(numberToWord(105)).toBe('hundertfünf')
    expect(numberToWord(200)).toBe('zweihundert')
    expect(numberToWord(250)).toBe('zweihundertfünfzig')
  })

  it('returns null outside 1–250', () => {
    expect(numberToWord(0)).toBeNull()
    expect(numberToWord(251)).toBeNull()
    expect(numberToWord(-5)).toBeNull()
    expect(numberToWord(1.5)).toBeNull()
  })
})

describe('buildNumberGrammar', () => {
  it('has exactly 251 entries (250 numbers + [unk])', () => {
    const grammar = buildNumberGrammar()
    expect(grammar).toHaveLength(MAX_NUMBER_WORD + 1)
    expect(grammar[grammar.length - 1]).toBe('[unk]')
  })

  it('contains boundary cases', () => {
    const grammar = new Set(buildNumberGrammar())
    for (const word of [
      'eins',
      'neun',
      'zehn',
      'elf',
      'zwölf',
      'zwanzig',
      'einundzwanzig',
      'hundert',
      'hundertfünf',
      'zweihundertfünfzig',
    ]) {
      expect(grammar.has(word)).toBe(true)
    }
  })

  it('is JSON-serialisable', () => {
    const grammar = buildNumberGrammar()
    const roundTrip = JSON.parse(JSON.stringify(grammar))
    expect(roundTrip).toEqual(grammar)
  })
})
