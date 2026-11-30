import { describe, it, expect, beforeEach } from 'vitest'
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

describe('resolveLanguage', () => {
  it('prefers an explicit stored choice over the browser', () => {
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
