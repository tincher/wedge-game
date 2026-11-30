/**
 * On-device ASR using Vosk (vosk-browser, WebAssembly in a Web Worker).
 *
 * - Grammar-restricted recognition: the phrase list is the number words 1–250
 *   of the model's language plus `[unk]` (see `numberWords.js`), so recognition
 *   is practically error-free for the narrow golf-distance vocabulary.
 * - Registered model archives are served from the app's own host (`/models/`).
 *   They are downloaded explicitly through the model list in the settings and
 *   stored in the runtime cache `vosk-models`; the service worker precaches the
 *   engine/WASM, but never a model archive (see vite.config.js). Recognition is
 *   offline-capable after the user downloaded a model and never downloads one
 *   implicitly.
 * - Float32 audio (16 kHz mono from `recorder.js`) is converted to Int16 PCM
 *   before being passed to the recognizer.
 *
 * Errors are English in every UI language (see `server-message-localization`).
 */

import { t } from '../i18n/index.js'
import {
  MODEL_CACHE_NAME,
  deleteArchive,
  downloadArchive,
  isArchiveCached,
  preloadModelArchive,
} from './asrArchive.js'
import { buildNumberGrammar } from './numberWords.js'
import { recognizeOnce } from './oneShotRecognition.js'
import { attachStreamingRecognizer } from './streamingRecognizer.js'
import { ASR_MODELS, DEFAULT_MODEL, resolveVoiceModel } from './voiceStates.js'

// Backwards-compatible re-exports: voiceInput.js and older tests import the
// model keys from here. The values themselves live in voiceStates.js so the
// always loaded views never depend on this module.
export { ASR_MODELS, DEFAULT_MODEL, MODEL_CACHE_NAME }

// vosk-browser bundles the WASM recognizer (~13 MB unminified in dev). It is
// imported on demand and memoised: merely importing this module (which the
// app shell and the settings view do for `getAsrStatus`) must not trigger the
// bundle. Only actually loading a model needs the code.
let voskPromise = null

// vosk-browser builds the recognizer worker from a `blob:` URL at model init.
// A worker that cannot run (e.g. a document Content-Security-Policy that
// forbids the code the worker generates) dies before it ever posts its 'load'
// message – and vosk-browser's createModel() only listens for that message,
// never for the worker's 'error' event. Without a bound, the promise stays
// pending forever and the app looks like it is listening while the microphone
// is never opened. The wait is therefore bounded, and the failure is reported
// as an actionable message instead of silent deafness.
const MODEL_INIT_TIMEOUT_MS = 20000

export const MODEL_LOAD_FAILED_MESSAGE = t('errors.voice.modelLoadFailed')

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

/**
 * Rejects with `message` when `promise` does not settle within `timeoutMs`.
 * The timer is cleared when the promise wins, so a fast load leaves none.
 */
function withTimeout(promise, timeoutMs, message) {
  let timer = null
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(message)), timeoutMs)
  })
  return Promise.race([promise, timeout]).finally(() => {
    if (timer) clearTimeout(timer)
  })
}

function createModelRecognizer(entry) {
  const grammar = JSON.stringify(buildNumberGrammar(entry.lang))
  return new model.KaldiRecognizer(16000, grammar)
}

function resetRecognizerState() {
  model = null
  recognizer = null
  currentModel = null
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

/**
 * Loads the model archive with byte-level progress, then lets the Vosk worker
 * extract it and build the recognizer.
 * @param {{ key: string, url: string, lang: string }} entry registry entry
 * @param {(progress: number) => void} [onProgress]
 * @param {{ timeoutMs?: number, offlineOnly?: boolean }} [options]
 */
async function buildModel(entry, onProgress, options = {}) {
  const timeoutMs = options.timeoutMs ?? MODEL_INIT_TIMEOUT_MS
  await preloadModelArchive(entry.url, (progress) => {
    updateStatus({ progress })
    if (typeof onProgress === 'function') onProgress(progress)
  }, { offlineOnly: Boolean(options.offlineOnly) })

  const vosk = await loadVosk()
  model = await withTimeout(vosk.createModel(entry.url), timeoutMs, MODEL_LOAD_FAILED_MESSAGE)
  recognizer = createModelRecognizer(entry)
  currentModel = entry.key
}

async function ensureRecognizerLoaded() {
  if (recognizer && model) return
  const loadResult = await loadAsrModel(currentModel ?? DEFAULT_MODEL, undefined, {
    offlineOnly: true,
  })
  if (!loadResult.success) {
    throw new Error(loadResult.error || t('errors.voice.modelLoadFailed'))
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
 * Whether a model archive is present in the offline cache. Answers without any
 * network request; the E2E mock answers from its configured loaded list.
 * @param {string} modelKey
 * @returns {Promise<boolean>}
 */
export async function isVoiceModelCached(modelKey) {
  const entry = resolveVoiceModel(modelKey)
  if (!entry) return false
  const mocked = e2eLoadedModels()
  if (mocked) return mocked.includes(entry.key)
  return isArchiveCached(entry.url)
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
  const entry = resolveVoiceModel(modelKey)
  if (!entry) {
    return { success: false, error: t('errors.voice.unknownModel') }
  }

  const plan = e2eDownloadPlan(entry.key)
  if (plan) {
    if (plan.fail) {
      return { success: false, error: t('errors.voice.downloadFailed') }
    }
    for (const step of plan.steps) {
      await new Promise((resolve) => setTimeout(resolve, 0))
      if (typeof onProgress === 'function') onProgress(step)
    }
    return { success: true }
  }

  await downloadArchive(entry.url, onProgress)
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
  const entry = resolveVoiceModel(modelKey)
  if (!entry) return { success: true }
  await deleteArchive(entry.url)
  if (currentModel === entry.key) {
    resetRecognizerState()
    updateStatus({ state: 'uninitialized', progress: 0, model: null, error: null, phase: null, timings: null })
  }
  return { success: true }
}

/**
 * Loads the Vosk model and creates a reusable grammar-restricted recognizer.
 * @param {string} modelKey registry key (see voiceStates.VOICE_MODELS) or the
 *   legacy `vosk` alias
 * @param {(progress: number) => void} [onProgress]
 * @param {{ timeoutMs?: number, offlineOnly?: boolean }} [options] offlineOnly
 *   never fetches the archive from the network (recognition path).
 * @returns {Promise<{ success: boolean, model?: string, error?: string, code?: string }>}
 */
export async function loadAsrModel(modelKey = DEFAULT_MODEL, onProgress, options = {}) {
  const entry = resolveVoiceModel(modelKey)
  if (!entry) {
    const message = t('errors.voice.unknownModel')
    updateStatus({ state: 'error', progress: 0, model: null, error: message })
    return { success: false, error: message }
  }

  if (model && currentModel === entry.key) {
    return { success: true, model: entry.key }
  }

  updateStatus({ state: 'loading', progress: 0, model: entry.key, error: null })

  try {
    await buildModel(entry, onProgress, options)
    updateStatus({ state: 'ready', progress: 1, model: entry.key, error: null })
    return { success: true, model: entry.key }
  } catch (error) {
    // vosk-browser rejects createModel() without a reason when the worker
    // reports a failed load. Fall back to the actionable message rather than
    // leaking "undefined" into the settings status line.
    const message =
      error instanceof Error && error.message ? error.message : MODEL_LOAD_FAILED_MESSAGE
    updateStatus({ state: 'error', progress: 0, model: entry.key, error: message })
    resetRecognizerState()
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
  const entry = resolveVoiceModel(currentModel)
  if (!model || !entry) {
    throw new Error(t('errors.voice.modelNotLoaded'))
  }
  return attachStreamingRecognizer(createModelRecognizer(entry))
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
    throw new Error(t('errors.voice.modelNotReady'))
  }

  const floatData = toFloatSamples(audioData)
  if (!floatData || typeof floatData.length !== 'number') {
    throw new Error(t('errors.voice.invalidAudio'))
  }

  return recognizeOnce(recognizer, floatData, sampleRate)
}
