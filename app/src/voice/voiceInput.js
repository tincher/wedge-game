/**
 * End-to-end push-to-talk voice input: recording → ASR → number parsing in the
 * language of the loaded speech model.
 *
 * This module owns the one-shot path and the public voice API the UI calls.
 * Hands-free session capture lives in `continuousCapture.js`; model loading
 * and recognition live in `asr.js`. Errors are English in every UI language.
 */

import { t } from '../i18n/index.js'
import { getAsrStatus, loadAsrModel, transcribe } from './asr.js'
import {
  isContinuousCaptureActive,
  startContinuousCapture,
  stopContinuousCapture,
} from './continuousCapture.js'
import { extractDistance } from './numberParser.js'
import { startRecording, stopRecording } from './recorder.js'
import { VOICE_STATES } from './voiceStates.js'
import {
  hasMockTranscriber,
  isE2eVoiceMockEnabled,
  isVoiceCaptureSupported,
} from './voiceEnvironment.js'

/**
 * Details about the most recent recognition, shown in the UI:
 * { transcript, recognitionMs, durationMs } – set after each run.
 */
export let lastRecognition = null

export function getLastRecognition() {
  return lastRecognition
}

export function isVoiceSupported() {
  return isVoiceCaptureSupported()
}

/**
 * Stores the latest recognition and mirrors it to the page for the device test
 * protocol (device-test.md).
 */
function recordRecognition(recognition) {
  lastRecognition = recognition
  if (typeof window !== 'undefined') {
    window.__lastRecognition = lastRecognition
  }
}

async function runTranscription(audioData, sampleRate) {
  if (isE2eVoiceMockEnabled() && hasMockTranscriber()) {
    return window.__e2eTranscribe(audioData, sampleRate)
  }
  return transcribe(audioData, sampleRate)
}

async function handleRecordingComplete(callbacks, { audioData, sampleRate, durationMs }) {
  const { rangeMin, rangeMax, modelKey, lang = 'de', onStatus, onResult, onError } = callbacks
  onStatus?.(VOICE_STATES.RECOGNIZING)
  const recognitionStart = performance.now()
  try {
    await prepareVoiceModel(modelKey)
    const transcript = await runTranscription(audioData, sampleRate)
    const recognitionMs = Math.round(performance.now() - recognitionStart)
    recordRecognition({ transcript, recognitionMs, durationMs })
    if (typeof window !== 'undefined') {
      console.info(
        `[voice] recognition took ${recognitionMs} ms for ${durationMs} ms audio → "${transcript}"`
      )
    }
    const value = extractDistance(transcript, rangeMin, rangeMax, lang)
    if (value === null) {
      onError?.(new Error(t('errors.voice.noPlausibleNumber', { transcript: transcript || t('errors.voice.nothingIntelligible') })))
      onStatus?.(VOICE_STATES.IDLE)
    } else {
      onResult?.({ value, transcript, recognitionMs })
      onStatus?.(VOICE_STATES.IDLE)
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    onError?.(new Error(t('errors.voice.recognitionFailedWith', { message })))
    onStatus?.(VOICE_STATES.ERROR)
  }
}

/**
 * Ensures the selected speech model is loaded from the offline cache. Never
 * downloads implicitly: the model list owns the download.
 * @param {string} modelKey registry key (see voiceStates.VOICE_MODELS)
 * @param {(progress: number) => void} [onProgress]
 */
export async function prepareVoiceModel(modelKey, onProgress) {
  if (isE2eVoiceMockEnabled()) return
  if (!modelKey) {
    throw new Error(t('errors.voice.modelNotLoaded'))
  }
  const status = getAsrStatus()
  if (status.state === 'ready' && status.model === modelKey) return
  const result = await loadAsrModel(modelKey, onProgress, { offlineOnly: true })
  if (!result.success) {
    const error = new Error(result.error || t('errors.voice.modelLoadFailed'))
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
 * @param {(result: { value: number, transcript: string, recognitionMs: number }) => void} options.onResult
 * @param {(error: Error) => void} options.onError
 */
export function startVoiceCapture({ rangeMin, rangeMax, modelKey, lang = 'de', onStatus, onResult, onError }) {
  if (!isVoiceCaptureSupported()) {
    onError?.(new Error(t('errors.voice.unsupported')))
    return
  }

  onStatus?.(VOICE_STATES.LISTENING)

  startRecording({
    onComplete: (recording) =>
      handleRecordingComplete(
        { rangeMin, rangeMax, modelKey, lang, onStatus, onResult, onError },
        recording
      ),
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

/**
 * Starts a continuous hands-free voice capture for an entire session.
 * Audio chunks are streamed to the ASR; plausible distance values are emitted
 * via `onResult`. Partial transcripts are emitted via `onPartialResult`.
 * @param {Object} options
 * @param {number} options.rangeMin
 * @param {number} options.rangeMax
 * @param {string} [options.modelKey] registry key of the selected model
 * @param {'de'|'en'} [options.lang] parsing language of that model
 * @param {(result: { transcript: string }) => void} [options.onPartialResult]
 * @param {(result: { value: number, transcript: string }) => void} options.onResult
 * @param {(error: Error) => void} options.onError
 * @param {() => void} [options.onListening] called when the recorder actually runs
 */
export function startContinuousVoiceCapture(options) {
  startContinuousCapture(options, { onRecognition: recordRecognition })
}

/**
 * Stops the active continuous voice capture.
 */
export function stopContinuousVoiceCapture() {
  stopContinuousCapture()
}

/**
 * Returns true while a continuous capture is currently active.
 */
export function isContinuousVoiceCaptureActive() {
  return isContinuousCaptureActive()
}

// Re-exports keep the existing imports working (sessionView, configView,
// tests). New code imports the tiny constants from voiceStates.js directly.
export { VOICE_STATES }
export { DEFAULT_MODEL, ASR_MODELS } from './voiceStates.js'
export { getVoiceStateLabel } from './voiceStates.js'
