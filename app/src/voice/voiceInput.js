/**
 * End-to-end voice input: recording → ASR → German number parsing.
 *
 * This module wires together the recorder, the local Whisper model and the
 * number parser. The UI drives it via `prepareVoiceModel`, `startVoiceCapture`
 * and `stopVoiceCapture`.
 */

import { loadAsrModel, transcribe, createStreamingRecognizer, getAsrStatus, DEFAULT_MODEL, ASR_MODELS } from './asr.js'
import { startRecording, stopRecording, startStreamingRecording, stopStreamingRecording } from './recorder.js'
import { extractDistance } from './numberParser.js'

export const VOICE_STATES = {
  IDLE: 'idle',
  LOADING: 'loading',
  LISTENING: 'listening',
  RECOGNIZING: 'recognizing',
  ERROR: 'error',
}

/**
 * Details about the most recent recognition, shown in the UI:
 * { transcript, recognitionMs, durationMs } – set after each run.
 */
export let lastRecognition = null

export function getLastRecognition() {
  return lastRecognition
}

function supportsVoice() {
  return typeof navigator !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia)
}

export function isVoiceSupported() {
  return supportsVoice()
}

/**
 * E2E test hook: when the page sets `window.__E2E_VOICE_MOCK__ = true`,
 * model loading is skipped and `window.__e2eTranscribe` is used instead of
 * the real Whisper pipeline.
 */
function e2eMockEnabled() {
  return typeof window !== 'undefined' && window.__E2E_VOICE_MOCK__ === true
}

async function runTranscription(audioData, sampleRate) {
  if (e2eMockEnabled() && typeof window.__e2eTranscribe === 'function') {
    return window.__e2eTranscribe(audioData, sampleRate)
  }
  return transcribe(audioData, sampleRate)
}

/**
 * Ensures the requested Whisper model is loaded.
 * @param {string} [modelKey]
 * @param {(progress: number) => void} [onProgress]
 */
export async function prepareVoiceModel(modelKey = DEFAULT_MODEL, onProgress) {
  if (e2eMockEnabled()) return
  const status = getAsrStatus()
  if (status.state === 'ready' && status.model === modelKey) return
  const result = await loadAsrModel(modelKey, onProgress)
  if (!result.success) {
    throw new Error(result.error || 'Sprachmodell konnte nicht geladen werden')
  }
}

/**
 * Returns a human-readable status label for the current voice state.
 * @param {string} state
 * @returns {string}
 */
export function getVoiceStateLabel(state) {
  switch (state) {
    case VOICE_STATES.LOADING:
      return 'Modell wird geladen …'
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

/**
 * Starts capturing audio. After `stopVoiceCapture` (or auto-stop) the audio is
 * transcribed and parsed; the first plausible number is passed to `onResult`.
 * @param {Object} options
 * @param {number} options.rangeMin
 * @param {number} options.rangeMax
 * @param {(state: string) => void} [options.onStatus]
 * @param {(result: { value: number, transcript: string }) => void} options.onResult
 * @param {(error: Error) => void} options.onError
 */
export function startVoiceCapture({ rangeMin, rangeMax, onStatus, onResult, onError }) {
  if (!supportsVoice()) {
    onError?.(new Error('Spracheingabe wird auf diesem Gerät nicht unterstützt.'))
    return
  }

  onStatus?.(VOICE_STATES.LISTENING)

  startRecording({
    onComplete: async ({ audioData, sampleRate, durationMs }) => {
      onStatus?.(VOICE_STATES.RECOGNIZING)
      const recognitionStart = performance.now()
      try {
        const transcript = await runTranscription(audioData, sampleRate)
        const recognitionMs = Math.round(performance.now() - recognitionStart)
        lastRecognition = { transcript, recognitionMs, durationMs }
        // Exposed for the device test protocol (device-test.md).
        if (typeof window !== 'undefined') {
          window.__lastRecognition = lastRecognition
          console.info(`[voice] recognition took ${recognitionMs} ms for ${durationMs} ms audio → "${transcript}"`)
        }
        const value = extractDistance(transcript, rangeMin, rangeMax)
        if (value === null) {
          onError?.(new Error(`Keine plausible Zahl erkannt („${transcript || 'nichts Verständliches'}“). Bitte wiederholen.`))
          onStatus?.(VOICE_STATES.IDLE)
        } else {
          onResult?.({ value, transcript, recognitionMs })
          onStatus?.(VOICE_STATES.IDLE)
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error)
        onError?.(new Error(`Erkennung fehlgeschlagen: ${message}`))
        onStatus?.(VOICE_STATES.ERROR)
      }
    },
    onError: (error) => {
      onError?.(error)
      onStatus?.(VOICE_STATES.ERROR)
    },
  })
}

/**
 * Stops the active voice capture and triggers recognition.
 */
export function stopVoiceCapture() {
  stopRecording()
}

let activeContinuousCapture = null

/**
 * Starts a continuous hands-free voice capture for an entire session.
 * Audio chunks are streamed to the ASR; plausible distance values are emitted
 * via `onResult`. Partial transcripts are emitted via `onPartialResult`.
 * @param {Object} options
 * @param {number} options.rangeMin
 * @param {number} options.rangeMax
 * @param {(result: { transcript: string }) => void} [options.onPartialResult]
 * @param {(result: { value: number, transcript: string }) => void} options.onResult
 * @param {(error: Error) => void} options.onError
 */
export function startContinuousVoiceCapture({ rangeMin, rangeMax, onPartialResult, onResult, onError }) {
  if (activeContinuousCapture) {
    onError?.(new Error('Spracherkennung läuft bereits'))
    return
  }

  if (!supportsVoice()) {
    onError?.(new Error('Spracheingabe wird auf diesem Gerät nicht unterstützt.'))
    return
  }

  const capture = { stopped: false }
  activeContinuousCapture = capture

  // The system (iOS audio session) can kill the MediaRecorder mid-session,
  // e.g. when TTS output starts. Restart the recorder a few times instead of
  // leaving the mic silently dead.
  const MAX_RECORDER_RESTARTS = 3
  let recorderRestarts = 0
  let restartTimer = null

  function cleanup() {
    capture.stopped = true
    if (restartTimer) {
      clearTimeout(restartTimer)
      restartTimer = null
    }
    capture.recognizer?.close()
    stopStreamingRecording()
    if (activeContinuousCapture === capture) {
      activeContinuousCapture = null
    }
  }
  capture.cleanup = cleanup

  function handleRecorderError(error) {
    if (capture.stopped) return
    if (error?.code === 'recording-interrupted' && recorderRestarts < MAX_RECORDER_RESTARTS) {
      recorderRestarts += 1
      if (typeof window !== 'undefined') {
        console.info(`[voice] recorder interrupted, restarting (${recorderRestarts}/${MAX_RECORDER_RESTARTS})`)
      }
      restartTimer = setTimeout(() => {
        restartTimer = null
        if (capture.stopped) return
        startStreaming().catch((error) => {
          cleanup()
          onError?.(error)
        })
      }, 400)
      return
    }
    cleanup()
    onError?.(error)
  }

  const startStreaming = async () => {
    if (e2eMockEnabled()) {
      // E2E mock path: use the mock transcribe pipeline for full chunks.
      await startStreamingRecording({
        onChunk: async (chunk) => {
          if (capture.stopped) return
          recorderRestarts = 0
          if (typeof window.__e2eTranscribe === 'function') {
            const transcript = await window.__e2eTranscribe(chunk.audioData, chunk.sampleRate)
            const value = extractDistance(transcript, rangeMin, rangeMax)
            if (value !== null) {
              onResult?.({ value, transcript })
            }
          }
        },
        onError: handleRecorderError,
      })
      return
    }

    // Fresh recognizer on every (re)start so a partial utterance from before
    // an interruption does not corrupt the next result.
    capture.recognizer?.close()
    const recognizer = createStreamingRecognizer()
    capture.recognizer = recognizer

    recognizer
      .on('partialresult', (detail) => {
        if (capture.stopped) return
        const transcript = (detail.result?.partial ?? '').trim()
        onPartialResult?.({ transcript })
      })
      .on('result', (detail) => {
        if (capture.stopped) return
        const transcript = (detail.result?.text ?? '').trim()
        if (!transcript) return
        const value = extractDistance(transcript, rangeMin, rangeMax)
        if (value === null) return
        lastRecognition = { transcript, recognitionMs: null, durationMs: null }
        if (typeof window !== 'undefined') {
          window.__lastRecognition = lastRecognition
          console.info(`[voice] continuous result: "${transcript}" → ${value}`)
        }
        onResult?.({ value, transcript })
      })
      .on('error', (detail) => {
        if (capture.stopped) return
        onError?.(new Error(detail?.error || 'Erkennung fehlgeschlagen'))
      })

    await startStreamingRecording({
      onChunk: (chunk) => {
        if (capture.stopped) return
        recorderRestarts = 0
        recognizer.acceptChunk(chunk)
      },
      onError: handleRecorderError,
    })
  }

  const start = async () => {
    if (!e2eMockEnabled() && getAsrStatus().state !== 'ready') {
      const result = await loadAsrModel(DEFAULT_MODEL)
      if (!result.success) {
        throw new Error(result.error || 'Sprachmodell konnte nicht geladen werden')
      }
    }

    if (capture.stopped) return

    await startStreaming()
  }

  start().catch((error) => {
    cleanup()
    onError?.(error)
  })
}

/**
 * Stops the active continuous voice capture.
 */
export function stopContinuousVoiceCapture() {
  if (!activeContinuousCapture) return
  const capture = activeContinuousCapture
  if (typeof capture.cleanup === 'function') {
    capture.cleanup()
    return
  }
  capture.stopped = true
  capture.recognizer?.close()
  stopStreamingRecording()
  activeContinuousCapture = null
}

/**
 * Returns true while a continuous capture is currently active.
 */
export function isContinuousVoiceCaptureActive() {
  return activeContinuousCapture !== null && !activeContinuousCapture.stopped
}

export { DEFAULT_MODEL, ASR_MODELS }
