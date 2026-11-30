/**
 * Loads the committed spoken-number WAV for the opt-in real-model spec.
 *
 * The spec mocks the recorder but not the recognizer, so the samples have to
 * be real speech. This helper turns the 16 kHz mono 16-bit PCM fixture into
 * Float32 samples and packs them for `page.addInitScript`.
 */
import { readFileSync } from 'node:fs'

/** Parses a mono 16-bit PCM RIFF/WAVE buffer into Float32 samples. */
export function decodeWav(buffer) {
  if (buffer.toString('ascii', 0, 4) !== 'RIFF' || buffer.toString('ascii', 8, 12) !== 'WAVE') {
    throw new Error('voice fixture is not a RIFF/WAVE file')
  }

  let offset = 12
  let format = null
  let data = null
  while (offset + 8 <= buffer.length) {
    const id = buffer.toString('ascii', offset, offset + 4)
    const size = buffer.readUInt32LE(offset + 4)
    const body = offset + 8
    if (id === 'fmt ') {
      format = {
        channels: buffer.readUInt16LE(body + 2),
        sampleRate: buffer.readUInt32LE(body + 4),
        bitsPerSample: buffer.readUInt16LE(body + 14),
      }
    } else if (id === 'data') {
      data = Uint8Array.from(buffer.subarray(body, body + size))
    }
    offset = body + size + (size % 2)
  }

  if (!format || !data) throw new Error('voice fixture has no fmt/data chunk')
  if (format.channels !== 1 || format.bitsPerSample !== 16) {
    throw new Error('voice fixture must be mono 16-bit PCM')
  }

  const int16 = new Int16Array(data.buffer, data.byteOffset, data.length / 2)
  return {
    sampleRate: format.sampleRate,
    samples: Float32Array.from(int16, (value) => value / 32768),
  }
}

/** Reads the fixture file and returns its samples plus a base64 transport form. */
export function loadVoiceFixture(filePath) {
  const { sampleRate, samples } = decodeWav(readFileSync(filePath))
  const bytes = new Uint8Array(samples.buffer, samples.byteOffset, samples.byteLength)
  return {
    sampleRate,
    samples,
    base64: Buffer.from(bytes).toString('base64'),
  }
}
