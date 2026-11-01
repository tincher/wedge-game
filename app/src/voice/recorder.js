/**
 * Push-to-talk and streaming audio recorder.
 *
 * Records from the device microphone, resamples the result to 16 kHz mono
 * and enforces a maximum clip length of 6 seconds for push-to-talk.
 * The streaming variant emits 16 kHz mono Float32Array chunks while recording.
 */

const MAX_DURATION_MS = 6000
const DEFAULT_CHUNK_MS = 500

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

function createInterruptedError() {
  const error = new Error('Aufnahme wurde unterbrochen (z. B. durch die System-Audioausgabe).')
  error.code = 'recording-interrupted'
  return error
}

export function isRecording() {
  return mediaRecorder?.state === 'recording'
}

export function isStreaming() {
  return streamingRecorder?.state === 'recording'
}

function getChannel0(buffer) {
  if (buffer && typeof buffer.getChannelData === 'function') {
    return buffer.getChannelData(0)
  }
  return null
}

/**
 * Fallback resampler for environments where OfflineAudioContext is missing
 * or returns an object without getChannelData (seen on some iOS versions in
 * home-screen PWAs). Linear interpolation, mono, 16 kHz.
 */
function resampleManually(audioBuffer, targetSampleRate = 16000) {
  const sourceRate = audioBuffer.sampleRate || targetSampleRate
  const sourceData = getChannel0(audioBuffer)
  if (!sourceData) return null
  const duration = audioBuffer.duration || sourceData.length / sourceRate
  const targetLength = Math.max(1, Math.ceil(duration * targetSampleRate))
  const output = new Float32Array(targetLength)
  const ratio = sourceRate / targetSampleRate
  for (let i = 0; i < targetLength; i++) {
    const pos = i * ratio
    const idx = Math.floor(pos)
    const frac = pos - idx
    const a = sourceData[idx] ?? 0
    const b = sourceData[idx + 1] ?? a
    output[i] = a + (b - a) * frac
  }
  return output
}

async function resampleTo16kMono(audioBuffer) {
  const targetLength = Math.max(1, Math.ceil((audioBuffer.duration || 0) * 16000))
  try {
    const offline = new OfflineAudioContext(1, targetLength, 16000)
    const source = offline.createBufferSource()
    source.buffer = audioBuffer
    source.connect(offline.destination)
    source.start()
    const rendered = await offline.startRendering()
    const channel = getChannel0(rendered)
    if (channel) return channel
  } catch {
    // fall through to manual resampling
  }
  const manual = resampleManually(audioBuffer, 16000)
  if (!manual) {
    throw new Error('Resampling nicht möglich (kein Audiokanal verfügbar)')
  }
  return manual
}

async function finalizeRecording() {
  if (!activeCallbacks) return
  const { onComplete, onError } = activeCallbacks

  try {
    const blob = new Blob(audioChunks, { type: mediaRecorder.mimeType || 'audio/mp4' })
    const arrayBuffer = await blob.arrayBuffer()
    const audioContext = new AudioContext()
    const decoded = await audioContext.decodeAudioData(arrayBuffer)
    const audioData = await resampleTo16kMono(decoded)
    await audioContext.close()

    onComplete?.({
      audioData,
      sampleRate: 16000,
      durationMs: (audioData.length / 16000) * 1000,
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    onError?.(new Error(`Verarbeitung der Aufnahme fehlgeschlagen: ${message}`))
  } finally {
    if (stream) {
      stream.getTracks().forEach((track) => track.stop())
    }
    clearTimeout(autoStopTimer)
    reset()
  }
}

/**
 * Starts a new recording.
 * @param {Object} callbacks
 * @param {(result: { audioData: Float32Array, sampleRate: number, durationMs: number }) => void} callbacks.onComplete
 * @param {(error: Error) => void} callbacks.onError
 */
export async function startRecording({ onComplete, onError }) {
  if (isRecording() || isStreaming()) {
    onError?.(new Error('Bereits am Aufnehmen'))
    return
  }

  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true })
  } catch (error) {
    onError?.(new Error('Mikrofon-Zugriff verweigert. Bitte erlaube den Zugriff in den Einstellungen.'))
    reset()
    return
  }

  activeCallbacks = { onComplete, onError }
  audioChunks = []

  try {
    mediaRecorder = new MediaRecorder(stream)
  } catch (error) {
    onError?.(new Error('Audio-Recorder konnte nicht erstellt werden.'))
    stream.getTracks().forEach((track) => track.stop())
    reset()
    return
  }

  mediaRecorder.ondataavailable = (event) => {
    if (event.data && event.data.size > 0) {
      audioChunks.push(event.data)
    }
  }

  mediaRecorder.onstop = () => finalizeRecording()

  mediaRecorder.onerror = () => {
    onError?.(new Error('Aufnahme fehlgeschlagen.'))
    if (stream) stream.getTracks().forEach((track) => track.stop())
    clearTimeout(autoStopTimer)
    reset()
  }

  mediaRecorder.start()

  autoStopTimer = setTimeout(() => {
    if (isRecording()) {
      mediaRecorder.stop()
    }
  }, MAX_DURATION_MS)
}

/**
 * Stops the active recording.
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
 */
export async function startStreamingRecording({ onChunk, onError, intervalMs = DEFAULT_CHUNK_MS }) {
  if (isRecording() || isStreaming()) {
    onError?.(new Error('Bereits am Aufnehmen'))
    return
  }

  try {
    streamingStream = await navigator.mediaDevices.getUserMedia({ audio: true })
  } catch (error) {
    onError?.(new Error('Mikrofon-Zugriff verweigert. Bitte erlaube den Zugriff in den Einstellungen.'))
    resetStreaming()
    return
  }

  streamingCallbacks = { onChunk, onError }

  // Watch for the system ending a track (iOS mutes/ends the mic track when the
  // audio session is interrupted, e.g. by speech output starting).
  streamingStream.getTracks().forEach((track) => {
    track.addEventListener?.('ended', () => {
      if (streamingStopRequested) return
      if (isStreaming()) {
        // Route through the normal stop path so onstop reports the interruption.
        try {
          streamingRecorder.stop()
        } catch {
          // Recorder already dead – onstop/onerror handling takes over.
        }
      }
    })
  })

  try {
    streamingAudioContext = new AudioContext()
    // The context may start suspended (created outside a user gesture after an
    // async model load); only decoding is needed, but resume best-effort.
    streamingAudioContext.resume?.().catch(() => {})
  } catch (error) {
    onError?.(new Error('Audio-Context konnte nicht erstellt werden.'))
    streamingStream.getTracks().forEach((track) => track.stop())
    resetStreaming()
    return
  }

  try {
    streamingRecorder = new MediaRecorder(streamingStream)
  } catch (error) {
    onError?.(new Error('Audio-Recorder konnte nicht erstellt werden.'))
    streamingStream.getTracks().forEach((track) => track.stop())
    streamingAudioContext.close().catch(() => {})
    resetStreaming()
    return
  }

  streamingRecorder.ondataavailable = (event) => {
    if (event.data && event.data.size > 0) {
      streamingBlobs.push(event.data)
    }
  }

  streamingRecorder.onerror = () => {
    const callbacks = streamingCallbacks
    // Error already reported here – prevent onstop from reporting a second one.
    streamingStopRequested = true
    callbacks?.onError?.(new Error('Streaming-Aufnahme fehlgeschlagen.'))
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

  streamingStopRequested = false
  streamingRecorder.start(intervalMs)

  streamingInterval = setInterval(() => {
    if (streamingRecorder?.state === 'recording') {
      streamingRecorder.requestData()
      processStreaming()
    }
  }, intervalMs)
}

async function processStreaming() {
  if (streamingIsProcessing || streamingBlobs.length === 0) return
  streamingIsProcessing = true
  try {
    const blob = new Blob(streamingBlobs, { type: streamingRecorder?.mimeType || 'audio/mp4' })
    const arrayBuffer = await blob.arrayBuffer()
    const decoded = await streamingAudioContext.decodeAudioData(arrayBuffer)
    const audioData = await resampleTo16kMono(decoded)
    if (audioData.length > streamingLastEmittedSamples) {
      const delta = audioData.slice(streamingLastEmittedSamples)
      streamingLastEmittedSamples = audioData.length
      streamingCallbacks?.onChunk?.({
        audioData: delta,
        sampleRate: 16000,
        durationMs: (delta.length / 16000) * 1000,
      })
    }
  } catch (error) {
    const totalSize = streamingBlobs.reduce((sum, blob) => sum + blob.size, 0)
    if (totalSize > 50000) {
      const message = error instanceof Error ? error.message : String(error)
      streamingCallbacks?.onError?.(new Error(`Chunk-Verarbeitung fehlgeschlagen: ${message}`))
      stopStreamingRecording()
    }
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
  const length = audioData.length
  const buffer = new ArrayBuffer(44 + length * 2)
  const view = new DataView(buffer)

  const writeString = (offset, string) => {
    for (let i = 0; i < string.length; i++) {
      view.setUint8(offset + i, string.charCodeAt(i))
    }
  }

  writeString(0, 'RIFF')
  view.setUint32(4, 36 + length * 2, true)
  writeString(8, 'WAVE')
  writeString(12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, 1, true)
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, sampleRate * 2, true)
  view.setUint16(32, 2, true)
  view.setUint16(34, 16, true)
  writeString(36, 'data')
  view.setUint32(40, length * 2, true)

  let offset = 44
  for (let i = 0; i < length; i++) {
    const sample = Math.max(-1, Math.min(1, audioData[i]))
    view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true)
    offset += 2
  }

  const blob = new Blob([buffer], { type: 'audio/wav' })
  return URL.createObjectURL(blob)
}
