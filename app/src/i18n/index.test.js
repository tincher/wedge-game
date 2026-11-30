import { describe, it, expect, beforeEach } from 'vitest'
import { readFileSync, readdirSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import de from './locales/de.json'
import en from './locales/en.json'
import errors from './locales/errors.json'
import { changeLanguage, detectLanguage, i18n, resolveLanguage, t } from './index.js'
import { formatDate, formatNumber } from './format.js'

/** Leaf key paths of a catalog (plural suffixes are leaves, too). */
function leafKeys(value, prefix = '') {
  if (value === null || typeof value !== 'object') return [prefix]
  return Object.entries(value).flatMap(([key, child]) =>
    leafKeys(child, prefix ? `${prefix}.${key}` : key)
  )
}

/** A string that still looks German is a bug in the English-only error catalog. */
const GERMAN_MARKERS =
  /[äöüÄÖÜß]|\b(nicht|nichts|kein|keine|konnte|muss|müssen|Bitte|bitte|fehlgeschlagen|ungültig|Zeitüberschreitung|unbekannt|Schläger|prüfen|Daten bleiben|geladen|verfügbar|Speicher|Gerät|Aufnahme|Erkennung|Modell|wird|sind|ist|dein|deine)\b/

describe('catalogs', () => {
  it('have exactly the same key set in German and English', () => {
    expect(leafKeys(en).sort()).toEqual(leafKeys(de).sort())
  })

  it('never leave a value empty or a placeholder unnamed', () => {
    for (const catalog of [de, en]) {
      for (const key of leafKeys(catalog)) {
        const value = key.split('.').reduce((node, part) => node?.[part], catalog)
        expect(typeof value, `${key} is a string`).toBe('string')
        expect(value.trim(), `${key} is not empty`).not.toBe('')
        expect(value, `${key} has no stray placeholder`).not.toMatch(/\{\{\s*\}\}/)
      }
    }
  })
})

describe('English-only error catalog', () => {
  it('is the single source: the locale catalogs define no errors tree', () => {
    expect(de.errors).toBeUndefined()
    expect(en.errors).toBeUndefined()
    expect(Object.keys(errors).length).toBeGreaterThan(0)
  })

  it('resolves every error key to the same English text in de and en', () => {
    for (const key of leafKeys(errors)) {
      const path = `errors.${key}`
      const value = key.split('.').reduce((node, part) => node?.[part], errors)
      expect(typeof value, `${path} is a string`).toBe('string')
      expect(value.trim(), `${path} is not empty`).not.toBe('')
      expect(value, `${path} has no stray placeholder`).not.toMatch(/\{\{\s*\}\}/)
      expect(i18n.getResource('de', 'translation', path), `${path} (de)`).toBe(value)
      expect(i18n.getResource('en', 'translation', path), `${path} (en)`).toBe(value)
    }
  })

  it('covers every diagnostic group the rule names', () => {
    for (const group of ['boot', 'start', 'sync', 'export', 'form', 'voice', 'offline']) {
      expect(Object.keys(errors[group] ?? {}), `errors.${group}`).not.toHaveLength(0)
    }
    expect(errors.clubNotFound).toBe('Club not found')
    expect(errors.session.unknownState).toBe('Unknown state')
  })

  it('carries no German text', () => {
    for (const key of leafKeys(errors)) {
      const value = key.split('.').reduce((node, part) => node?.[part], errors)
      expect(value, `errors.${key}`).not.toMatch(GERMAN_MARKERS)
    }
  })

  it('renders the identical English text through t() in both languages', async () => {
    await changeLanguage('de')
    const germanUi = t('errors.sync.failed')
    await changeLanguage('en')
    const englishUi = t('errors.sync.failed')
    expect(germanUi).toBe('Sync failed. Data stays local.')
    expect(englishUi).toBe(germanUi)
  })
})

describe('t', () => {
  beforeEach(async () => {
    await changeLanguage('de')
  })

  it('renders both languages', async () => {
    expect(t('common.saved')).toBe('Gespeichert')
    await changeLanguage('en')
    expect(t('common.saved')).toBe('Saved')
  })

  it('interpolates and pluralizes in the active language', async () => {
    expect(t('common.shots', { count: 1 })).toBe('1 Schlag')
    expect(t('common.shots', { count: 2 })).toBe('2 Schläge')
    await changeLanguage('en')
    expect(t('common.shots', { count: 1 })).toBe('1 shot')
    expect(t('common.shots', { count: 2 })).toBe('2 shots')
  })

  it('falls back to the English text when the active language lacks a key', async () => {
    const bundle = i18n.getResourceBundle('de', 'translation')
    const saved = bundle.common.saved
    delete bundle.common.saved
    try {
      expect(t('common.saved')).toBe('Saved')
    } finally {
      bundle.common.saved = saved
    }
  })
})

/**
 * User-visible copy belongs in the catalogs, not in JS literals. This guard
 * scans the production source (not tests, not the catalogs, not the German
 * number grammar and not the boot shell, which carries its own checked copy)
 * for quoted literals that read like a German sentence.
 *
 * Comments are stripped before scanning, so German prose in a doc comment is
 * allowed; only actual string literals count.
 */
const GERMAN_LITERAL_MARKERS =
  /\b(nicht|nichts|keine|kein|bitte|wird|werden|gespeichert|gelöscht|löschen|schläger|einstellungen|toleranz|anzeige|spracheingabe|hinzufügen|abbrechen|rückgängig|beenden|erneut|verfügbar|fehlgeschlagen|ungespeichert|bestätigen|korrigieren|prozentual|schwelle|aufbewahrungsfrist|verbindung|erreichbar|deine|dieser|diese)\b/i

function sourceFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return sourceFiles(path)
    return /\.(js|mjs|html)$/.test(entry.name) ? [path] : []
  })
}

/** String literals outside comments (single, double and template quotes). */
function stringLiterals(source) {
  const literals = []
  let i = 0
  while (i < source.length) {
    const char = source[i]
    const next = source[i + 1]
    if (char === '/' && next === '/') {
      i = source.indexOf('\n', i)
      if (i === -1) break
      continue
    }
    if (char === '/' && next === '*') {
      i = source.indexOf('*/', i + 2)
      if (i === -1) break
      i += 2
      continue
    }
    if (char === "'" || char === '"' || char === '`') {
      let value = ''
      let j = i + 1
      while (j < source.length) {
        if (source[j] === '\\') {
          value += source[j + 1] ?? ''
          j += 2
          continue
        }
        if (source[j] === char) break
        value += source[j]
        j += 1
      }
      literals.push(value)
      i = j + 1
      continue
    }
    i += 1
  }
  return literals
}

const APP_ROOT = resolve(process.cwd(), 'src')
const ALLOWED = [
  // The German number grammar is data, not UI copy (voice-multilingual-models).
  'voice/numberWords.js',
  'voice/numberLexicon.js',
  'voice/numberParser.js',
  'i18n/speech.js',
]

describe('no hard-coded German UI copy', () => {
  it('keeps user-visible sentences out of production string literals', () => {
    const offenders = []
    for (const file of sourceFiles(APP_ROOT)) {
      const relativePath = relative(process.cwd(), file).replaceAll('\\', '/')
      if (relativePath.includes('.test.') || relativePath.includes('/locales/')) continue
      if (ALLOWED.some((allowed) => relativePath.endsWith(allowed))) continue
      for (const literal of stringLiterals(readFileSync(file, 'utf8'))) {
        // One word is usually a key/slug/class; a sentence has whitespace.
        if (!/\s/.test(literal.trim())) continue
        if (!GERMAN_LITERAL_MARKERS.test(literal)) continue
        offenders.push(`${relativePath}: "${literal}"`)
      }
    }
    expect(offenders).toEqual([])
  })
})

describe('resolveLanguage', () => {  it('prefers an explicit stored choice over the browser', () => {
    expect(resolveLanguage({ stored: 'de', navigatorLanguage: 'en-US' })).toBe('de')
    expect(resolveLanguage({ stored: 'en', navigatorLanguage: 'de-DE' })).toBe('en')
  })

  it('mirrors the language into the document attribute', async () => {
    await changeLanguage('en')
    expect(document.documentElement.lang).toBe('en')
    await changeLanguage('de')
    expect(document.documentElement.lang).toBe('de')
  })

  it('detects German from any de* browser tag', () => {
    expect(resolveLanguage({ navigatorLanguage: 'de-DE' })).toBe('de')
    expect(resolveLanguage({ navigatorLanguage: 'de-AT' })).toBe('de')
    expect(detectLanguage('DE-ch')).toBe('de')
  })

  it('falls back to English for other browser languages and an unknown choice', () => {
    expect(resolveLanguage({ navigatorLanguage: 'fr-FR' })).toBe('en')
    expect(resolveLanguage({ navigatorLanguage: 'en-US' })).toBe('en')
    expect(resolveLanguage({ stored: 'fr', navigatorLanguage: 'de-DE' })).toBe('de')
    expect(resolveLanguage({})).toBe('en')
  })
})

describe('locale formats', () => {
  beforeEach(async () => {
    await changeLanguage('de')
  })

  it('formats the session date with the German date order and comma decimals', () => {
    expect(formatDate(new Date(2026, 10, 30, 15, 30))).toBe('30.11.2026, 15:30')
    expect(formatNumber(1.5)).toBe('1,5')
  })

  it('switches date and number format to English', async () => {
    await changeLanguage('en')
    expect(formatDate(new Date(2026, 10, 30, 15, 30))).toBe('Nov 30, 2026, 3:30 PM')
    expect(formatNumber(1.5)).toBe('1.5')
  })

  it('returns an empty string for unusable values instead of NaN', () => {
    expect(formatDate('not-a-date')).toBe('')
    expect(formatNumber('nope')).toBe('')
  })
})
