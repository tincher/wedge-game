/**
 * Event bridge around a Vosk streaming recognizer.
 *
 * Exposes a small `on`/`off`/`acceptChunk`/`close` surface and forwards the
 * recognizer's `partialresult`, `result` and `error` events.
 */

import { readEventDetail } from './asrEvents.js'

const EVENTS = ['partialresult', 'result', 'error']

function forward(listeners, eventName, expectedType, event) {
  const detail = readEventDetail(event)
  if (detail?.event !== expectedType) return
  listeners[eventName].forEach((cb) => cb(detail))
}

function bindEvents(instance, listeners) {
  const handlers = {
    // The worker posts `event: "partialresult"` (vosk-browser's ServerMessage
    // and the inlined worker use the DOM event name, not "partial").
    partialresult: (event) => forward(listeners, 'partialresult', 'partialresult', event),
    result: (event) => forward(listeners, 'result', 'result', event),
    error: (event) => forward(listeners, 'error', 'error', event),
  }
  EVENTS.forEach((event) => instance.addEventListener(event, handlers[event]))
  return handlers
}

function unbindEvents(instance, handlers) {
  EVENTS.forEach((event) => instance.removeEventListener(event, handlers[event]))
}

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
  const handlers = bindEvents(instance, listeners)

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
      unbindEvents(instance, handlers)
      EVENTS.forEach((event) => {
        listeners[event] = []
      })
    },
  }
}
