/**
 * Event bridge around a Vosk streaming recognizer.
 *
 * Exposes a small `on`/`off`/`acceptChunk`/`close` surface and forwards the
 * recognizer's `partialresult`, `result` and `error` events.
 */

import { readEventDetail } from './asrEvents.js'

const EVENTS = ['partialresult', 'result', 'error']

/**
 * Wraps a Vosk KaldiRecognizer instance.
 * @param {Object} instance recognizer with `addEventListener`, `removeEventListener` and `acceptWaveformFloat`
 * @returns {{
 *   acceptChunk: (chunk: { audioData: Float32Array, sampleRate?: number }) => void,
 *   on: (event: 'partialresult' | 'result' | 'error', callback: (detail: any) => void) => Object,
 *   off: (event: 'partialresult' | 'result' | 'error', callback: (detail: any) => void) => Object,
 *   close: () => void
 * }}
 */
export function attachStreamingRecognizer(instance) {
  const listeners = { partialresult: [], result: [], error: [] }

  function emit(event, detail) {
    listeners[event].forEach((cb) => cb(detail))
  }

  function onPartialResult(event) {
    const detail = readEventDetail(event)
    if (detail?.event !== 'partial') return
    emit('partialresult', detail)
  }

  function onResult(event) {
    const detail = readEventDetail(event)
    if (detail?.event !== 'result') return
    emit('result', detail)
  }

  function onError(event) {
    const detail = readEventDetail(event)
    if (detail?.event !== 'error') return
    emit('error', detail)
  }

  instance.addEventListener('partialresult', onPartialResult)
  instance.addEventListener('result', onResult)
  instance.addEventListener('error', onError)

  function detach() {
    instance.removeEventListener('partialresult', onPartialResult)
    instance.removeEventListener('result', onResult)
    instance.removeEventListener('error', onError)
    EVENTS.forEach((event) => {
      listeners[event] = []
    })
  }

  return {
    acceptChunk({ audioData, sampleRate = 16000 }) {
      instance.acceptWaveformFloat(audioData, sampleRate)
    },
    on(event, callback) {
      listeners[event]?.push(callback)
      return this
    },
    off(event, callback) {
      listeners[event] = (listeners[event] ?? []).filter((cb) => cb !== callback)
      return this
    },
    close() {
      detach()
    },
  }
}
