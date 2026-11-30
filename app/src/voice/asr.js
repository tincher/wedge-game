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

import { preloadModelArchive } from './asrArchive.js'
import { buildNumberGrammar } from './numberWords.js'
import { recognizeOnce } from './oneShotRecognition.js'
import { attachStreamingRecognizer } from './streamingRecognizer.js'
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

function updateStatus(updates) {
  Object.assign(status, updates)
}

function createModelRecognizer() {
  const grammar = JSON.stringify(buildNumberGrammar())
  return new model.KaldiRecognizer(16000, grammar)
}

function resetRecognizerState() {
  model = null
  recognizer = null
  currentModel = null
}

/**
 * Loads the model archive with byte-level progress, then lets the Vosk worker
 * extract it and build the recognizer.
 * @param {string} modelKey resolved key of ASR_MODELS
 * @param {(progress: number) => void} [onProgress]
 */
async function buildModel(modelKey, onProgress) {
  await preloadModelArchive(MODEL_ARCHIVE, (progress) => {
    updateStatus({ progress })
    if (typeof onProgress === 'function') onProgress(progress)
  })

  const vosk = await loadVosk()
  model = await vosk.createModel(MODEL_ARCHIVE)
  recognizer = createModelRecognizer()
  currentModel = modelKey
}

async function ensureRecognizerLoaded() {
  if (recognizer && model) return
  const loadResult = await loadAsrModel()
  if (!loadResult.success) {
    throw new Error(loadResult.error || 'ASR model failed to load')
  }
}

/**
 * Duck-typing instead of instanceof: on iOS the Float32Array returned by
 * AudioBuffer.getChannelData() may fail an instanceof check across realms.
 */
function toFloatSamples(audioData) {
  return typeof audioData?.getChannelData === 'function' ? audioData.getChannelData(0) : audioData
}

export function getAsrStatus() {
  return { ...status }
}

export function resetAsrForTests() {
  resetRecognizerState()
  updateStatus({ state: 'uninitialized', progress: 0, model: null, error: null, phase: null, timings: null })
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
    await buildModel(resolvedKey, onProgress)
    updateStatus({ state: 'ready', progress: 1, model: resolvedKey, error: null })
    return { success: true, model: resolvedKey }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    updateStatus({ state: 'error', progress: 0, model: resolvedKey, error: message })
    resetRecognizerState()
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
  return attachStreamingRecognizer(createModelRecognizer())
}

/**
 * Transcribes 16 kHz mono audio data (Float32Array or AudioBuffer).
 * @param {Float32Array | AudioBuffer} audioData
 * @param {number} [sampleRate=16000]
 * @returns {Promise<string>}
 */
export async function transcribe(audioData, sampleRate = 16000) {
  await ensureRecognizerLoaded()
  if (status.state !== 'ready') {
    throw new Error('ASR model is not ready')
  }

  const floatData = toFloatSamples(audioData)
  if (!floatData || typeof floatData.length !== 'number') {
    throw new Error('Ungültige Audiodaten für die Erkennung')
  }

  return recognizeOnce(recognizer, floatData, sampleRate)
}
