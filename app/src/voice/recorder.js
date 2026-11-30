/**
 * Push-to-talk and streaming audio recorder.
 *
 * Records from the device microphone, resamples the result to 16 kHz mono
 * and enforces a maximum clip length of 6 seconds for push-to-talk.
 * The streaming variant emits 16 kHz mono Float32Array chunks while recording.
 *
 * Errors are English in every UI language (see `server-message-localization`).
 */

import { t } from '../i18n/index.js'
import { resampleTo16kMono } from './audioResampler.js'
import { encodeWavBlob } from './wavEncoder.js'

const MAX_DURATION_MS = 6000
const DEFAULT_CHUNK_MS = 500
const SAMPLE_RATE = 16000
const INTERRUPTED_ERROR_CODE = 'recording-interrupted'

let mediaRecorder = null
let audioChunks = []
let stream = null
let autoStopTimer = null
let activeCallbacks = null

let streamingRecorder = null
let streamingStream = null
let streamingInterval = null
let streamingCallbacks = null
let streamingAudioContext = null
let streamingBlobs = []
let streamingLastEmittedSamples = 0
let streamingIsProcessing = false
// True once stopStreamingRecording() was called – distinguishes an intentional
// stop from the system killing the recorder (e.g. iOS audio-session
// interruption when TTS plays while recording).
let streamingStopRequested = false

function reset() {
  mediaRecorder = null
  audioChunks = []
  stream = null
  autoStopTimer = null
  activeCallbacks = null
}

function resetStreaming() {
  streamingRecorder = null
  streamingStream = null
  streamingInterval = null
  streamingCallbacks = null
  streamingAudioContext = null
  streamingBlobs = []
  streamingLastEmittedSamples = 0
  streamingIsProcessing = false
  streamingStopRequested = false
}

function stopTracks(mediaStream) {
  mediaStream?.getTracks().forEach((track) => track.stop())
}

function createInterruptedError() {
  const error = new Error(t('errors.voice.recorder.interrupted'))
  error.code = INTERRUPTED_ERROR_CODE
  return error
}

function rejectIfBusy(onError) {
  if (!isRecording() && !isStreaming()) return false
  onError?.(new Error(t('errors.voice.recorder.busy')))
  return true
}

/**
 * Decodes the recorded blobs and resamples them. The AudioContext is closed
 * after a successful resample, exactly like the original flow.
 * @param {Blob} blob
 * @returns {Promise<Float32Array>}
 */
async function decodeRecordingBlob(blob) {
  const arrayBuffer = await blob.arrayBuffer()
  const audioContext = new AudioContext()
  const decoded = await audioContext.decodeAudioData(arrayBuffer)
  const audioData = await resampleTo16kMono(decoded)
  await audioContext.close()
  return audioData
}

async function finalizeRecording() {
  if (!activeCallbacks) return
  const { onComplete, onError } = activeCallbacks

  try {
    const blob = new Blob(audioChunks, { type: mediaRecorder.mimeType || 'audio/mp4' })
    const audioData = await decodeRecordingBlob(blob)
    onComplete?.({
      audioData,
      sampleRate: SAMPLE_RATE,
      durationMs: (audioData.length / SAMPLE_RATE) * 1000,
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    onError?.(new Error(t('errors.voice.recorder.processingFailed', { message })))
  } finally {
    stopTracks(stream)
    clearTimeout(autoStopTimer)
    reset()
  }
}

function installPushToTalkHandlers(onError) {
  mediaRecorder.ondataavailable = (event) => {
    if (event.data && event.data.size > 0) {
      audioChunks.push(event.data)
    }
  }

  mediaRecorder.onstop = () => finalizeRecording()

  mediaRecorder.onerror = () => {
    onError?.(new Error(t('errors.voice.recorder.failed')))
    stopTracks(stream)
    clearTimeout(autoStopTimer)
    reset()
  }
}

/**
 * Watches for the system ending a track: iOS mutes/ends the mic track when
 * the audio session is interrupted, e.g. by speech output starting.
 */
function watchTrackInterruptions(mediaStream) {
  mediaStream.getTracks().forEach((track) => {
    track.addEventListener?.('ended', () => {
      if (streamingStopRequested) return
      if (!isStreaming()) return
      // Route through the normal stop path so onstop reports the interruption.
      try {
        streamingRecorder.stop()
      } catch {
        // Recorder already dead – onstop/onerror handling takes over.
      }
    })
  })
}

function openStreamingAudioContext(onError) {
  try {
    const audioContext = new AudioContext()
    // The context may start suspended (created outside a user gesture after an
    // async model load); only decoding is needed, but resume best-effort.
    audioContext.resume?.().catch(() => {})
    return audioContext
  } catch {
    onError?.(new Error(t('errors.voice.recorder.audioContextFailed')))
    stopTracks(streamingStream)
    resetStreaming()
    return null
  }
}

function createStreamingMediaRecorder(onError) {
  try {
    return new MediaRecorder(streamingStream)
  } catch {
    onError?.(new Error(t('errors.voice.recorder.recorderFailed')))
    stopTracks(streamingStream)
    streamingAudioContext.close().catch(() => {})
    resetStreaming()
    return null
  }
}

function installStreamingHandlers() {
  streamingRecorder.ondataavailable = (event) => {
    if (event.data && event.data.size > 0) {
      streamingBlobs.push(event.data)
    }
  }

  streamingRecorder.onerror = () => {
    const callbacks = streamingCallbacks
    // Error already reported here – prevent onstop from reporting a second one.
    streamingStopRequested = true
    callbacks?.onError?.(new Error(t('errors.voice.recorder.streamingFailed')))
    cleanupStreaming()
  }

  streamingRecorder.onstop = () => {
    const wasRequested = streamingStopRequested
    const callbacks = streamingCallbacks
    cleanupStreaming()
    if (!wasRequested) {
      // The recorder stopped on its own (iOS audio-session interruption). The
      // caller needs to know so it can restart the capture – otherwise the mic
      // silently stays dead for the rest of the session.
      callbacks?.onError?.(createInterruptedError())
    }
  }
}

function startStreamingTicker(intervalMs) {
  streamingInterval = setInterval(() => {
    if (streamingRecorder?.state === 'recording') {
      streamingRecorder.requestData()
      processStreaming()
    }
  }, intervalMs)
}

function emitNewStreamingSamples(audioData) {
  if (audioData.length <= streamingLastEmittedSamples) return
  const delta = audioData.slice(streamingLastEmittedSamples)
  streamingLastEmittedSamples = audioData.length
  streamingCallbacks?.onChunk?.({
    audioData: delta,
    sampleRate: SAMPLE_RATE,
    durationMs: (delta.length / SAMPLE_RATE) * 1000,
  })
}

/**
 * Reports a decode failure only once enough audio accumulated: early chunks
 * can fail because the container header is not complete yet.
 */
function handleChunkProcessingError(error) {
  const totalSize = streamingBlobs.reduce((sum, blob) => sum + blob.size, 0)
  if (totalSize <= 50000) return
  const message = error instanceof Error ? error.message : String(error)
  streamingCallbacks?.onError?.(new Error(t('errors.voice.recorder.chunkFailed', { message })))
  stopStreamingRecording()
}

async function processStreaming() {
  if (streamingIsProcessing || streamingBlobs.length === 0) return
  streamingIsProcessing = true
  try {
    const blob = new Blob(streamingBlobs, { type: streamingRecorder?.mimeType || 'audio/mp4' })
    const arrayBuffer = await blob.arrayBuffer()
    const decoded = await streamingAudioContext.decodeAudioData(arrayBuffer)
    const audioData = await resampleTo16kMono(decoded)
    emitNewStreamingSamples(audioData)
  } catch (error) {
    handleChunkProcessingError(error)
  } finally {
    streamingIsProcessing = false
  }
}

function cleanupStreaming() {
  if (streamingInterval) {
    clearInterval(streamingInterval)
    streamingInterval = null
  }
  if (streamingStream) {
    streamingStream.getTracks().forEach((track) => track.stop())
    streamingStream = null
  }
  if (streamingAudioContext) {
    streamingAudioContext.close().catch(() => {})
    streamingAudioContext = null
  }
  resetStreaming()
}

export function isRecording() {
  return mediaRecorder?.state === 'recording'
}

export function isStreaming() {
  return streamingRecorder?.state === 'recording'
}

/**
 * Starts a new push-to-talk recording.
 * @param {Object} callbacks
 * @param {(result: { audioData: Float32Array, sampleRate: number, durationMs: number }) => void} callbacks.onComplete
 * @param {(error: Error) => void} callbacks.onError
 */
export async function startRecording({ onComplete, onError }) {
  if (rejectIfBusy(onError)) return

  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true })
  } catch {
    onError?.(new Error(t('errors.voice.recorder.microphoneDenied')))
    reset()
    return
  }

  activeCallbacks = { onComplete, onError }
  audioChunks = []

  try {
    mediaRecorder = new MediaRecorder(stream)
  } catch {
    onError?.(new Error(t('errors.voice.recorder.recorderFailed')))
    stopTracks(stream)
    reset()
    return
  }

  installPushToTalkHandlers(onError)
  mediaRecorder.start()

  autoStopTimer = setTimeout(() => {
    if (isRecording()) {
      mediaRecorder.stop()
    }
  }, MAX_DURATION_MS)
}

/**
 * Stops the active push-to-talk recording.
 */
export function stopRecording() {
  if (isRecording()) {
    clearTimeout(autoStopTimer)
    mediaRecorder.stop()
  }
}

/**
 * Starts a continuous streaming recording that emits resampled 16 kHz mono
 * audio chunks while recording.
 * @param {Object} callbacks
 * @param {(chunk: { audioData: Float32Array, sampleRate: number, durationMs: number }) => void} callbacks.onChunk
 * @param {(error: Error) => void} callbacks.onError
 * @param {number} [callbacks.intervalMs=500] - approximate ms between chunks
 * @returns {Promise<boolean>} true only once the recorder is actually recording
 */
export async function startStreamingRecording({ onChunk, onError, intervalMs = DEFAULT_CHUNK_MS }) {
  if (rejectIfBusy(onError)) return false

  try {
    streamingStream = await navigator.mediaDevices.getUserMedia({ audio: true })
  } catch {
    onError?.(new Error(t('errors.voice.recorder.microphoneDenied')))
    resetStreaming()
    return false
  }

  streamingCallbacks = { onChunk, onError }
  watchTrackInterruptions(streamingStream)

  streamingAudioContext = openStreamingAudioContext(onError)
  if (!streamingAudioContext) return false

  streamingRecorder = createStreamingMediaRecorder(onError)
  if (!streamingRecorder) return false

  installStreamingHandlers()

  streamingStopRequested = false
  streamingRecorder.start(intervalMs)
  startStreamingTicker(intervalMs)
  return true
}

/**
 * Stops the active streaming recording.
 */
export function stopStreamingRecording() {
  if (isStreaming()) {
    streamingStopRequested = true
    clearInterval(streamingInterval)
    streamingInterval = null
    streamingRecorder.stop()
  }
}

/**
 * Returns a debug playback URL for a recorded Float32Array.
 * @param {Float32Array} audioData
 * @param {number} sampleRate
 * @returns {string} object URL
 */
export function createPlaybackUrl(audioData, sampleRate) {
  return URL.createObjectURL(encodeWavBlob(audioData, sampleRate))
}
