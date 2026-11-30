/**
 * Resamples decoded audio to the 16 kHz mono Float32 format the ASR expects.
 *
 * Used by the recorder for both push-to-talk clips and streaming chunks.
 * Errors are English in every UI language.
 */

import { t } from '../i18n/index.js'

const TARGET_SAMPLE_RATE = 16000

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
 * @param {AudioBuffer} audioBuffer
 * @param {number} [targetSampleRate]
 * @returns {Float32Array | null} null when the buffer exposes no channel data
 */
function resampleManually(audioBuffer, targetSampleRate = TARGET_SAMPLE_RATE) {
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

/**
 * Renders the buffer through OfflineAudioContext, falling back to manual
 * linear interpolation when the browser does not provide channel data.
 * @param {AudioBuffer} audioBuffer
 * @returns {Promise<Float32Array>}
 */
export async function resampleTo16kMono(audioBuffer) {
  const targetLength = Math.max(1, Math.ceil((audioBuffer.duration || 0) * TARGET_SAMPLE_RATE))
  try {
    const offline = new OfflineAudioContext(1, targetLength, TARGET_SAMPLE_RATE)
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
  const manual = resampleManually(audioBuffer, TARGET_SAMPLE_RATE)
  if (!manual) {
    throw new Error(t('errors.voice.resampleFailed'))
  }
  return manual
}
