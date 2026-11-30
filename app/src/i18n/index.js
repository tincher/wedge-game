import i18next from 'i18next'
import de from './locales/de.json'
import en from './locales/en.json'
import errors from './locales/errors.json'

/**
 * UI internationalization.
 *
 * The catalogs are plain JSON shipped inside the app bundle: i18next runs
 * without plugins (no HTTP backend, no language detector), so every string is
 * available offline and a missing key falls back to English. Only UI copy lives
 * here – user data (club names, session titles, recorded values) is never
 * translated.
 *
 * Error and diagnostic messages are the exception: they are English in every
 * UI language (user decision). They live once in `locales/errors.json` and are
 * merged under the same `errors` key into both language resources, so German
 * and English resolve them to the identical text and there is no de/en
 * duplication to keep in sync.
 *
 * The instance is a single global so a duplicate module instance (HMR, a test
 * that re-imports a module) can never run with a second, diverging language
 * state. `language` is the resolved `'de' | 'en'` code.
 */
export const SUPPORTED_LANGUAGES = ['de', 'en']
export const FALLBACK_LANGUAGE = 'en'

/**
 * Maps a browser language tag to a supported UI language: `de*` is German,
 * everything else English (spec: browser detection without stored choice).
 *
 * @param {string} [navigatorLanguage]
 * @returns {'de'|'en'}
 */
export function detectLanguage(navigatorLanguage) {
  return String(navigatorLanguage ?? '').toLowerCase().startsWith('de') ? 'de' : FALLBACK_LANGUAGE
}

/**
 * Resolves the UI language: an explicit stored choice wins over browser
 * detection, which wins over the English default. `undefined`/an unsupported
 * value means "never chosen" – the caller persists the detected language once,
 * so an existing installation gets browser detection exactly once.
 *
 * @param {{ stored?: string, navigatorLanguage?: string }} [options]
 * @returns {'de'|'en'}
 */
export function resolveLanguage({ stored, navigatorLanguage } = {}) {
  if (SUPPORTED_LANGUAGES.includes(stored)) return stored
  return detectLanguage(navigatorLanguage)
}

function createInstance() {
  const instance = i18next.createInstance()
  // `initImmediate: false` makes init synchronous: the module is usable on the
  // first render, which matters for the boot shell and for Vitest.
  instance.init({
    resources: {
      // `errors` is English-only by design: same source object for both UI
      // languages, so an error can never diverge between German and English.
      de: { translation: { ...de, errors } },
      en: { translation: { ...en, errors } },
    },
    lng: detectLanguage(globalThis.navigator?.language),
    fallbackLng: FALLBACK_LANGUAGE,
    supportedLngs: SUPPORTED_LANGUAGES,
    initImmediate: false,
    interpolation: {
      // Views escape at the render boundary (escapeHtml); escaping here would
      // double-encode user data that a translation interpolates.
      escapeValue: false,
    },
    showSupportNotice: false,
  })
  instance.on('languageChanged', applyDocumentLanguage)
  return instance
}

/** Mirrors the active language into the document (`<html lang>`). */
export function applyDocumentLanguage() {
  if (typeof document !== 'undefined' && document.documentElement) {
    document.documentElement.lang = i18n.language
  }
}

export const i18n = (globalThis.__wedgeI18n ??= createInstance())

/** Translation lookup for the current language. */
export function t(key, options) {
  return i18n.t(key, options)
}

/**
 * Switches the active UI language. Any render listener (see `app.js`) runs via
 * i18next's `languageChanged` event; `document.lang` follows here.
 *
 * @param {string} language
 * @returns {Promise<'de'|'en'>}
 */
export async function changeLanguage(language) {
  const next = SUPPORTED_LANGUAGES.includes(language) ? language : FALLBACK_LANGUAGE
  if (i18n.language !== next) await i18n.changeLanguage(next)
  applyDocumentLanguage()
  return i18n.language
}

applyDocumentLanguage()

export default i18n
