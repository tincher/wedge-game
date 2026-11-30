/**
 * Tiny, dependency-free voice constants.
 *
 * They are imported by the always-loaded views (`app.js`, `configView.js`,
 * `sessionView.js`), so they must never pull in the speech stack: the ASR
 * bundle (`vosk-browser`) is only imported on demand (see voiceRuntime.js and
 * asr.js). Keep this module free of runtime imports.
 */

/** UI state machine of the voice input, reported via `onStatus`. */
export const VOICE_STATES = {
  IDLE: 'idle',
  LOADING: 'loading',
  // The stack is being prepared for a session: runtime/model load and the
  // microphone permission prompt. Only LISTENING means the recorder runs.
  STARTING: 'starting',
  LISTENING: 'listening',
  RECOGNIZING: 'recognizing',
  ERROR: 'error',
}

/** Model keys mapped to the archive name served under `/models/`. */
export const ASR_MODELS = {
  vosk: 'vosk-model-small-de-0.15',
}

export const DEFAULT_MODEL = 'vosk'

/**
 * Returns a human-readable status label for the current voice state.
 * @param {string} state
 * @returns {string}
 */
export function getVoiceStateLabel(state) {
  switch (state) {
    case VOICE_STATES.LOADING:
      return 'Modell wird geladen …'
    case VOICE_STATES.STARTING:
      return 'Sprache wird gestartet …'
    case VOICE_STATES.LISTENING:
      return 'Hört zu …'
    case VOICE_STATES.RECOGNIZING:
      return 'Erkennt …'
    case VOICE_STATES.ERROR:
      return 'Fehler'
    default:
      return ''
  }
}
