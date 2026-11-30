import de from './locales/de.json'
import en from './locales/en.json'
import { i18n } from './index.js'

/**
 * BCP-47 tag for speech output in a UI language.
 *
 * The tag is locale data and lives in the catalogs, so no format/locale
 * literal is scattered through the app. TTS follows the active UI language
 * (de → de-DE, en → en-US); there is no separate, hidden TTS setting.
 */
export function speechTag(language = i18n.language) {
  return (language === 'de' ? de : en).speech.tag
}
