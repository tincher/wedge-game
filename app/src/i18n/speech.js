import de from './locales/de.json'
import en from './locales/en.json'
import { i18n } from './index.js'

/**
 * BCP-47 tag for speech output in a UI language.
 *
 * The tag is locale data and lives in the catalogs, so no format/locale
 * literal is scattered through the app. Today the stored `ttsLang` setting
 * keeps the German default the voice pipeline expects; the multilingual voice
 * change builds on these tags.
 */
export function speechTag(language = i18n.language) {
  return (language === 'de' ? de : en).speech.tag
}

/** Default speech tag of the stored settings (German, pre-multilingual voice). */
export const DEFAULT_SPEECH_TAG = de.speech.tag
