import { describe, it, expect } from 'vitest'
import { extractCandidates, filterPlausible, extractDistance, parseTranscript } from './numberParser.js'

describe('extractCandidates', () => {
  it('parses digits', () => {
    expect(extractCandidates('73')).toEqual([73])
    expect(extractCandidates('105')).toEqual([105])
    expect(extractCandidates('250')).toEqual([250])
    expect(extractCandidates('450')).toEqual([450])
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
    expect(extractCandidates('dreihundert')).toEqual([300])
    expect(extractCandidates('dreihundertfünfzig')).toEqual([350])
    expect(extractCandidates('vierhundert')).toEqual([400])
    expect(extractCandidates('vierhundertfünfzig')).toEqual([450])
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

  it('ignores values outside 1–450', () => {
    expect(extractCandidates('tausend')).toEqual([])
    expect(extractCandidates('dreihundert')).toEqual([300])
    expect(extractCandidates('fünfhundert')).toEqual([])
    expect(extractCandidates('neunhundertneunundneunzig')).toEqual([])
    expect(extractCandidates('451')).toEqual([])
    expect(extractCandidates('0')).toEqual([])
    expect(extractCandidates('1234')).toEqual([])
  })
})

describe('extractCandidates (English)', () => {
  it('parses English units, teens, tens and compounds', () => {
    expect(extractCandidates('one', 'en')).toEqual([1])
    expect(extractCandidates('twelve', 'en')).toEqual([12])
    expect(extractCandidates('twenty', 'en')).toEqual([20])
    expect(extractCandidates('seventy three', 'en')).toEqual([73])
    expect(extractCandidates('ninety nine', 'en')).toEqual([99])
  })

  it('parses hundreds and hundreds with remainder', () => {
    expect(extractCandidates('one hundred', 'en')).toEqual([100])
    expect(extractCandidates('one hundred five', 'en')).toEqual([105])
    expect(extractCandidates('two hundred fifty', 'en')).toEqual([250])
    expect(extractCandidates('two hundred thirty', 'en')).toEqual([230])
    expect(extractCandidates('three hundred fifty', 'en')).toEqual([350])
    expect(extractCandidates('four hundred fifty', 'en')).toEqual([450])
  })

  it('parses the short hundred idiom "two thirty" as 230', () => {
    expect(extractCandidates('two thirty', 'en')).toEqual([230])
    expect(extractCandidates('one thirty', 'en')).toEqual([130])
    expect(extractCandidates('one fifteen', 'en')).toEqual([115])
    expect(extractCandidates('two fifty', 'en')).toEqual([250])
    expect(extractCandidates('four fifty', 'en')).toEqual([450])
  })

  it('ignores English filler words, digits and punctuation', () => {
    expect(extractCandidates('I hit about 73 yards.', 'en')).toEqual([73])
    expect(extractCandidates('roughly seventy three yards', 'en')).toEqual([73])
    expect(extractCandidates('maybe two hundred fifty', 'en')).toEqual([250])
  })

  it('discards out-of-range English values in both languages', () => {
    expect(extractCandidates('three hundred', 'en')).toEqual([300])
    expect(extractCandidates('five hundred', 'en')).toEqual([])
    expect(extractCandidates('four hundred fifty one', 'en')).toEqual([])
    expect(extractCandidates('two ninety', 'en')).toEqual([290])
    expect(extractCandidates('five ninety', 'en')).toEqual([])
    expect(extractCandidates('five hundred', 'de')).toEqual([])
    expect(extractCandidates('451', 'en')).toEqual([])
    expect(extractCandidates('0', 'en')).toEqual([])
  })

  it('does not leak partial words from an implausible compound', () => {
    // "three hundred" is one plausible value, not 3 and 100; "five hundred"
    // is rejected as a whole, not as 5 and 100.
    expect(extractCandidates('three hundred', 'en')).toEqual([300])
    expect(extractCandidates('five hundred', 'en')).toEqual([])
  })

  it('extracts a plausible English distance with the language argument', () => {
    expect(extractDistance('seventy three', 60, 110, 'en')).toBe(73)
    expect(extractDistance('one hundred five', 60, 110, 'en')).toBe(105)
    expect(extractDistance('dreiundsiebzig', 60, 110, 'en')).toBeNull()
    expect(extractDistance('seventy three', 60, 110, 'de')).toBeNull()
  })

  it('exposes the language-aware parseTranscript entry point', () => {
    expect(parseTranscript('seventy three', 'en')).toEqual([73])
    expect(parseTranscript('dreiundsiebzig', 'de')).toEqual([73])
    expect(parseTranscript('two thirty', 'en')).toEqual([230])
    expect(parseTranscript('four fifty', 'en')).toEqual([450])
    expect(parseTranscript('five hundred', 'en')).toEqual([])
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
    expect(extractDistance('fünfhundert', 60, 110)).toBeNull()
    expect(extractDistance('451', 60, 110)).toBeNull()
  })
})
