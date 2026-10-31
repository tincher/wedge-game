/**
 * Extracts candidate distance numbers from a German transcript.
 *
 * Supports:
 *   - Digits (e.g. "73", "105")
 *   - German number words 1–250, including compound forms such as
 *     "dreiundsiebzig", "hundertfünf", "zweihundertfünfzig"
 *
 * The parser is intentionally deterministic and runs locally. It does not
 * handle arbitrary spoken language beyond numbers and a small set of filler
 * words that are stripped during normalisation.
 */

const FILLERS = new Set([
  'ich',
  'du',
  'er',
  'sie',
  'es',
  'wir',
  'ihr',
  'habe',
  'hat',
  'haben',
  'war',
  'ist',
  'sind',
  'waren',
  'geschlagen',
  'gespielt',
  'gemacht',
  'meter',
  'metern',
  'yards',
  'yard',
  'yd',
  'ungefähr',
  'ca',
  'circa',
  'etwa',
  'fast',
  'knapp',
  'ganze',
  'vielleicht',
  'glaube',
  'denke',
  'denken',
  'meine',
  'nämlich',
  'also',
  'schon',
  'noch',
  'mal',
  'hier',
  'da',
  'dort',
  'bei',
  'mit',
  'von',
  'zu',
  'auf',
  'unter',
  'über',
  'um',
  'an',
  'in',
  'für',
  'durch',
  'gegen',
  'ohne',
  'bis',
])

const UNITS = {
  null: 0,
  ein: 1,
  eins: 1,
  eine: 1,
  zwei: 2,
  drei: 3,
  vier: 4,
  fünf: 5,
  sechs: 6,
  sieben: 7,
  acht: 8,
  neun: 9,
}

const TEENS = {
  zehn: 10,
  elf: 11,
  zwölf: 12,
  dreizehn: 13,
  vierzehn: 14,
  fünfzehn: 15,
  sechzehn: 16,
  siebzehn: 17,
  achtzehn: 18,
  neunzehn: 19,
}

const TENS = {
  zwanzig: 20,
  dreißig: 30,
  dreissig: 30,
  vierzig: 40,
  fünfzig: 50,
  sechzig: 60,
  siebzig: 70,
  achtzig: 80,
  neunzig: 90,
}

const ORDINAL_SUFFIX = /(te|ste)$/i

const MAX_VALUE = 250

function normalize(transcript) {
  return transcript
    .toLowerCase()
    .replace(/[.,;:!?()"'\-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .filter((word) => word.length > 0 && !FILLERS.has(word))
    .join(' ')
}

function parseWord(word) {
  if (!word || word.length === 0) return null

  // Strip common ordinal suffixes so "dreizehnte" still parses as 13.
  const base = word.replace(ORDINAL_SUFFIX, '')

  if (UNITS[base] !== undefined) return UNITS[base]
  if (TEENS[base] !== undefined) return TEENS[base]
  if (TENS[base] !== undefined) return TENS[base]

  if (base.includes('hundert')) {
    const hundertIndex = base.indexOf('hundert')
    const before = base.slice(0, hundertIndex)
    const after = base.slice(hundertIndex + 'hundert'.length)
    const hundreds = before.length === 0 ? 1 : parseWord(before)
    const remainder = after.length === 0 ? 0 : parseWord(after)
    if (hundreds === null || remainder === null) return null
    const value = hundreds * 100 + remainder
    return value <= MAX_VALUE ? value : null
  }

  if (base.includes('und')) {
    const undIndex = base.indexOf('und')
    const before = base.slice(0, undIndex)
    const after = base.slice(undIndex + 'und'.length)
    const low = parseWord(before)
    const high = parseWord(after)
    if (low === null || high === null) return null
    const value = low + high
    return value <= MAX_VALUE ? value : null
  }

  return null
}

/**
 * Extracts all candidate numbers from a transcript.
 * @param {string} transcript
 * @returns {number[]} candidate values in the order they appear
 */
export function extractCandidates(transcript) {
  const normalized = normalize(transcript)
  const tokens = normalized.split(/\s+/)
  const candidates = []

  for (const rawToken of tokens) {
    const token = rawToken.replace(/^[.,;:!?]+|[.,;:!?]+$/g, '')
    if (token.length === 0) continue

    const digitMatch = token.match(/\d+/)
    if (digitMatch) {
      const value = Number(digitMatch[0])
      if (value > 0 && value <= MAX_VALUE) {
        candidates.push(value)
      }
      continue
    }

    const parsed = parseWord(token)
    if (parsed !== null && parsed > 0 && parsed <= MAX_VALUE) {
      candidates.push(parsed)
    }
  }

  return candidates
}

/**
 * Returns the first candidate that lies within the extended plausible range.
 * The extended range is the configured range ±20 %.
 * @param {number[]} candidates
 * @param {number} rangeMin
 * @param {number} rangeMax
 * @returns {number | null}
 */
export function filterPlausible(candidates, rangeMin, rangeMax) {
  if (!Array.isArray(candidates) || candidates.length === 0) return null
  const min = Math.min(rangeMin, rangeMax)
  const max = Math.max(rangeMin, rangeMax)
  const extendedMin = Math.max(1, Math.floor(min * 0.8))
  const extendedMax = Math.ceil(max * 1.2)

  for (const value of candidates) {
    if (value >= extendedMin && value <= extendedMax) {
      return value
    }
  }
  return null
}

/**
 * Convenience helper: transcript → plausible distance or null.
 * @param {string} transcript
 * @param {number} rangeMin
 * @param {number} rangeMax
 * @returns {number | null}
 */
export function extractDistance(transcript, rangeMin, rangeMax) {
  return filterPlausible(extractCandidates(transcript), rangeMin, rangeMax)
}
