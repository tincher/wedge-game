/**
 * Capability and test-mock probes shared by the voice input paths.
 */

/** True when the device can capture microphone audio. */
export function isVoiceCaptureSupported() {
  return typeof navigator !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia)
}

/**
 * E2E test hook: when the page sets `window.__E2E_VOICE_MOCK__ = true`, model
 * loading is skipped and `window.__e2eTranscribe` replaces the real pipeline.
 */
export function isE2eVoiceMockEnabled() {
  return typeof window !== 'undefined' && window.__E2E_VOICE_MOCK__ === true
}

/** True when the E2E page installed a mock transcription function. */
export function hasMockTranscriber() {
  return typeof window !== 'undefined' && typeof window.__e2eTranscribe === 'function'
}
