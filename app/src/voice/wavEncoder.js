/**
 * Encodes mono Float32 samples as a 16-bit PCM WAV blob.
 *
 * Only used for the debug playback URL of a recorded clip.
 */

const HEADER_BYTES = 44
const BYTES_PER_SAMPLE = 2
const BITS_PER_SAMPLE = 16

/**
 * @param {Float32Array} audioData samples in [-1, 1]
 * @param {number} sampleRate
 * @returns {Blob} audio/wav
 */
export function encodeWavBlob(audioData, sampleRate) {
  const length = audioData.length
  const buffer = new ArrayBuffer(HEADER_BYTES + length * BYTES_PER_SAMPLE)
  const view = new DataView(buffer)

  const writeString = (offset, string) => {
    for (let i = 0; i < string.length; i++) {
      view.setUint8(offset + i, string.charCodeAt(i))
    }
  }

  writeString(0, 'RIFF')
  view.setUint32(4, 36 + length * BYTES_PER_SAMPLE, true)
  writeString(8, 'WAVE')
  writeString(12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, 1, true)
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, sampleRate * 2, true)
  view.setUint16(32, 2, true)
  view.setUint16(34, BITS_PER_SAMPLE, true)
  writeString(36, 'data')
  view.setUint32(40, length * BYTES_PER_SAMPLE, true)

  let offset = HEADER_BYTES
  for (let i = 0; i < length; i++) {
    const sample = Math.max(-1, Math.min(1, audioData[i]))
    view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true)
    offset += BYTES_PER_SAMPLE
  }

  return new Blob([buffer], { type: 'audio/wav' })
}
