import { expect, test } from '@playwright/test'
import { fileURLToPath } from 'node:url'
import { loadVoiceFixture } from './helpers/voiceFixture.js'
import { addClub, enableVoice, openSettings, startSession } from './helpers/voiceMocks.js'

/**
 * Opt-in end-to-end proof of the real speech pipeline.
 *
 * The regular E2E suite mocks the whole voice stack, including model loading
 * (`__E2E_VOICE_MOCK__`), which is why a recognizer worker that never starts
 * shipped unnoticed. This spec keeps Vosk and the model real: it builds and
 * serves the production bundle, then mocks ONLY the device side that a CI
 * machine cannot provide – `getUserMedia`, `MediaRecorder`,
 * `AudioContext.decodeAudioData` and `speechSynthesis`. The recorder replays a
 * committed espeak-ng recording of „dreiundsiebzig“ followed by three seconds
 * of silence, so the worker has to recognise actual speech and emit its final
 * result.
 *
 * Run with:
 *   cd app && npm run test:e2e:voice-model
 * It is excluded from `npm run test:e2e` (see playwright.config.js).
 */

const fixturePath = fileURLToPath(new URL('./fixtures/dreiundsiebzig.wav', import.meta.url))
// Long enough that the starting state is observable before the recorder runs.
const getUserMediaDelayMs = 2500

test('recognises a spoken distance with the real Vosk model', async ({ page }) => {
  // Observable failure detail: a blocked recognizer worker reports a CSP
  // violation in the console, while the app must still surface an error.
  page.on('console', (message) => {
    if (message.type() === 'error') console.log(`[browser error] ${message.text()}`)
  })
  page.on('pageerror', (error) => console.log(`[pageerror] ${error.message}`))

  const fixture = loadVoiceFixture(fixturePath)
  expect(fixture.sampleRate).toBe(16000)

  await page.addInitScript(
    ({ pcmBase64, sampleRate, getUserMediaDelayMs: delayMs }) => {
      // Device-side mocks only. Vosk, its worker, the model archive and the
      // app's CSP stay untouched.
      const bytes = Uint8Array.from(atob(pcmBase64), (char) => char.charCodeAt(0))
      const pcm = new Float32Array(bytes.buffer)
      const state = { getUserMediaCalls: 0 }
      window.__voiceRealModel = state

      const fakeStream = {
        getTracks: () => [{ stop: () => {}, addEventListener: () => {} }],
      }
      Object.defineProperty(navigator, 'mediaDevices', {
        configurable: true,
        value: {
          getUserMedia: async () => {
            state.getUserMediaCalls += 1
            await new Promise((resolve) => setTimeout(resolve, delayMs))
            return fakeStream
          },
        },
      })

      let chunkCount = 0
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

      // The recorder decodes every chunk and appends only the new samples, so
      // the replay grows by half a second per chunk until the fixture ends.
      AudioContext.prototype.decodeAudioData = function decodeAudioData() {
        const length = Math.max(
          1,
          Math.min(pcm.length, Math.round(chunkCount * 0.5 * sampleRate))
        )
        return Promise.resolve({
          duration: length / sampleRate,
          numberOfChannels: 1,
          sampleRate,
          getChannelData: () => pcm.slice(0, length),
        })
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
          setTimeout(() => utterance.onend?.(), 0)
        },
      }
    },
    {
      pcmBase64: fixture.base64,
      sampleRate: fixture.sampleRate,
      getUserMediaDelayMs,
    }
  )

  await openSettings(page)
  await addClub(page, { name: 'PW', min: 60, max: 110 })
  await enableVoice(page)

  // Real model load: download from /models, extract in the worker, initialise
  // the WASM recognizer. A blocked worker becomes the app's actionable error
  // after the bounded wait; assert that the load settled first so the failing
  // run reports the surfaced error instead of only a timeout.
  const status = page.locator('#voice-status')
  await expect(status).toHaveText(/^(Bereit|Fehler:)/, { timeout: 90000 })
  await expect(status).toHaveText('Bereit')

  // The speech stack is real; the page must not have taken the mock shortcut.
  expect(await page.evaluate(() => window.__E2E_VOICE_MOCK__)).toBeUndefined()

  await startSession(page)
  // Loading the mic is not listening: during the getUserMedia wait the session
  // shows the starting state, only afterwards the listening state.
  await expect(page.locator('.session-view .voice-status-text')).toHaveText(
    'Sprache wird gestartet …'
  )
  await expect(page.locator('.session-view .voice-status')).not.toHaveClass(/is-listening/)
  await expect(page.locator('.session-view .voice-status-text')).toHaveText('Hört zu …', {
    timeout: 10000,
  })
  expect(await page.evaluate(() => window.__voiceRealModel.getUserMediaCalls)).toBeGreaterThanOrEqual(1)

  // The spoken „dreiundsiebzig“ arrives as a real Vosk result and becomes the
  // confirmable shot value. Partial transcripts alone never reach this state.
  await expect(page.locator('.confirm-value-number')).toHaveText('73', { timeout: 30000 })
})
