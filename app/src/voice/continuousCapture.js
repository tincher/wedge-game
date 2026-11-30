/**
 * Hands-free continuous voice capture for a whole training session.
 *
 * Streams recorder chunks into a dedicated streaming ASR recognizer and emits
 * plausible distance values in the loaded model's language. An iOS
 * audio-session interruption can kill the recorder mid-session (e.g. when TTS
 * output starts); the capture then restarts it a few times instead of leaving
 * the microphone silently dead.
 *
 * Errors are English in every UI language. The model key comes from the caller
 * (the settings registry selection); recognition only reads the offline cache.
 */

import { t } from '../i18n/index.js'
import { createStreamingRecognizer, getAsrStatus, loadAsrModel } from './asr.js'
import { extractDistance } from './numberParser.js'
import { startStreamingRecording, stopStreamingRecording } from './recorder.js'
import { DEFAULT_MODEL } from './voiceStates.js'
import {
  hasMockTranscriber,
  isE2eVoiceMockEnabled,
  isVoiceCaptureSupported,
} from './voiceEnvironment.js'

const MAX_RECORDER_RESTARTS = 3
const RESTART_DELAY_MS = 400

let activeCapture = null

function createCapture(options, hooks) {
  return {
    rangeMin: options.rangeMin,
    rangeMax: options.rangeMax,
    modelKey: options.modelKey ?? DEFAULT_MODEL,
    lang: options.lang ?? 'de',
    onPartialResult: options.onPartialResult,
    onResult: options.onResult,
    onError: options.onError,
    onListening: options.onListening,
    onRecognition: hooks?.onRecognition,
    recognizer: null,
    restarts: 0,
    restartTimer: null,
    stopped: false,
    startStreaming: null,
  }
}

function clearRestartTimer(capture) {
  if (!capture.restartTimer) return
  clearTimeout(capture.restartTimer)
  capture.restartTimer = null
}

function cleanupCapture(capture) {
  capture.stopped = true
  clearRestartTimer(capture)
  capture.recognizer?.close()
  stopStreamingRecording()
  if (activeCapture === capture) {
    activeCapture = null
  }
}

function restartStreaming(capture) {
  capture.restartTimer = setTimeout(() => {
    capture.restartTimer = null
    if (capture.stopped) return
    capture
      .startStreaming()
      .then((started) => {
        if (started && !capture.stopped) capture.onListening?.()
      })
      .catch((error) => {
        cleanupCapture(capture)
        capture.onError?.(error)
      })
  }, RESTART_DELAY_MS)
}

function handleRecorderError(capture, error) {
  if (capture.stopped) return
  if (error?.code === 'recording-interrupted' && capture.restarts < MAX_RECORDER_RESTARTS) {
    capture.restarts += 1
    if (typeof window !== 'undefined') {
      console.info(
        `[voice] recorder interrupted, restarting (${capture.restarts}/${MAX_RECORDER_RESTARTS})`
      )
    }
    restartStreaming(capture)
    return
  }
  cleanupCapture(capture)
  capture.onError?.(error)
}

function handlePartialResult(capture, detail) {
  if (capture.stopped) return
  const transcript = (detail.result?.partial ?? '').trim()
  capture.onPartialResult?.({ transcript })
}

function handleResult(capture, detail) {
  if (capture.stopped) return
  const transcript = (detail.result?.text ?? '').trim()
  if (!transcript) return
  const value = extractDistance(transcript, capture.rangeMin, capture.rangeMax, capture.lang)
  if (value === null) return
  capture.onRecognition?.({ transcript, recognitionMs: null, durationMs: null })
  if (typeof window !== 'undefined') {
    console.info(`[voice] continuous result: "${transcript}" → ${value}`)
  }
  capture.onResult?.({ value, transcript })
}

function handleRecognizerError(capture, detail) {
  if (capture.stopped) return
  capture.onError?.(new Error(detail?.error || t('errors.voice.recognitionFailed')))
}

function bindRecognizer(capture, recognizer) {
  recognizer
    .on('partialresult', (detail) => handlePartialResult(capture, detail))
    .on('result', (detail) => handleResult(capture, detail))
    .on('error', (detail) => handleRecognizerError(capture, detail))
}

async function startMockStreaming(capture) {
  return startStreamingRecording({
    onChunk: async (chunk) => {
      if (capture.stopped) return
      capture.restarts = 0
      if (!hasMockTranscriber()) return
      const transcript = await window.__e2eTranscribe(chunk.audioData, chunk.sampleRate)
      const value = extractDistance(transcript, capture.rangeMin, capture.rangeMax, capture.lang)
      if (value !== null) {
        capture.onResult?.({ value, transcript })
      }
    },
    onError: (error) => handleRecorderError(capture, error),
  })
}

async function startRecognizerStreaming(capture) {
  // Fresh recognizer on every (re)start so a partial utterance from before an
  // interruption does not corrupt the next result.
  capture.recognizer?.close()
  const recognizer = createStreamingRecognizer()
  capture.recognizer = recognizer
  bindRecognizer(capture, recognizer)

  return startStreamingRecording({
    onChunk: (chunk) => {
      if (capture.stopped) return
      capture.restarts = 0
      recognizer.acceptChunk(chunk)
    },
    onError: (error) => handleRecorderError(capture, error),
  })
}

async function startStreaming(capture) {
  if (isE2eVoiceMockEnabled()) {
    return startMockStreaming(capture)
  }
  return startRecognizerStreaming(capture)
}

async function ensureModelLoaded(capture) {
  if (isE2eVoiceMockEnabled()) return
  const status = getAsrStatus()
  if (status.state === 'ready' && status.model === capture.modelKey) return
  const result = await loadAsrModel(capture.modelKey, undefined, { offlineOnly: true })
  if (!result.success) {
    const error = new Error(result.error || t('errors.voice.modelLoadFailed'))
    if (result.code) error.code = result.code
    throw error
  }
}

async function startCapture(capture) {
  await ensureModelLoaded(capture)
  if (capture.stopped) return false
  return startStreaming(capture)
}

/**
 * Starts a continuous hands-free capture for an entire session.
 *
 * `hooks.onRecognition` is internal to the voice input module and receives
 * every accepted recognition so the module can publish `lastRecognition`.
 * @param {Object} options see startContinuousVoiceCapture in voiceInput.js
 * @param {{ onRecognition?: (recognition: Object) => void }} [hooks]
 */
export function startContinuousCapture(options, hooks) {
  if (activeCapture) {
    options.onError?.(new Error(t('errors.voice.captureAlreadyRunning')))
    return
  }

  if (!isVoiceCaptureSupported()) {
    options.onError?.(new Error(t('errors.voice.unsupported')))
    return
  }

  const capture = createCapture(options, hooks)
  capture.startStreaming = () => startStreaming(capture)
  activeCapture = capture

  startCapture(capture)
    .then((started) => {
      // Only a recorder that is actually running may claim to listen: a denied
      // microphone or a dead recognizer already reported through onError.
      if (started && !capture.stopped) capture.onListening?.()
    })
    .catch((error) => {
      cleanupCapture(capture)
      capture.onError?.(error)
    })
}

/** Stops the active continuous capture, if any. */
export function stopContinuousCapture() {
  if (!activeCapture) return
  cleanupCapture(activeCapture)
}

/** True while a continuous capture is running. */
export function isContinuousCaptureActive() {
  return activeCapture !== null && !activeCapture.stopped
}
