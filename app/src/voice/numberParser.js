/**
 * Extracts candidate distance numbers from a transcript in the language of the
 * loaded speech model (`de` or `en`).
 *
 * Supports:
 *   - Digits (e.g. "73", "105")
 *   - German number words 1–450, including compound forms such as
 *     "dreiundsiebzig", "hundertfünf", "vierhundertfünfzig"
 *   - English number words 1–450, including space-separated compounds such as
 *     "seventy three", "one hundred five", "four hundred fifty" and the usual
 *     short hundred idiom ("two thirty" = 230, "four fifty" = 450)
 *
 * The parser is intentionally deterministic and runs locally. It does not
 * handle arbitrary spoken language beyond numbers and a small set of filler
 * words that are stripped during normalisation (see `numberLexicon.js`).
 */

import {
  EN_TEENS,
  EN_TENS,
  EN_UNITS,
  FILLERS,
  MAX_VALUE,
  ORDINAL_SUFFIX,
  TEENS,
  TENS,
  UNITS,
} from './numberLexicon.js'

const TOKEN_EDGE_PUNCTUATION = /^[.,;:!?]+|[.,;:!?]+$/g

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

function limitToMax(value) {
  return value <= MAX_VALUE ? value : null
}

function isCandidateValue(value) {
  return value !== null && value > 0 && value <= MAX_VALUE
}

/** Parses compounds with "hundert", e.g. "hundertfünf" → 105. */
function parseHundreds(base) {
  const hundertIndex = base.indexOf('hundert')
  const before = base.slice(0, hundertIndex)
  const after = base.slice(hundertIndex + 'hundert'.length)
  const hundreds = before.length === 0 ? 1 : parseWord(before)
  const remainder = after.length === 0 ? 0 : parseWord(after)
  if (hundreds === null || remainder === null) return null
  return limitToMax(hundreds * 100 + remainder)
}

/** Parses "unit und tens", e.g. "dreiundsiebzig" → 73. */
function parseCompound(base) {
  const undIndex = base.indexOf('und')
  const low = parseWord(base.slice(0, undIndex))
  const high = parseWord(base.slice(undIndex + 'und'.length))
  if (low === null || high === null) return null
  return limitToMax(low + high)
}

function parseWord(word) {
  if (!word || word.length === 0) return null

  const base = word.replace(ORDINAL_SUFFIX, '')

  if (UNITS[base] !== undefined) return UNITS[base]
  if (TEENS[base] !== undefined) return TEENS[base]
  if (TENS[base] !== undefined) return TENS[base]

  if (base.includes('hundert')) return parseHundreds(base)
  if (base.includes('und')) return parseCompound(base)

  return null
}

/** Classifies one English number-word token. */
function englishToken(word) {
  if (!word) return null
  const base = word.replace(ORDINAL_SUFFIX, '')
  if (EN_UNITS[base] !== undefined) return { type: 'unit', value: EN_UNITS[base] }
  if (EN_TEENS[base] !== undefined) return { type: 'teen', value: EN_TEENS[base] }
  if (EN_TENS[base] !== undefined) return { type: 'tens', value: EN_TENS[base] }
  return null
}

/**
 * Parses the remainder after "hundred": a unit/teen or a tens (+ unit) group.
 * Consumes at most two tokens.
 */
function parseEnglishRemainder(tokens, start) {
  const first = englishToken(tokens[start])
  if (!first) return null
  if (first.type === 'tens') {
    const second = englishToken(tokens[start + 1])
    if (second?.type === 'unit') {
      return { value: first.value + second.value, consumed: 2 }
    }
    return { value: first.value, consumed: 1 }
  }
  return { value: first.value, consumed: 1 }
}

/**
 * Parses an English number phrase starting at `start` and reports how many
 * tokens it consumed. A phrase is consumed greedily even when its value turns
 * out implausible (e.g. "three hundred"), so its single words never leak as
 * separate candidates.
 *
 * @returns {{ value: number, consumed: number } | null}
 */
function parseEnglishPhrase(tokens, start) {
  const first = englishToken(tokens[start])
  if (!first) return null

  // "one hundred [five]" / "two hundred fifty".
  if (first.type === 'unit' && tokens[start + 1] === 'hundred') {
    let value = first.value * 100
    let consumed = 2
    const remainder = parseEnglishRemainder(tokens, start + 2)
    if (remainder) {
      value += remainder.value
      consumed += remainder.consumed
    }
    return { value, consumed }
  }

  // Short hundred idiom: "two thirty" = 230, "one fifteen" = 115.
  // Only a unit followed by a teen/tens group is the idiom; a tens followed by
  // a unit stays the ordinary compound ("seventy three" = 73).
  if (first.type === 'unit') {
    const second = englishToken(tokens[start + 1])
    if (second && (second.type === 'tens' || second.type === 'teen')) {
      return { value: first.value * 100 + second.value, consumed: 2 }
    }
    return { value: first.value, consumed: 1 }
  }

  if (first.type === 'tens') {
    const second = englishToken(tokens[start + 1])
    if (second?.type === 'unit') {
      return { value: first.value + second.value, consumed: 2 }
    }
    return { value: first.value, consumed: 1 }
  }

  return { value: first.value, consumed: 1 }
}

/** Reads one token as a distance; digits win over word parsing. */
function readToken(token) {
  const digitMatch = token.match(/\d+/)
  if (digitMatch) {
    const value = Number(digitMatch[0])
    return isCandidateValue(value) ? value : null
  }
  const parsed = parseWord(token)
  return isCandidateValue(parsed) ? parsed : null
}

function extendedRange(rangeMin, rangeMax) {
  const min = Math.min(rangeMin, rangeMax)
  const max = Math.max(rangeMin, rangeMax)
  return {
    min: Math.max(1, Math.floor(min * 0.8)),
    max: Math.ceil(max * 1.2),
  }
}

/**
 * Extracts all candidate numbers from a transcript.
 * @param {string} transcript
 * @param {'de'|'en'} [lang='de'] language of the loaded speech model
 * @returns {number[]} candidate values in the order they appear
 */
export function extractCandidates(transcript, lang = 'de') {
  const tokens = normalize(transcript).split(/\s+/)
  const candidates = []

  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i].replace(TOKEN_EDGE_PUNCTUATION, '')
    if (token.length === 0) continue

    const digitMatch = token.match(/\d+/)
    if (digitMatch) {
      const value = Number(digitMatch[0])
      if (isCandidateValue(value)) candidates.push(value)
      continue
    }

    if (lang === 'en') {
      const phrase = parseEnglishPhrase(tokens, i)
      if (!phrase) continue
      if (isCandidateValue(phrase.value)) candidates.push(phrase.value)
      i += phrase.consumed - 1
      continue
    }

    const value = readToken(token)
    if (value !== null) candidates.push(value)
  }

  return candidates
}

/**
 * Language-aware transcript parsing entry point (spec: `parseTranscript`).
 * Returns all candidate values in spoken order.
 * @param {string} transcript
 * @param {'de'|'en'} [lang='de']
 * @returns {number[]}
 */
export function parseTranscript(transcript, lang = 'de') {
  return extractCandidates(transcript, lang)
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
  const range = extendedRange(rangeMin, rangeMax)

  for (const value of candidates) {
    if (value >= range.min && value <= range.max) {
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
 * @param {'de'|'en'} [lang='de']
 * @returns {number | null}
 */
export function extractDistance(transcript, rangeMin, rangeMax, lang = 'de') {
  return filterPlausible(extractCandidates(transcript, lang), rangeMin, rangeMax)
}
