import { expect } from '@playwright/test'

/**
 * Shared E2E mocks and setup helpers for the hands-free session flow.
 *
 * `installVoiceMocks` must run via `page.addInitScript` BEFORE any page
 * script, so it mocks everything the app touches around voice and TTS:
 * - `__E2E_VOICE_MOCK__` skips the real Vosk model download/loading
 * - `__e2eTranscribe(transcripts)` replaces the ASR with a transcript queue:
 *   every audio chunk consumes the next entry; after the queue is exhausted
 *   it returns '' (extractDistance('') === null, so no value is re-triggered)
 * - `getUserMedia` returns a fake stream (tracks ignore addEventListener)
 * - `MediaRecorder` supports the streaming path of `recorder.js`:
 *   `start(timeslice)`, `requestData()` (fires `ondataavailable` with a
 *   non-empty blob) and `stop()` (fires `ondataavailable` + `onstop`)
 * - `AudioContext.decodeAudioData` returns a GROWING buffer (one more 0.5 s
 *   per delivered chunk) so `processStreaming()` emits increasing deltas and
 *   every chunk triggers one transcription; also covers `playConfirmationTone`
 *   via `createOscillator`/`createGain`/`currentTime`/`resume`
 * - `OfflineAudioContext.startRendering` returns a buffer of exactly the
 *   requested length (resampleTo16kMono target), keeping chunks growing
 * - `speechSynthesis` fires `onend` immediately so announcements never hang
 *   on the 3.5 s watchdog / 15 s hard cap (important for EVERY spec that
 *   starts a session: `handleStartSession` announces the first target)
 *
 * @param {import('@playwright/test').Page} page
 * @param {string[]} [transcripts] queue of transcripts, one per audio chunk
 * @param {{ loadedModels?: string[], modelDownloads?: object }} [options]
 *   loadedModels: registry keys the mock reports as downloaded (default: German).
 *   modelDownloads: per-key simulated download plans (array of progress steps or
 *   { fail: true }). Empty means every download succeeds with default steps.
 */
export const VOICE_MODEL_KEYS = {
  de: 'vosk-model-small-de-0.15',
  en: 'vosk-model-small-en-us-0.15',
}

export async function installVoiceMocks(page, transcripts = [], options = {}) {
  const {
    loadedModels = [VOICE_MODEL_KEYS.de],
    modelDownloads = {},
  } = options
  await page.addInitScript(({ queue, loadedModels: mockLoadedModels, modelDownloads: mockDownloads }) => {
    window.__E2E_VOICE_MOCK__ = true
    // The app reads these two hooks instead of the real cache/settings for
    // model state: no model archive is ever fetched in the E2E suite.
    window.__E2E_VOICE_MODELS__ = [...mockLoadedModels]
    window.__E2E_MODEL_DOWNLOAD__ = mockDownloads

    let transcriptIndex = 0
    window.__e2eTranscribe = () => (transcriptIndex < queue.length ? queue[transcriptIndex++] : '')

    // Number of audio chunks delivered by the MediaRecorder mock; the
    // AudioContext mock uses it to grow the decoded buffer over time.
    let chunkCount = 0

    const fakeStream = {
      getTracks: () => [{ stop: () => {}, addEventListener: () => {} }],
    }
    Object.defineProperty(navigator, 'mediaDevices', {
      value: { getUserMedia: () => Promise.resolve(fakeStream) },
      configurable: true,
    })

    window.MediaRecorder = class {
      constructor() {
        this.state = 'inactive'
        this.mimeType = 'audio/mp4'
        this.ondataavailable = null
        this.onstop = null
        this.onerror = null
      }
      start() {
        this.state = 'recording'
      }
      requestData() {
        if (this.state !== 'recording') return
        chunkCount += 1
        this.ondataavailable?.({ data: new Blob([new Uint8Array(64)]) })
      }
      stop() {
        if (this.state !== 'recording') return
        this.state = 'inactive'
        chunkCount += 1
        this.ondataavailable?.({ data: new Blob([new Uint8Array(64)]) })
        this.onstop?.()
      }
    }

    window.AudioContext = class {
      constructor() {
        this.destination = {}
        this.currentTime = 0
      }
      decodeAudioData() {
        const seconds = Math.max(0.5, chunkCount * 0.5)
        return Promise.resolve({
          duration: seconds,
          numberOfChannels: 1,
          sampleRate: 48000,
          getChannelData: () => new Float32Array(Math.ceil(seconds * 48000)).fill(0.1),
        })
      }
      createOscillator() {
        return {
          type: 'sine',
          frequency: { value: 0 },
          connect: () => {},
          start: () => {},
          stop: () => {},
        }
      }
      createGain() {
        return {
          connect: () => {},
          gain: {
            setValueAtTime: () => {},
            exponentialRampToValueAtTime: () => {},
          },
        }
      }
      resume() {
        return Promise.resolve()
      }
      close() {
        return Promise.resolve()
      }
    }

    window.OfflineAudioContext = class {
      constructor(channels, length, sampleRate) {
        this.length = length
        this.sampleRate = sampleRate
        this.destination = {}
      }
      createBufferSource() {
        return { buffer: null, connect: () => {}, start: () => {} }
      }
      startRendering() {
        return Promise.resolve({
          duration: this.length / this.sampleRate,
          numberOfChannels: 1,
          sampleRate: this.sampleRate,
          getChannelData: () => new Float32Array(this.length).fill(0.1),
        })
      }
    }

    window.SpeechSynthesisUtterance = class {
      constructor(text) {
        this.text = text
        this.lang = 'de-DE'
        this.voice = null
        this.onend = null
        this.onerror = null
      }
    }
    window.speechSynthesis = {
      speaking: false,
      pending: false,
      getVoices: () => [],
      cancel: () => {},
      speak: (utterance) => {
        window.setTimeout(() => utterance.onend?.(), 0)
      },
    }
  }, { queue: transcripts, loadedModels, modelDownloads })
}

/** Opens the app and navigates to the settings (clubs) view. */
export {
  openSettings,
  addClub,
  openBag,
  readClubRows,
  gotoSettingsIndex,
  openUnit,
  openSync,
  openData,
  openVoice,
  readSettings,
} from './settings.js'
import { gotoSettingsIndex } from './settings.js'

/** Enables voice input in the settings (mock ⇒ no real model download). */
export async function enableVoice(page) {
  await gotoSettingsIndex(page)
  await page.click('#settings-row-voice')
  await expect(page.locator('.voice-view')).toBeVisible()
  await page.check('#settings-voice-enabled')
  await expect(page.locator('#settings-voice-enabled')).toBeChecked()
}

/**
 * Returns to the setup view and starts a session; waits until the hands-free
 * input mode (`awaiting-result`, numpad) is visible. With the speechSynthesis
 * mock installed this happens well below 2 s (first announcement ends at once).
 */
export async function startSession(page) {
  // Back out of any settings sub-screen and the index to the setup view.
  while (await page.locator('#config-back').isVisible()) {
    await page.click('#config-back')
  }
  await page.click('#start-session')
  await expect(page.locator('.numpad')).toBeVisible({ timeout: 5000 })
}
