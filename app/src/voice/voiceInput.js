/**
 * End-to-end voice input: recording → ASR → German number parsing.
 *
 * This module wires together the recorder, the local Whisper model and the
 * number parser. The UI drives it via `prepareVoiceModel`, `startVoiceCapture`
 * and `stopVoiceCapture`.
 */

import { loadAsrModel, transcribe, createStreamingRecognizer, getAsrStatus } from './asr.js'
import { startRecording, stopRecording, startStreamingRecording, stopStreamingRecording } from './recorder.js'
import { extractDistance } from './numberParser.js'
import { VOICE_STATES } from './voiceStates.js'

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
 * Ensures the selected speech model is loaded.
 * @param {string} modelKey registry key (see voiceStates.VOICE_MODELS)
 * @param {(progress: number) => void} [onProgress]
 */
export async function prepareVoiceModel(modelKey, onProgress) {
  if (e2eMockEnabled()) return
  if (!modelKey) {
    throw new Error('No speech model is loaded.')
  }
  const status = getAsrStatus()
  if (status.state === 'ready' && status.model === modelKey) return
  const result = await loadAsrModel(modelKey, onProgress, { offlineOnly: true })
  if (!result.success) {
    const error = new Error(result.error || 'Speech model could not be loaded')
    if (result.code) error.code = result.code
    throw error
  }
}

/**
 * Starts capturing audio. After `stopVoiceCapture` (or auto-stop) the audio is
 * transcribed and parsed; the first plausible number is passed to `onResult`.
 * @param {Object} options
 * @param {number} options.rangeMin
 * @param {number} options.rangeMax
 * @param {string} [options.modelKey] registry key of the selected model
 * @param {'de'|'en'} [options.lang] parsing language of that model
 * @param {(state: string) => void} [options.onStatus]
 * @param {(result: { value: number, transcript: string }) => void} options.onResult
 * @param {(error: Error) => void} options.onError
 */
export function startVoiceCapture({ rangeMin, rangeMax, modelKey, lang = 'de', onStatus, onResult, onError }) {
  if (!supportsVoice()) {
    onError?.(new Error('Voice input is not supported on this device.'))
    return
  }

  onStatus?.(VOICE_STATES.LISTENING)

  startRecording({
    onComplete: async ({ audioData, sampleRate, durationMs }) => {
      onStatus?.(VOICE_STATES.RECOGNIZING)
      const recognitionStart = performance.now()
      try {
        await prepareVoiceModel(modelKey)
        const transcript = await runTranscription(audioData, sampleRate)
        const recognitionMs = Math.round(performance.now() - recognitionStart)
        lastRecognition = { transcript, recognitionMs, durationMs }
        // Exposed for the device test protocol (device-test.md).
        if (typeof window !== 'undefined') {
          window.__lastRecognition = lastRecognition
          console.info(`[voice] recognition took ${recognitionMs} ms for ${durationMs} ms audio → "${transcript}"`)
        }
        const value = extractDistance(transcript, rangeMin, rangeMax, lang)
        if (value === null) {
          onError?.(new Error(`No plausible number recognized ("${transcript || 'nothing intelligible'}"). Please try again.`))
          onStatus?.(VOICE_STATES.IDLE)
        } else {
          onResult?.({ value, transcript, recognitionMs })
          onStatus?.(VOICE_STATES.IDLE)
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error)
        onError?.(new Error(`Recognition failed: ${message}`))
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
 * @param {string} options.modelKey registry key of the selected model
 * @param {'de'|'en'} [options.lang] parsing language of that model
 * @param {(result: { transcript: string }) => void} [options.onPartialResult]
 * @param {(result: { value: number, transcript: string }) => void} options.onResult
 * @param {(error: Error) => void} options.onError
 */
export function startContinuousVoiceCapture({ rangeMin, rangeMax, modelKey, lang = 'de', onPartialResult, onResult, onError }) {
  if (activeContinuousCapture) {
    onError?.(new Error('Speech recognition is already running'))
    return
  }

  if (!supportsVoice()) {
    onError?.(new Error('Voice input is not supported on this device.'))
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
            const value = extractDistance(transcript, rangeMin, rangeMax, lang)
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
        const value = extractDistance(transcript, rangeMin, rangeMax, lang)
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
        onError?.(new Error(detail?.error || 'Recognition failed'))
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
    if (!e2eMockEnabled()) {
      const asrStatus = getAsrStatus()
      if (asrStatus.state !== 'ready' || asrStatus.model !== modelKey) {
        if (!modelKey) throw new Error('No speech model is loaded.')
        const result = await loadAsrModel(modelKey, undefined, { offlineOnly: true })
        if (!result.success) {
          const error = new Error(result.error || 'Speech model could not be loaded')
          if (result.code) error.code = result.code
          throw error
        }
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

// Re-exports keep the existing imports working (sessionView, configView,
// tests). New code imports the tiny constants from voiceStates.js directly.
export { VOICE_STATES }
export { getVoiceStateLabel } from './voiceStates.js'
