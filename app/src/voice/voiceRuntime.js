/**
 * Lazy facade for the speech stack.
 *
 * Importing this module is cheap: `voiceInput.js` (and through it the Vosk
 * chunk) is only imported by the first `loadVoiceRuntime()` call. The app
 * shell, the settings view and the session view can therefore use the voice
 * API without loading 13 MB on a screen where voice is switched off.
 *
 * The synchronous helpers (`startCapture`, `stopCapture`, `isCaptureActive`)
 * are deliberate no-ops until the runtime is loaded: a session must be able to
 * call them before (or without) the import finishing, and stopping a capture
 * that never started is not an error.
 */

let voiceInputPromise = null
let runtime = null

function importVoiceInput() {
  return import('./voiceInput.js').then((module) => {
    runtime = module
    return module
  })
}

/**
 * Loads `voiceInput.js` once. Concurrent and repeated calls share the same
 * promise; a rejection is not cached so a later attempt can succeed.
 * @returns {Promise<typeof import('./voiceInput.js')>}
 */
export function loadVoiceRuntime() {
  if (!voiceInputPromise) {
    voiceInputPromise = importVoiceInput().catch((error) => {
      voiceInputPromise = null
      runtime = null
      throw error
    })
  }
  return voiceInputPromise
}

/** True once the speech stack is loaded (no model download implied). */
export function isVoiceRuntimeLoaded() {
  return runtime !== null
}

/**
 * Starts hands-free capture if the runtime is loaded.
 * @returns {boolean} true when the capture was started.
 */
export function startCapture(options) {
  if (!runtime) return false
  runtime.startContinuousVoiceCapture(options)
  return true
}

/** Stops a running capture; a no-op when the runtime was never loaded. */
export function stopCapture() {
  if (!runtime) return
  runtime.stopContinuousVoiceCapture()
}

/** True only while a capture is actually running (runtime loaded and active). */
export function isCaptureActive() {
  return runtime ? runtime.isContinuousVoiceCaptureActive() : false
}

/**
 * Ensures the model is loaded. Only callable after `loadVoiceRuntime()`
 * resolved (the settings flow awaits it before downloading).
 */
export function prepareModel(modelKey, onProgress) {
  if (!runtime) {
    return Promise.reject(new Error('The speech runtime is not loaded yet.'))
  }
  return runtime.prepareVoiceModel(modelKey, onProgress)
}
