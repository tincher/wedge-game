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
 * words that are stripped during normalisation (see `numberLexicon.js`).
 */

import { FILLERS, MAX_VALUE, ORDINAL_SUFFIX, TEENS, TENS, UNITS } from './numberLexicon.js'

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
 * @returns {number[]} candidate values in the order they appear
 */
export function extractCandidates(transcript) {
  const tokens = normalize(transcript).split(/\s+/)
  const candidates = []

  for (const rawToken of tokens) {
    const token = rawToken.replace(TOKEN_EDGE_PUNCTUATION, '')
    if (token.length === 0) continue
    const value = readToken(token)
    if (value !== null) candidates.push(value)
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
 * @returns {number | null}
 */
export function extractDistance(transcript, rangeMin, rangeMax) {
  return filterPlausible(extractCandidates(transcript), rangeMin, rangeMax)
}
