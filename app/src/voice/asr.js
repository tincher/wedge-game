/**
 * On-device ASR using Vosk (vosk-browser, WebAssembly in a Web Worker).
 *
 * - Grammar-restricted recognition: the phrase list is the German number
 *   words 1–250 plus `[unk]` (see `numberWords.js`), so recognition is
 *   practically error-free for the narrow golf-distance vocabulary.
 * - The model archive is served from the app's own host (`/models/`) and
 *   precached by the service worker (see vite.config.js), so recognition
 *   works offline after the first load – even when the server is unreachable
 *   (e.g. outside the home network), not just in airplane mode.
 * - Float32 audio (16 kHz mono from `recorder.js`) is converted to Int16 PCM
 *   before being passed to the recognizer.
 */

import { buildNumberGrammar } from './numberWords.js'
import { ASR_MODELS, DEFAULT_MODEL } from './voiceStates.js'

// Backwards-compatible re-exports: voiceInput.js and tests import the model
// keys from here. The values themselves live in voiceStates.js so the always
// loaded views never depend on this module.
export { ASR_MODELS, DEFAULT_MODEL }

// vosk-browser bundles the WASM recognizer (~13 MB unminified in dev). It is
// imported on demand and memoised: merely importing this module (which the
// app shell and the settings view do for `getAsrStatus`) must not trigger the
// bundle. Only actually loading a model needs the code.
let voskPromise = null

function loadVosk() {
  if (!voskPromise) {
    // The local entry keeps the chunk name `vosk-browser-*.js` (see
    // voice/vosk-browser.js); it is still only loaded on demand.
    voskPromise = import('./vosk-browser.js').catch((error) => {
      // Do not cache a failed load: the next attempt may succeed (e.g. after
      // the service worker finished precaching the chunk).
      voskPromise = null
      throw error
    })
  }
  return voskPromise
}

const MODEL_BASE_PATH = '/models/'
// vosk-browser's worker expects a single archive URL: it downloads the URL
// as "downloaded.tar.gz" into its in-memory FS and extracts it. We therefore
// ship the model as one zip file and hand that URL to createModel().
const MODEL_ARCHIVE = `${MODEL_BASE_PATH}${ASR_MODELS[DEFAULT_MODEL]}.zip`

const status = {
  state: 'uninitialized', // uninitialized | loading | ready | error
  progress: 0,
  model: null,
  error: null,
  phase: null, // 'download' | 'extract' | 'init' | null – what loading is doing now
  timings: null, // { downloadMs, extractMs, totalMs } measured on last load
}

let model = null
let recognizer = null
let currentModel = null

function updateStatus(updates) {
  Object.assign(status, updates)
}

function createModelRecognizer() {
  const grammar = JSON.stringify(buildNumberGrammar())
  return new model.KaldiRecognizer(16000, grammar)
}

export function getAsrStatus() {
  return { ...status }
}

export function resetAsrForTests() {
  model = null
  recognizer = null
  currentModel = null
  updateStatus({ state: 'uninitialized', progress: 0, model: null, error: null, phase: null, timings: null })
}



/**
 * Downloads the model archive through fetch with a byte-level progress
 * callback. The archive is normally served instantly from the service
 * worker's precache, so this also works without network. The Vosk worker
 * then re-fetches the same URL (again served from the SW cache) and
 * extracts it.
 * @param {(progress: number) => void} [onProgress]
 */
async function preloadModelArchive(onProgress) {
  let response
  try {
    response = await fetch(MODEL_ARCHIVE)
  } catch {
    // Network error (server unreachable) AND no precached copy – without a
    // cached archive there is no offline fallback. Explain the way out
    // instead of leaking the raw Workbox "no-response" error.
    throw new Error(
      'Sprachmodell nicht offline verfügbar und Server nicht erreichbar. ' +
      'App einmal im Heimnetz öffnen, damit das Modell geladen wird.'
    )
  }
  if (!response.ok) {
    throw new Error(`Modell-Download fehlgeschlagen (HTTP ${response.status})`)
  }

  const total = Number(response.headers.get('content-length')) || 0
  if (!response.body || total === 0) {
    // No streaming progress available – just drain the body.
    await response.arrayBuffer()
    updateStatus({ progress: 1 })
    if (typeof onProgress === 'function') onProgress(1)
    return
  }

  const reader = response.body.getReader()
  let received = 0
  const chunks = []
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    chunks.push(value)
    received += value.length
    const progress = Math.min(1, received / total)
    updateStatus({ progress })
    if (typeof onProgress === 'function') onProgress(progress)
  }
  // Keep the body alive in memory is unnecessary – the SW cache has it.
  void chunks
}

/**
 * Loads the Vosk model and creates a reusable grammar-restricted recognizer.
 * @param {string} modelKey - key of ASR_MODELS (only 'vosk')
 * @param {(progress: number) => void} [onProgress]
 * @returns {Promise<{ success: boolean, model?: string, error?: string }>}
 */
export async function loadAsrModel(modelKey = DEFAULT_MODEL, onProgress) {
  const resolvedKey = ASR_MODELS[modelKey] ? modelKey : DEFAULT_MODEL

  if (model && currentModel === resolvedKey) {
    return { success: true, model: resolvedKey }
  }

  updateStatus({ state: 'loading', progress: 0, model: resolvedKey, error: null })

  try {
    // Preload the archive through fetch (byte-level progress + SW cache),
    // then hand the archive URL to the Vosk worker, which extracts it.
    await preloadModelArchive(onProgress)

    const vosk = await loadVosk()
    model = await vosk.createModel(MODEL_ARCHIVE)

    recognizer = createModelRecognizer()

    currentModel = resolvedKey
    updateStatus({ state: 'ready', progress: 1, model: resolvedKey, error: null })
    return { success: true, model: resolvedKey }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    updateStatus({ state: 'error', progress: 0, model: resolvedKey, error: message })
    model = null
    recognizer = null
    currentModel = null
    return { success: false, error: message }
  }
}

/**
 * Creates a streaming recognizer that accepts audio chunks while a session is
 * running and emits `partialresult` and `result` events. The recognizer has its
 * own Vosk instance so it does not interfere with one-shot `transcribe()`.
 * @returns {{
 *   acceptChunk: (chunk: { audioData: Float32Array, sampleRate?: number }) => void,
 *   on: (event: 'partialresult' | 'result' | 'error', callback: (detail: any) => void) => { close: () => void },
 *   off: (event: 'partialresult' | 'result' | 'error', callback: (detail: any) => void) => void,
 *   close: () => void
 * }}
 */
export function createStreamingRecognizer() {
  if (!model) {
    throw new Error('ASR model is not loaded')
  }

  const instance = createModelRecognizer()
  const listeners = { partialresult: [], result: [], error: [] }

  function emit(event, detail) {
    listeners[event].forEach((cb) => cb(detail))
  }

  function onPartialResult(event) {
    const detail = event?.detail ?? event
    if (detail?.event !== 'partial') return
    emit('partialresult', detail)
  }

  function onResult(event) {
    const detail = event?.detail ?? event
    if (detail?.event !== 'result') return
    emit('result', detail)
  }

  function onError(event) {
    const detail = event?.detail ?? event
    if (detail?.event !== 'error') return
    emit('error', detail)
  }

  instance.addEventListener('partialresult', onPartialResult)
  instance.addEventListener('result', onResult)
  instance.addEventListener('error', onError)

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
      instance.removeEventListener('partialresult', onPartialResult)
      instance.removeEventListener('result', onResult)
      instance.removeEventListener('error', onError)
      listeners.partialresult = []
      listeners.result = []
      listeners.error = []
    },
  }
}

/**
 * Transcribes 16 kHz mono audio data (Float32Array or AudioBuffer).
 * @param {Float32Array | AudioBuffer} audioData
 * @param {number} [sampleRate=16000]
 * @returns {Promise<string>}
 */
export async function transcribe(audioData, sampleRate = 16000) {
  if (!recognizer || !model) {
    const loadResult = await loadAsrModel()
    if (!loadResult.success) {
      throw new Error(loadResult.error || 'ASR model failed to load')
    }
  }
  if (status.state !== 'ready') {
    throw new Error('ASR model is not ready')
  }

  // Duck-typing instead of instanceof: on iOS the Float32Array returned by
  // AudioBuffer.getChannelData() may fail an instanceof check across realms.
  const floatData =
    typeof audioData?.getChannelData === 'function'
      ? audioData.getChannelData(0)
      : audioData

  if (!floatData || typeof floatData.length !== 'number') {
    throw new Error('Ungültige Audiodaten für die Erkennung')
  }

  return new Promise((resolve, reject) => {
    const t0 = performance.now()
    // Safety net: a slow WASM worker or grammar hang should not block forever.
    const TIMEOUT_MS = 6000
    let timeoutId = null

    function finish() {
      if (timeoutId) clearTimeout(timeoutId)
    }

    const onResult = (event) => {
      // vosk-browser dispatches CustomEvents; unit tests pass plain objects.
      const detail = event?.detail ?? event
      if (detail?.event !== 'result') return
      finish()
      recognizer.removeEventListener('result', onResult)
      recognizer.removeEventListener('error', onError)
      const text = (detail.result?.text ?? '').trim()
      const ms = Math.round(performance.now() - t0)
      if (typeof console !== 'undefined') {
        console.info(`[asr] vosk inference: ${ms} ms for ${floatData.length} samples (${(floatData.length / sampleRate).toFixed(2)} s audio) → "${text}"`)
      }
      resolve(text)
    }
    const onError = (event) => {
      const detail = event?.detail ?? event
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
