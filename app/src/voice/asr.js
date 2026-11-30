/**
 * On-device ASR using Vosk (vosk-browser, WebAssembly in a Web Worker).
 *
 * - Grammar-restricted recognition: the phrase list is the number words 1–250
 *   of the model's language plus `[unk]` (see `numberWords.js`), so recognition
 *   is practically error-free for the narrow golf-distance vocabulary.
 * - Model archives are served from the app's own host (`/models/`) and are
 *   downloaded explicitly through the model list in the settings. They are
 *   stored in the runtime cache `vosk-models`; the service worker precaches the
 *   engine/WASM, but never a model archive (see vite.config.js). Recognition is
 *   offline-capable after the user downloaded a model.
 * - Float32 audio (16 kHz mono from `recorder.js`) is converted to Int16 PCM
 *   before being passed to the recognizer.
 */

import { buildNumberGrammar } from './numberWords.js'
import { getVoiceModel } from './voiceStates.js'

/** Cache name shared with the service worker's `/models/` runtime route. */
export const MODEL_CACHE_NAME = 'vosk-models'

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

function createModelRecognizer(entry) {
  const grammar = JSON.stringify(buildNumberGrammar(entry.lang))
  return new model.KaldiRecognizer(16000, grammar)
}

function modelCache() {
  if (typeof caches === 'undefined' || typeof caches.open !== 'function') {
    return Promise.resolve(null)
  }
  return caches.open(MODEL_CACHE_NAME).catch(() => null)
}

function e2eMockEnabled() {
  return typeof window !== 'undefined' && window.__E2E_VOICE_MOCK__ === true
}

function e2eLoadedModels() {
  return e2eMockEnabled() && Array.isArray(window.__E2E_VOICE_MODELS__)
    ? window.__E2E_VOICE_MODELS__
    : null
}

function e2eDownloadPlan(modelKey) {
  if (!e2eMockEnabled() || !window.__E2E_MODEL_DOWNLOAD__) return null
  const plan = window.__E2E_MODEL_DOWNLOAD__[modelKey]
  if (plan === undefined) return { steps: [0.25, 0.5, 0.75, 1], fail: false }
  if (plan === false || plan === 'fail' || plan?.fail === true) {
    return { steps: [], fail: true }
  }
  return { steps: Array.isArray(plan) ? plan : (plan.steps ?? [0.25, 0.5, 0.75, 1]), fail: false }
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
 * Whether a model archive is present in the offline cache. Answers without any
 * network request; the E2E mock answers from its configured loaded list.
 * @param {string} modelKey
 * @returns {Promise<boolean>}
 */
export async function isVoiceModelCached(modelKey) {
  const entry = getVoiceModel(modelKey)
  if (!entry) return false
  const mocked = e2eLoadedModels()
  if (mocked) return mocked.includes(modelKey)
  const cache = await modelCache()
  if (!cache) return false
  try {
    return Boolean(await cache.match(entry.url))
  } catch {
    return false
  }
}

/**
 * Explicit model download (user action in the settings model list).
 *
 * Fetches the archive from the app host, reports byte progress and stores the
 * response under the shared runtime cache name so later offline recognition can
 * re-read it. Never called implicitly by enabling voice or starting a session.
 *
 * @param {string} modelKey registry key
 * @param {(progress: number) => void} [onProgress]
 * @returns {Promise<{ success: true } | { success: false, error: string }>}
 */
export async function downloadVoiceModel(modelKey, onProgress) {
  const entry = getVoiceModel(modelKey)
  if (!entry) {
    return { success: false, error: 'Unknown speech model.' }
  }

  const plan = e2eDownloadPlan(modelKey)
  if (plan) {
    if (plan.fail) {
      return { success: false, error: 'The speech model could not be downloaded.' }
    }
    for (const step of plan.steps) {
      await new Promise((resolve) => setTimeout(resolve, 0))
      if (typeof onProgress === 'function') onProgress(step)
    }
    return { success: true }
  }

  let response
  try {
    response = await fetch(entry.url)
  } catch {
    throw new Error(
      'The speech model could not be downloaded. Check the connection and try again.'
    )
  }
  if (!response.ok) {
    throw new Error(`Model download failed (HTTP ${response.status})`)
  }

  const total = Number(response.headers.get('content-length')) || 0
  const cache = await modelCache()
  // Store the clone while the original stream reports progress: no second
  // 40 MB buffer in memory. A cache failure must not fail the download – the
  // service worker's `/models/` runtime route still caches the request.
  const cacheWrite = cache && typeof response.clone === 'function'
    ? cache.put(entry.url, response.clone()).catch(() => {})
    : null

  if (!response.body || total === 0) {
    await response.arrayBuffer()
    if (typeof onProgress === 'function') onProgress(1)
  } else {
    const reader = response.body.getReader()
    let received = 0
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      received += value.length
      const progress = Math.min(1, received / total)
      if (typeof onProgress === 'function') onProgress(progress)
    }
  }
  if (cacheWrite) await cacheWrite
  if (typeof onProgress === 'function') onProgress(1)
  return { success: true }
}

/**
 * Deletes a downloaded model archive from the offline cache (user action).
 * A loaded in-memory model of that key is dropped so the next recognition
 * reports the missing model instead of silently using stale memory.
 * @param {string} modelKey
 * @returns {Promise<{ success: true }>}
 */
export async function deleteVoiceModel(modelKey) {
  const entry = getVoiceModel(modelKey)
  if (!entry) return { success: true }
  const cache = await modelCache()
  if (cache) {
    try {
      await cache.delete(entry.url)
    } catch {
      // Nothing to delete is not an error.
    }
  }
  if (currentModel === modelKey) {
    model = null
    recognizer = null
    currentModel = null
    updateStatus({ state: 'uninitialized', progress: 0, model: null, error: null, phase: null, timings: null })
  }
  return { success: true }
}

/**
 * Downloads the model archive through fetch with a byte-level progress
 * callback. The archive is normally served instantly from the runtime cache
 * after a successful download, so this also works without network. The Vosk
 * worker then re-fetches the same URL (again served from the SW cache) and
 * extracts it.
 * @param {{ url: string }} entry registry entry
 * @param {(progress: number) => void} [onProgress]
 */
async function preloadModelArchive(entry, onProgress, { offlineOnly = false } = {}) {
  let response
  if (offlineOnly) {
    // Recognition must never download a model implicitly: it only reads the
    // archive the user downloaded explicitly.
    const cache = await modelCache()
    response = cache ? await cache.match(entry.url) : null
    if (!response || !response.ok) {
      const error = new Error(
        'Speech model is not available offline. Download it in the voice settings first.'
      )
      error.code = 'model-missing'
      throw error
    }
  } else {
    try {
      response = await fetch(entry.url)
    } catch {
      // Network error (server unreachable) AND no cached copy – without a
      // cached archive there is no offline fallback. Explain the way out
      // instead of leaking the raw Workbox "no-response" error.
      const error = new Error(
        'Speech model is not available offline and the server is unreachable. ' +
        'Download the model in the voice settings while the app is online.'
      )
      error.code = 'model-missing'
      throw error
    }
  }
  if (!response.ok) {
    throw new Error(`Model download failed (HTTP ${response.status})`)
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
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    received += value.length
    const progress = Math.min(1, received / total)
    updateStatus({ progress })
    if (typeof onProgress === 'function') onProgress(progress)
  }
}

/**
 * Loads the Vosk model and creates a reusable grammar-restricted recognizer.
 * @param {string} modelKey - registry key (see voiceStates.VOICE_MODELS)
 * @param {(progress: number) => void} [onProgress]
 * @param {{ offlineOnly?: boolean }} [options] offlineOnly never fetches the
 *   archive from the network (recognition path); it reads the cache only.
 * @returns {Promise<{ success: boolean, model?: string, error?: string, code?: string }>}
 */
export async function loadAsrModel(modelKey, onProgress, { offlineOnly = false } = {}) {
  const entry = getVoiceModel(modelKey)
  if (!entry) {
    const message = 'Unknown speech model.'
    updateStatus({ state: 'error', progress: 0, model: null, error: message })
    return { success: false, error: message }
  }

  if (model && currentModel === entry.key) {
    return { success: true, model: entry.key }
  }

  updateStatus({ state: 'loading', progress: 0, model: entry.key, error: null })

  try {
    // Preload the archive through fetch (byte-level progress + runtime cache),
    // then hand the archive URL to the Vosk worker, which extracts it.
    await preloadModelArchive(entry, onProgress, { offlineOnly })

    const vosk = await loadVosk()
    model = await vosk.createModel(entry.url)

    recognizer = createModelRecognizer(entry)

    currentModel = entry.key
    updateStatus({ state: 'ready', progress: 1, model: entry.key, error: null })
    return { success: true, model: entry.key }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    updateStatus({ state: 'error', progress: 0, model: entry.key, error: message })
    model = null
    recognizer = null
    currentModel = null
    return { success: false, error: message, code: error?.code }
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
  const entry = getVoiceModel(currentModel)
  if (!model || !entry) {
    throw new Error('ASR model is not loaded')
  }

  const instance = createModelRecognizer(entry)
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
    const loadResult = await loadAsrModel(currentModel)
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
    throw new Error('Invalid audio data for recognition')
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
      reject(new Error(detail?.error || 'Recognition failed'))
    }
    recognizer.addEventListener('result', onResult)
    recognizer.addEventListener('error', onError)

    timeoutId = setTimeout(() => {
      recognizer.removeEventListener('result', onResult)
      recognizer.removeEventListener('error', onError)
      reject(new Error(`Recognition did not respond (timeout after ${TIMEOUT_MS} ms)`))
    }, TIMEOUT_MS)

    // Use acceptWaveformFloat: it takes raw Float32 samples directly and does
    // not call getChannelData() (which is missing on some iOS AudioBuffers).
    recognizer.acceptWaveformFloat(floatData, sampleRate)
    recognizer.retrieveFinalResult()
  })
}
