/**
 * Generates the Vosk grammar phrase lists for the supported number words
 * (1–450) and converts numbers to their spoken word form.
 *
 * The generated lists match the vocabulary understood by `numberParser.js`
 * (same words, same compound forms such as "dreiundsiebzig" and "seventy
 * three") and add the `[unk]` catch-all token. The list is passed to
 * `Recognizer.setGrammar()` so recognition is restricted to this small
 * vocabulary. Every list is deterministic and JSON-serialisable.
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

const EN_UNITS = {
  1: 'one',
  2: 'two',
  3: 'three',
  4: 'four',
  5: 'five',
  6: 'six',
  7: 'seven',
  8: 'eight',
  9: 'nine',
}

const EN_TEENS = {
  10: 'ten',
  11: 'eleven',
  12: 'twelve',
  13: 'thirteen',
  14: 'fourteen',
  15: 'fifteen',
  16: 'sixteen',
  17: 'seventeen',
  18: 'eighteen',
  19: 'nineteen',
}

const EN_TENS = {
  20: 'twenty',
  30: 'thirty',
  40: 'forty',
  50: 'fifty',
  60: 'sixty',
  70: 'seventy',
  80: 'eighty',
  90: 'ninety',
}

const UNKNOWN_TOKEN = '[unk]'

export const MAX_NUMBER_WORD = 450

/** 100–450: "hundert", "vierhundertfünfzig". */
function toHundredWord(n) {
  const hundreds = Math.floor(n / 100)
  const remainder = n % 100
  const hundredWord = (hundreds === 1 ? '' : UNITS[hundreds]) + 'hundert'
  if (remainder === 0) return hundredWord
  return hundredWord + germanNumberToWord(remainder)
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
 * Returns the German word for a number 1–450 (e.g. 73 → "dreiundsiebzig").
 * @param {number} n
 * @returns {string | null}
 */
function germanNumberToWord(n) {
  if (!Number.isInteger(n) || n < 1 || n > MAX_NUMBER_WORD) return null

  if (UNITS[n]) return UNITS[n]
  if (TEENS[n]) return TEENS[n]
  if (TENS[n]) return TENS[n]

  if (n >= 100) return toHundredWord(n)

  return toCompoundWord(n)
}

/**
 * Returns the English word for a number 1–450 (e.g. 73 → "seventy three",
 * 105 → "one hundred five"). English compounds are space-separated phrases.
 * @param {number} n
 * @returns {string | null}
 */
function englishNumberToWord(n) {
  if (!Number.isInteger(n) || n < 1 || n > MAX_NUMBER_WORD) return null

  if (EN_UNITS[n]) return EN_UNITS[n]
  if (EN_TEENS[n]) return EN_TEENS[n]
  if (EN_TENS[n]) return EN_TENS[n]

  if (n < 100) {
    const tens = Math.floor(n / 10) * 10
    return `${EN_TENS[tens]} ${EN_UNITS[n % 10]}`
  }

  const hundreds = Math.floor(n / 100)
  const remainder = n % 100
  const hundredWord = `${EN_UNITS[hundreds]} hundred`
  return remainder === 0 ? hundredWord : `${hundredWord} ${englishNumberToWord(remainder)}`
}

/**
 * Idiomatic English short form for 110–450 ("two thirty" = 230, "four fifty"
 * = 450): a hundreds digit followed by 10–99. Returned only where the usual
 * spoken idiom exists; otherwise null.
 * @param {number} n
 * @returns {string | null}
 */
function englishShortForm(n) {
  if (!Number.isInteger(n) || n < 110 || n > MAX_NUMBER_WORD) return null
  const hundreds = Math.floor(n / 100)
  const remainder = n % 100
  if (hundreds < 1 || remainder < 10) return null
  return `${EN_UNITS[hundreds]} ${englishNumberToWord(remainder)}`
}

/**
 * Returns the word for a number 1–450 in the requested language.
 * @param {number} n
 * @param {'de'|'en'} [lang='de']
 * @returns {string | null}
 */
export function numberToWord(n, lang = 'de') {
  return lang === 'en' ? englishNumberToWord(n) : germanNumberToWord(n)
}

/**
 * Returns the full grammar phrase list for a language: all number words 1–450
 * (plus the English short hundred forms) and the `[unk]` token.
 * @param {'de'|'en'} [lang='de']
 * @returns {string[]}
 */
export function buildNumberGrammar(lang = 'de') {
  const words = []
  for (let n = 1; n <= MAX_NUMBER_WORD; n++) {
    words.push(numberToWord(n, lang))
  }
  if (lang === 'en') {
    // The recognizer must accept the usual "two thirty" phrasing as well.
    for (let n = 1; n <= MAX_NUMBER_WORD; n++) {
      const short = englishShortForm(n)
      if (short) words.push(short)
    }
  }
  words.push(UNKNOWN_TOKEN)
  return [...new Set(words)]
}
