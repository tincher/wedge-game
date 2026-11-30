/**
 * One-shot transcription on an already loaded Vosk recognizer.
 *
 * Registers result/error listeners, feeds the audio and resolves with the
 * recognised text. A timeout guards against a hanging WASM worker.
 * Errors are English in every UI language.
 */

import { t } from '../i18n/index.js'
import { readEventDetail } from './asrEvents.js'

const TIMEOUT_MS = 6000

function logInference(startedAt, floatData, sampleRate, text) {
  const ms = Math.round(performance.now() - startedAt)
  if (typeof console === 'undefined') return
  console.info(
    `[asr] vosk inference: ${ms} ms for ${floatData.length} samples (${(floatData.length / sampleRate).toFixed(2)} s audio) → "${text}"`
  )
}

/**
 * @param {Object} recognizer Vosk KaldiRecognizer
 * @param {Float32Array} floatData 16 kHz mono samples
 * @param {number} sampleRate
 * @returns {Promise<string>} trimmed transcript
 */
export function recognizeOnce(recognizer, floatData, sampleRate) {
  return new Promise((resolve, reject) => {
    const startedAt = performance.now()
    const handlers = {}
    let timeoutId = null

    function finish() {
      if (timeoutId) clearTimeout(timeoutId)
      recognizer.removeEventListener('result', handlers.onResult)
      recognizer.removeEventListener('error', handlers.onError)
    }

    handlers.onResult = (event) => {
      const detail = readEventDetail(event)
      if (detail?.event !== 'result') return
      finish()
      const text = (detail.result?.text ?? '').trim()
      logInference(startedAt, floatData, sampleRate, text)
      resolve(text)
    }

    handlers.onError = (event) => {
      const detail = readEventDetail(event)
      finish()
      reject(new Error(detail?.error || t('errors.voice.recognitionFailed')))
    }

    recognizer.addEventListener('result', handlers.onResult)
    recognizer.addEventListener('error', handlers.onError)

    timeoutId = setTimeout(() => {
      finish()
      reject(new Error(t('errors.voice.recognitionTimeout', { ms: TIMEOUT_MS })))
    }, TIMEOUT_MS)

    // Use acceptWaveformFloat: it takes raw Float32 samples directly and does
    // not call getChannelData() (which is missing on some iOS AudioBuffers).
    recognizer.acceptWaveformFloat(floatData, sampleRate)
    recognizer.retrieveFinalResult()
  })
}
