/**
 * On-device ASR using transformers.js and Whisper.
 *
 * - Backend selection: WebGPU when available, otherwise WASM/CPU.
 * - One-time pipeline initialisation with reuse across calls.
 * - Progress callbacks for model download / compilation.
 */

import { pipeline } from '@huggingface/transformers'

export const ASR_MODELS = {
  tiny: 'onnx-community/whisper-tiny',
  base: 'onnx-community/whisper-base',
}

export const DEFAULT_MODEL = 'tiny'

const status = {
  state: 'uninitialized', // uninitialized | loading | ready | error
  progress: 0,
  model: null,
  error: null,
}

let transcriber = null
let currentModel = null

function supportsWebGPU() {
  if (typeof navigator === 'undefined') return false
  return Boolean(navigator.gpu)
}

function updateStatus(updates) {
  Object.assign(status, updates)
}

function normalizeProgress(progressEvent) {
  if (progressEvent == null) return status.progress

  let value = status.progress
  if (typeof progressEvent === 'number') {
    value = progressEvent
  } else if (typeof progressEvent?.progress === 'number') {
    value = progressEvent.progress
  } else if (
    typeof progressEvent?.loaded === 'number' &&
    typeof progressEvent?.total === 'number' &&
    progressEvent.total > 0
  ) {
    value = progressEvent.loaded / progressEvent.total
  }

  // transformers.js may report percentages (0–100) or fractions (0–1).
  if (value > 1 && value <= 100) {
    value = value / 100
  }
  return Math.max(0, Math.min(1, value))
}

async function createPipeline(modelName, onProgress) {
  const device = supportsWebGPU() ? 'webgpu' : 'cpu'
  return pipeline('automatic-speech-recognition', modelName, {
    dtype: 'q8',
    device,
    progress_callback: (event) => {
      updateStatus({ progress: normalizeProgress(event) })
      if (typeof onProgress === 'function') {
        onProgress(status.progress)
      }
    },
  })
}

export function getAsrStatus() {
  return { ...status }
}

export function resetAsrForTests() {
  transcriber = null
  currentModel = null
  updateStatus({ state: 'uninitialized', progress: 0, model: null, error: null })
}

/**
 * Loads the Whisper model and creates a reusable pipeline.
 * @param {string} modelKey - 'tiny' or 'base'
 * @param {(progress: number) => void} [onProgress]
 * @returns {Promise<{ success: boolean, model?: string, error?: string }>}
 */
export async function loadAsrModel(modelKey = DEFAULT_MODEL, onProgress) {
  const resolvedKey = ASR_MODELS[modelKey] ? modelKey : DEFAULT_MODEL
  const modelName = ASR_MODELS[resolvedKey]

  if (transcriber && currentModel === resolvedKey) {
    return { success: true, model: resolvedKey }
  }

  updateStatus({ state: 'loading', progress: 0, model: resolvedKey, error: null })

  try {
    transcriber = await createPipeline(modelName, onProgress)
    currentModel = resolvedKey
    updateStatus({ state: 'ready', progress: 1, model: resolvedKey, error: null })
    return { success: true, model: resolvedKey }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    updateStatus({ state: 'error', progress: 0, model: resolvedKey, error: message })
    transcriber = null
    currentModel = null
    return { success: false, error: message }
  }
}

/**
 * Transcribes 16 kHz mono audio data.
 * @param {Float32Array | AudioBuffer} audioData
 * @param {number} [sampleRate=16000]
 * @returns {Promise<string>}
 */
export async function transcribe(audioData, sampleRate = 16000) {
  if (!transcriber) {
    const loadResult = await loadAsrModel()
    if (!loadResult.success) {
      throw new Error(loadResult.error || 'ASR model failed to load')
    }
  }
  if (status.state !== 'ready') {
    throw new Error('ASR model is not ready')
  }

  const result = await transcriber(audioData, {
    sampling_rate: sampleRate,
    language: 'de',
    task: 'transcribe',
    return_timestamps: false,
  })

  const text = result?.text ?? result?.[0]?.text ?? String(result ?? '')
  return text.trim()
}
