/**
 * Push-to-talk audio recorder.
 *
 * Records from the device microphone, resamples the result to 16 kHz mono
 * and enforces a maximum clip length of 6 seconds.
 */

const MAX_DURATION_MS = 6000

let mediaRecorder = null
let audioChunks = []
let stream = null
let autoStopTimer = null
let activeCallbacks = null

function reset() {
  mediaRecorder = null
  audioChunks = []
  stream = null
  autoStopTimer = null
  activeCallbacks = null
}

export function isRecording() {
  return mediaRecorder?.state === 'recording'
}

async function resampleTo16kMono(audioBuffer) {
  const targetLength = Math.max(1, Math.ceil(audioBuffer.duration * 16000))
  const offline = new OfflineAudioContext(1, targetLength, 16000)
  const source = offline.createBufferSource()
  source.buffer = audioBuffer
  source.connect(offline.destination)
  source.start()
  const rendered = await offline.startRendering()
  return rendered.getChannelData(0)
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
  if (isRecording()) {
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
