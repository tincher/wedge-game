/**
 * Extracts candidate distance numbers from a transcript in the language of the
 * loaded speech model (`de` or `en`).
 *
 * Supports:
 *   - Digits (e.g. "73", "105")
 *   - German number words 1–250, including compound forms such as
 *     "dreiundsiebzig", "hundertfünf", "zweihundertfünfzig"
 *   - English number words 1–250, including space-separated compounds such as
 *     "seventy three", "one hundred five", "two hundred fifty" and the usual
 *     short hundred idiom ("two thirty" = 230)
 *
 * The parser is intentionally deterministic and runs locally. It does not
 * handle arbitrary spoken language beyond numbers and a small set of filler
 * words that are stripped during normalisation.
 */

const FILLERS = new Set([
  // German filler words.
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
  // English filler words.
  'i',
  'you',
  'he',
  'she',
  'it',
  'we',
  'they',
  'have',
  'has',
  'had',
  'was',
  'were',
  'hit',
  'played',
  'made',
  'yard',
  'yards',
  'yd',
  'roughly',
  'about',
  'around',
  'maybe',
  'like',
  'think',
  'mean',
  'well',
  'just',
  'still',
  'here',
  'there',
  'at',
  'with',
  'from',
  'to',
  'on',
  'under',
  'over',
  'for',
  'through',
  'against',
  'without',
  'until',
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

const EN_UNITS = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
}

const EN_TEENS = {
  ten: 10,
  eleven: 11,
  twelve: 12,
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
  sixteen: 16,
  seventeen: 17,
  eighteen: 18,
  nineteen: 19,
}

const EN_TENS = {
  twenty: 20,
  thirty: 30,
  forty: 40,
  fifty: 50,
  sixty: 60,
  seventy: 70,
  eighty: 80,
  ninety: 90,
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

/**
 * Extracts all candidate numbers from a transcript.
 * @param {string} transcript
 * @param {'de'|'en'} [lang='de'] language of the loaded speech model
 * @returns {number[]} candidate values in the order they appear
 */
export function extractCandidates(transcript, lang = 'de') {  const normalized = normalize(transcript)
  const tokens = normalized.split(/\s+/)
  const candidates = []

  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i].replace(/^[.,;:!?]+|[.,;:!?]+$/g, '')
    if (token.length === 0) continue

    const digitMatch = token.match(/\d+/)
    if (digitMatch) {
      const value = Number(digitMatch[0])
      if (value > 0 && value <= MAX_VALUE) {
        candidates.push(value)
      }
      continue
    }

    if (lang === 'en') {
      const phrase = parseEnglishPhrase(tokens, i)
      if (!phrase) continue
      if (phrase.value > 0 && phrase.value <= MAX_VALUE) {
        candidates.push(phrase.value)
      }
      i += phrase.consumed - 1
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
 * @param {'de'|'en'} [lang='de']
 * @returns {number | null}
 */
export function extractDistance(transcript, rangeMin, rangeMax, lang = 'de') {
  return filterPlausible(extractCandidates(transcript, lang), rangeMin, rangeMax)
}
