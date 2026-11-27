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
 */
export async function installVoiceMocks(page, transcripts = []) {
  await page.addInitScript((queue) => {
    window.__E2E_VOICE_MOCK__ = true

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
  }, transcripts)
}

/** Opens the app and navigates to the settings (clubs) view. */
export async function openSettings(page) {
  await page.goto('/')
  await page.click('text=Einstellungen')
}

/** Adds a club from the settings view and waits until it shows in the list. */
export async function addClub(page, { name = 'SW', min = '60', max = '110' } = {}) {
  await page.fill('#club-name', name)
  await page.fill('#club-min', min)
  await page.fill('#club-max', max)
  await page.click('#save-club')
  await expect(page.locator('.club-list li')).toHaveCount(1, { timeout: 10000 })
  await expect(page.locator('.club-list li')).toContainText(name)
}

/** Enables voice input in the settings (mock ⇒ no real model download). */
export async function enableVoice(page) {
  await page.check('#settings-voice-enabled')
  await expect(page.locator('#settings-voice-enabled')).toBeChecked()
}

/**
 * Returns to the setup view and starts a session; waits until the hands-free
 * input mode (`awaiting-result`, numpad) is visible. With the speechSynthesis
 * mock installed this happens well below 2 s (first announcement ends at once).
 */
export async function startSession(page) {
  await page.click('text=Zurück')
  await page.click('text=Session starten')
  await expect(page.locator('.numpad')).toBeVisible({ timeout: 5000 })
}
