/**
 * One-shot transcription on an already loaded Vosk recognizer.
 *
 * Registers result/error listeners, feeds the audio and resolves with the
 * recognised text. A timeout guards against a hanging WASM worker.
 */

import { readEventDetail } from './asrEvents.js'

const TIMEOUT_MS = 6000

/**
 * @param {Object} recognizer Vosk KaldiRecognizer
 * @param {Float32Array} floatData 16 kHz mono samples
 * @param {number} sampleRate
 * @returns {Promise<string>} trimmed transcript
 */
export function recognizeOnce(recognizer, floatData, sampleRate) {
  return new Promise((resolve, reject) => {
    const startedAt = performance.now()
    let timeoutId = null

    function finish() {
      if (timeoutId) clearTimeout(timeoutId)
    }

    const onResult = (event) => {
      const detail = readEventDetail(event)
      if (detail?.event !== 'result') return
      finish()
      recognizer.removeEventListener('result', onResult)
      recognizer.removeEventListener('error', onError)
      const text = (detail.result?.text ?? '').trim()
      const ms = Math.round(performance.now() - startedAt)
      if (typeof console !== 'undefined') {
        console.info(
          `[asr] vosk inference: ${ms} ms for ${floatData.length} samples (${(floatData.length / sampleRate).toFixed(2)} s audio) → "${text}"`
        )
      }
      resolve(text)
    }

    const onError = (event) => {
      const detail = readEventDetail(event)
      finish()
      recognizer.removeEventListener('result', onResult)
      recognizer.removeEventListener('error', onError)
      reject(new Error(detail?.error || 'Erkennung fehlgeschlagen'))
    }

    recognizer.addEventListener('result', onResult)
    recognizer.addEventListener('error', onError)

    timeoutId = setTimeout(() => {
      recognizer.removeEventListener('result', onResult)
      recognizer.removeEventListener('error', onError)
      reject(new Error(`Erkennung hat nicht geantwortet (Timeout nach ${TIMEOUT_MS} ms)`))
    }, TIMEOUT_MS)

    // Use acceptWaveformFloat: it takes raw Float32 samples directly and does
    // not call getChannelData() (which is missing on some iOS AudioBuffers).
    recognizer.acceptWaveformFloat(floatData, sampleRate)
    recognizer.retrieveFinalResult()
  })
}
