import { describe, it, expect } from 'vitest'
import { extractCandidates, filterPlausible, extractDistance } from './numberParser.js'

describe('extractCandidates', () => {
  it('parses digits', () => {
    expect(extractCandidates('73')).toEqual([73])
    expect(extractCandidates('105')).toEqual([105])
    expect(extractCandidates('250')).toEqual([250])
  })

  it('parses digits attached to words', () => {
    expect(extractCandidates('73meter')).toEqual([73])
    expect(extractCandidates('yard105')).toEqual([105])
  })

  it('parses units 0–19', () => {
    expect(extractCandidates('null')).toEqual([])
    expect(extractCandidates('eins')).toEqual([1])
    expect(extractCandidates('eine')).toEqual([1])
    expect(extractCandidates('ein')).toEqual([1])
    expect(extractCandidates('fünf')).toEqual([5])
    expect(extractCandidates('zehn')).toEqual([10])
    expect(extractCandidates('zwölf')).toEqual([12])
    expect(extractCandidates('neunzehn')).toEqual([19])
  })

  it('parses tens', () => {
    expect(extractCandidates('zwanzig')).toEqual([20])
    expect(extractCandidates('dreißig')).toEqual([30])
    expect(extractCandidates('vierzig')).toEqual([40])
    expect(extractCandidates('fünfzig')).toEqual([50])
    expect(extractCandidates('sechzig')).toEqual([60])
    expect(extractCandidates('siebzig')).toEqual([70])
    expect(extractCandidates('achtzig')).toEqual([80])
    expect(extractCandidates('neunzig')).toEqual([90])
  })

  it('parses compound numbers below 100', () => {
    expect(extractCandidates('dreiundsiebzig')).toEqual([73])
    expect(extractCandidates('neunundneunzig')).toEqual([99])
    expect(extractCandidates('fünfundzwanzig')).toEqual([25])
    expect(extractCandidates('achtunddreißig')).toEqual([38])
    expect(extractCandidates('zweiundvierzig')).toEqual([42])
  })

  it('parses hundreds', () => {
    expect(extractCandidates('hundert')).toEqual([100])
    expect(extractCandidates('einhundert')).toEqual([100])
    expect(extractCandidates('zweihundert')).toEqual([200])
    expect(extractCandidates('zweihundertfünfzig')).toEqual([250])
  })

  it('parses hundreds with remainder', () => {
    expect(extractCandidates('hundertfünf')).toEqual([105])
    expect(extractCandidates('hundertdreiundsiebzig')).toEqual([173])
    expect(extractCandidates('zweihundertfünf')).toEqual([205])
    expect(extractCandidates('zweihundertdreiundzwanzig')).toEqual([223])
  })

  it('parses ordinals by stripping suffixes', () => {
    expect(extractCandidates('dreizehnte')).toEqual([13])
    expect(extractCandidates('fünfte')).toEqual([5])
  })

  it('returns multiple candidates in order', () => {
    expect(extractCandidates('eins zwei drei')).toEqual([1, 2, 3])
    expect(extractCandidates('fünfundsiebzig bis achtzig')).toEqual([75, 80])
  })

  it('ignores filler words and punctuation', () => {
    expect(extractCandidates('Ich habe 73 Meter geschlagen.')).toEqual([73])
    expect(extractCandidates('Ungefähr dreiundsiebzig Yards')).toEqual([73])
    expect(extractCandidates('Das war, ca. 105!')).toEqual([105])
  })

  it('returns an empty array for unusable input', () => {
    expect(extractCandidates('')).toEqual([])
    expect(extractCandidates('nur Text')).toEqual([])
    expect(extractCandidates('danke schön')).toEqual([])
  })

  it('ignores values outside 1–250', () => {
    expect(extractCandidates('tausend')).toEqual([])
    expect(extractCandidates('dreihundert')).toEqual([])
    expect(extractCandidates('neunhundertneunundneunzig')).toEqual([])
    expect(extractCandidates('251')).toEqual([])
    expect(extractCandidates('0')).toEqual([])
    expect(extractCandidates('1234')).toEqual([])
  })
})

describe('filterPlausible', () => {
  it('accepts values inside the range', () => {
    expect(filterPlausible([73], 60, 110)).toBe(73)
  })

  it('accepts values within the extended ±20% range', () => {
    expect(filterPlausible([50], 60, 100)).toBe(50)
    expect(filterPlausible([120], 60, 100)).toBe(120)
  })

  it('rejects values outside the extended range', () => {
    expect(filterPlausible([40], 60, 100)).toBeNull()
    expect(filterPlausible([150], 60, 100)).toBeNull()
  })

  it('returns the first plausible value', () => {
    expect(filterPlausible([10, 73, 80], 60, 110)).toBe(73)
  })

  it('returns null for an empty list', () => {
    expect(filterPlausible([], 60, 110)).toBeNull()
  })
})

describe('extractDistance', () => {
  it('returns the first plausible distance from a transcript', () => {
    expect(extractDistance('dreiundsiebzig', 60, 110)).toBe(73)
    expect(extractDistance('Ich habe etwa 85 geschlagen', 60, 110)).toBe(85)
  })

  it('rejects out-of-range values', () => {
    expect(extractDistance('fünf', 60, 110)).toBeNull()
    expect(extractDistance('zweihundert', 60, 110)).toBeNull()
    expect(extractDistance('dreihundert', 60, 110)).toBeNull()
    expect(extractDistance('251', 60, 110)).toBeNull()
  })
})
