import { t } from '../i18n/index.js'

/**
 * Tiny voice constants, the model registry and their status labels.
 *
 * They are imported by the always-loaded views (`app.js`, `configView.js`,
 * `sessionView.js`), so they must never pull in the speech stack: the ASR
 * bundle (`vosk-browser`) is only imported on demand (see voiceRuntime.js and
 * asr.js). Keep this module free of speech runtime imports.
 */

export const VOICE_STATES = {
  IDLE: 'idle',
  LOADING: 'loading',
  LISTENING: 'listening',
  RECOGNIZING: 'recognizing',
  ERROR: 'error',
}

/**
 * Single source of truth for the downloadable Vosk models.
 *
 * `key` doubles as the persisted entry in `settings.voiceModels`; `url` is the
 * only place that names a model archive. Views, the selection rule and the
 * download code read this list instead of hard-coding a language/model pair.
 */
export const VOICE_MODELS = Object.freeze([
  Object.freeze({
    key: 'vosk-model-small-de-0.15',
    lang: 'de',
    url: '/models/vosk-model-small-de-0.15.zip',
    approxSize: 46500000,
  }),
  Object.freeze({
    key: 'vosk-model-small-en-us-0.15',
    lang: 'en',
    url: '/models/vosk-model-small-en-us-0.15.zip',
    approxSize: 41205931,
  }),
])

/** Looks up a registry entry by persisted key. */
export function getVoiceModel(key) {
  return VOICE_MODELS.find((model) => model.key === key) ?? null
}

/** All available models in display order. */
export function getVoiceModels() {
  return VOICE_MODELS
}

/**
 * Applies the selection rule: the model matching the UI language wins when it
 * is loaded, otherwise the most recently downloaded model (last entry of the
 * download-ordered list). Returns `null` when no known model is loaded.
 *
 * @param {{ language?: string, loadedKeys?: string[] }} [options]
 * @returns {string | null}
 */
export function selectVoiceModelKey({ language, loadedKeys } = {}) {
  const loaded = Array.isArray(loadedKeys)
    ? loadedKeys.filter((key) => getVoiceModel(key) !== null)
    : []
  const matching = loaded.find((key) => getVoiceModel(key)?.lang === language)
  if (matching) return matching
  return loaded.length > 0 ? loaded[loaded.length - 1] : null
}

/**
 * Returns the localized status label for the current voice state.
 * @param {string} state
 * @returns {string}
 */
export function getVoiceStateLabel(state) {
  switch (state) {
    case VOICE_STATES.LOADING:
      return t('voiceState.loading')
    case VOICE_STATES.LISTENING:
      return t('voiceState.listening')
    case VOICE_STATES.RECOGNIZING:
      return t('voiceState.recognizing')
    case VOICE_STATES.ERROR:
      return t('voiceState.error')
    default:
      return ''
  }
}
