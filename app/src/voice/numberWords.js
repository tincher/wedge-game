/**
 * Generates the Vosk grammar phrase list for German number words 1–250.
 *
 * The generated list matches the vocabulary understood by `numberParser.js`
 * (same words, same compound forms such as "dreiundsiebzig") and adds the
 * `[unk]` catch-all token. The list is passed to `Recognizer.setGrammar()`
 * so recognition is restricted to this small vocabulary.
 *
 * The list is deterministic and JSON-serialisable.
 */

const UNITS = {
  1: 'eins',
  2: 'zwei',
  3: 'drei',
  4: 'vier',
  5: 'fünf',
  6: 'sechs',
  7: 'sieben',
  8: 'acht',
  9: 'neun',
}

const TEENS = {
  10: 'zehn',
  11: 'elf',
  12: 'zwölf',
  13: 'dreizehn',
  14: 'vierzehn',
  15: 'fünfzehn',
  16: 'sechzehn',
  17: 'siebzehn',
  18: 'achtzehn',
  19: 'neunzehn',
}

const TENS = {
  20: 'zwanzig',
  30: 'dreißig',
  40: 'vierzig',
  50: 'fünfzig',
  60: 'sechzig',
  70: 'siebzig',
  80: 'achtzig',
  90: 'neunzig',
}

const UNKNOWN_TOKEN = '[unk]'

export const MAX_NUMBER_WORD = 250

/** 100–250: "hundert", "zweihundertfünfzig". */
function toHundredWord(n) {
  const hundreds = Math.floor(n / 100)
  const remainder = n % 100
  const hundredWord = (hundreds === 1 ? '' : UNITS[hundreds]) + 'hundert'
  if (remainder === 0) return hundredWord
  return hundredWord + numberToWord(remainder)
}

/**
 * 21–99: unit "und" tens, e.g. 73 → "dreiundsiebzig".
 * "eins" shortens to "ein" before "und" (einundzwanzig, not einsundzwanzig).
 */
function toCompoundWord(n) {
  const tens = Math.floor(n / 10) * 10
  const unit = n % 10
  const unitWord = unit === 1 ? 'ein' : UNITS[unit]
  return unitWord + 'und' + TENS[tens]
}

/**
 * Returns the German word for a number 1–250 (e.g. 73 → "dreiundsiebzig").
 * @param {number} n
 * @returns {string | null}
 */
export function numberToWord(n) {
  if (!Number.isInteger(n) || n < 1 || n > MAX_NUMBER_WORD) return null

  if (UNITS[n]) return UNITS[n]
  if (TEENS[n]) return TEENS[n]
  if (TENS[n]) return TENS[n]

  if (n >= 100) return toHundredWord(n)

  return toCompoundWord(n)
}

/**
 * Returns the full grammar phrase list: all German number words 1–250
 * plus the `[unk]` token. Length = 251.
 * @returns {string[]}
 */
export function buildNumberGrammar() {
  const words = []
  for (let n = 1; n <= MAX_NUMBER_WORD; n++) {
    words.push(numberToWord(n))
  }
  words.push(UNKNOWN_TOKEN)
  return words
}
