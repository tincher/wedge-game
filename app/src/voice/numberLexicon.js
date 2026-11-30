/**
 * German number-word lexicon used to parse spoken distances.
 *
 * Includes the filler words stripped during normalisation and the word tables
 * for units, teens and tens, plus compound markers.
 */

export const FILLERS = new Set([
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

export const UNITS = {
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

export const TEENS = {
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

export const TENS = {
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

/** Ordinal suffixes stripped before parsing, e.g. "dreizehnte" → 13. */
export const ORDINAL_SUFFIX = /(te|ste)$/i

/** Highest distance the grammar and parser accept. */
export const MAX_VALUE = 250
