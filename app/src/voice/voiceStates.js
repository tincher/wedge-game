import { t } from '../i18n/index.js'

/**
 * Tiny voice constants and their status labels.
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

export const ASR_MODELS = {
  vosk: 'vosk-model-small-de-0.15',
}

export const DEFAULT_MODEL = 'vosk'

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
