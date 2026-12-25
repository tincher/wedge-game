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
    expect(numberToWord(300)).toBe('dreihundert')
    expect(numberToWord(350)).toBe('dreihundertfünfzig')
    expect(numberToWord(400)).toBe('vierhundert')
    expect(numberToWord(450)).toBe('vierhundertfünfzig')
  })

  it('returns null outside 1–450', () => {
    expect(numberToWord(0)).toBeNull()
    expect(numberToWord(451)).toBeNull()
    expect(numberToWord(-5)).toBeNull()
    expect(numberToWord(1.5)).toBeNull()
  })

  it('converts German number words 1–450 (round trip through the parser)', async () => {
    const { extractCandidates } = await import('./numberParser.js')
    for (let n = 1; n <= MAX_NUMBER_WORD; n++) {
      const word = numberToWord(n)
      expect(word, `numberToWord(${n})`).toBeTruthy()
      expect(extractCandidates(word, 'de'), `"${word}"`).toEqual([n])
    }
  })

  it('converts English number words 1–450 (round trip through the parser)', async () => {
    const { extractCandidates } = await import('./numberParser.js')
    for (let n = 1; n <= MAX_NUMBER_WORD; n++) {
      const word = numberToWord(n, 'en')
      expect(word, `numberToWord(${n}, 'en')`).toBeTruthy()
      expect(extractCandidates(word, 'en'), `"${word}"`).toEqual([n])
    }
    expect(numberToWord(73, 'en')).toBe('seventy three')
    expect(numberToWord(105, 'en')).toBe('one hundred five')
    expect(numberToWord(250, 'en')).toBe('two hundred fifty')
    expect(numberToWord(300, 'en')).toBe('three hundred')
    expect(numberToWord(350, 'en')).toBe('three hundred fifty')
    expect(numberToWord(400, 'en')).toBe('four hundred')
    expect(numberToWord(450, 'en')).toBe('four hundred fifty')
    expect(numberToWord(0, 'en')).toBeNull()
    expect(numberToWord(451, 'en')).toBeNull()
  })
})

describe('buildNumberGrammar', () => {
  it('has exactly 451 entries (450 numbers + [unk])', () => {
    const grammar = buildNumberGrammar()
    expect(grammar).toHaveLength(451)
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
      'dreihundert',
      'dreihundertfünfzig',
      'vierhundert',
      'vierhundertfünfzig',
    ]) {
      expect(grammar.has(word)).toBe(true)
    }
  })

  it('builds the English grammar with compounds and the short hundred idiom', () => {
    const grammar = new Set(buildNumberGrammar('en'))
    for (const word of [
      'one',
      'nine',
      'ten',
      'twenty',
      'seventy three',
      'one hundred five',
      'two hundred fifty',
      'three hundred fifty',
      'four hundred fifty',
      'two thirty',
      'one fifteen',
      'four fifty',
    ]) {
      expect(grammar.has(word), word).toBe(true)
    }
    expect(grammar.has('dreiundsiebzig')).toBe(false)
    expect(grammar.has('[unk]')).toBe(true)
    expect(grammar.size).toBeGreaterThan(451)
  })

  it('is JSON-serialisable', () => {
    const grammar = buildNumberGrammar()
    const roundTrip = JSON.parse(JSON.stringify(grammar))
    expect(roundTrip).toEqual(grammar)
  })
})
