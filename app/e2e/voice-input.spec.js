import { test, expect } from '@playwright/test'

/**
 * Installs E2E mocks before any page script runs:
 * - skips the real Whisper model download/inference (`__E2E_VOICE_MOCK__`)
 * - `__e2eTranscribe` replaces the ASR pipeline and returns a fixed transcript
 * - `getUserMedia` / `MediaRecorder` / `AudioContext` are faked so recording
 *   produces a usable 16 kHz Float32Array without a real microphone
 */
async function installVoiceMocks(page, transcript) {
  await page.addInitScript((t) => {
    window.__E2E_VOICE_MOCK__ = true
    window.__e2eTranscribe = () => t

    const fakeStream = { getTracks: () => [{ stop: () => {} }] }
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
      stop() {
        this.state = 'inactive'
        this.ondataavailable?.({ data: new Blob(['fake-audio']) })
        this.onstop?.()
      }
    }

    window.AudioContext = class {
      decodeAudioData() {
        return Promise.resolve({
          duration: 0.5,
          numberOfChannels: 1,
          sampleRate: 48000,
          getChannelData: () => new Float32Array(24000).fill(0.1),
        })
      }
      close() {
        return Promise.resolve()
      }
    }

    window.OfflineAudioContext = class {
      constructor(channels, length, sampleRate) {
        this.sampleRate = sampleRate
        this.destination = {}
      }
      createBufferSource() {
        return { buffer: null, connect: () => {}, start: () => {} }
      }
      startRendering() {
        return Promise.resolve({
          duration: 0.5,
          numberOfChannels: 1,
          sampleRate: this.sampleRate,
          getChannelData: () => new Float32Array(8000).fill(0.1),
        })
      }
    }
  }, transcript)
}

async function enableVoiceAndAddClub(page) {
  await page.goto('/')
  await page.click('text=Einstellungen')
  await page.fill('#club-name', 'SW')
  await page.fill('#club-min', '60')
  await page.fill('#club-max', '110')
  await page.click('#save-club')
  await expect(page.locator('.club-list li')).toHaveCount(1, { timeout: 10000 })
  await page.check('#settings-voice-enabled')
  await expect(page.locator('#voice-status')).toContainText('Nicht geladen')
}

async function addClubAndStartSession(page) {
  await page.goto('/')
  await page.click('text=Einstellungen')
  await page.fill('#club-name', 'SW')
  await page.fill('#club-min', '60')
  await page.fill('#club-max', '110')
  await page.click('#save-club')
  await expect(page.locator('.club-list li')).toHaveCount(1, { timeout: 10000 })
  await page.click('text=Zurück')
  await page.click('text=Session starten')
  await page.click('text=Eingeben')
}

test('voice input recognizes spoken distance and saves shot only after confirm', async ({ page }) => {
  await installVoiceMocks(page, 'dreiundsiebzig')
  await enableVoiceAndAddClub(page)
  await page.click('text=Zurück')
  await page.click('text=Session starten')
  await page.click('text=Eingeben')

  // Mic button is visible in awaiting-result
  const voiceBtn = page.locator('#voice-input')
  await expect(voiceBtn).toBeVisible()
  await expect(voiceBtn).toContainText('Spracheingabe')

  // Start recording
  await voiceBtn.click()
  await expect(voiceBtn).toContainText('Aufnahme beenden')
  await expect(page.locator('.voice-status')).toContainText('Hört zu')

  // Stop recording -> recognition runs -> confirming view with 73
  await voiceBtn.click()
  await expect(page.locator('.confirm-value')).toContainText('73')
  await expect(page.locator('.confirm-label')).toContainText('Eingegebene Distanz')

  // Nothing saved yet: still in confirming, header shows 0 shots
  await expect(page.locator('.session-meta').nth(1)).toContainText('0 Schläge')

  // Confirm -> shot saved, back to announcing
  await page.click('text=Bestätigen')
  await expect(page.locator('.session-meta').nth(1)).toContainText('1 Schläge')
  await expect(page.locator('.target-display')).toBeVisible()
})

test('unrecognized speech shows error and keeps manual input available', async ({ page }) => {
  await installVoiceMocks(page, 'ähm das war nix verständliches')
  await enableVoiceAndAddClub(page)
  await page.click('text=Zurück')
  await page.click('text=Session starten')
  await page.click('text=Eingeben')

  const voiceBtn = page.locator('#voice-input')
  await voiceBtn.click()
  await expect(voiceBtn).toContainText('Aufnahme beenden')
  await voiceBtn.click()

  // Error banner appears, still in awaiting-result (numpad visible)
  await expect(page.locator('.error-banner')).toContainText('Keine plausible Zahl')
  await expect(page.locator('.numpad')).toBeVisible()

  // Manual input still works
  await page.click('.numpad-key[data-key="8"]')
  await page.click('.numpad-key[data-key="0"]')
  await page.click('text=Weiter')
  await expect(page.locator('.confirm-value')).toContainText('80')
})

test('mic button is hidden when voice is disabled', async ({ page }) => {
  await installVoiceMocks(page, 'dreiundsiebzig')
  await addClubAndStartSession(page)
  await expect(page.locator('#voice-input')).toHaveCount(0)
  // Manual numpad is still there
  await expect(page.locator('.numpad')).toBeVisible()
})

test('voice toggle and model choice persist after reload', async ({ page }) => {
  await installVoiceMocks(page, 'eins')
  await page.goto('/')
  await page.click('text=Einstellungen')
  await page.check('#settings-voice-enabled')
  await page.selectOption('#settings-voice-model', 'base')

  // Wait for the IndexedDB write to complete before reloading
  await page.waitForFunction(() => {
    return new Promise((resolve) => {
      const request = indexedDB.open('wedge-game')
      request.onsuccess = () => {
        const db = request.result
        if (!db.objectStoreNames.contains('settings')) {
          resolve(false)
          return
        }
        const tx = db.transaction('settings', 'readonly')
        const getReq = tx.objectStore('settings').get('global')
        getReq.onsuccess = () => {
          const s = getReq.result
          resolve(s && s.voiceEnabled === true && s.voiceModel === 'base')
        }
        getReq.onerror = () => resolve(false)
      }
      request.onerror = () => resolve(false)
    })
  }, { timeout: 10000 })

  await page.reload()
  await page.click('text=Einstellungen')
  await expect(page.locator('#settings-voice-enabled')).toBeChecked()
  await expect(page.locator('#settings-voice-model')).toHaveValue('base')
})
