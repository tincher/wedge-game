import { test, expect } from './helpers/lang.js'
import { installVoiceMocks, openSettings, addClub, enableVoice, startSession, openVoice } from './helpers/voiceMocks.js'

test('spoken distance is recognized without a button click and saved on confirm', async ({ page }) => {
  await installVoiceMocks(page, ['dreiundsiebzig'])
  await openSettings(page)
  await addClub(page)
  await enableVoice(page)
  await startSession(page)

  // Hands-free streaming: the first mock chunk arrives within ~500 ms and the
  // recognized value lands in the confirming-countdown state.
  await expect(page.locator('.confirm-value')).toContainText('73', { timeout: 10000 })
  await expect(page.locator('.confirm-label')).toHaveText('Erkannte Distanz')
  await expect(page.locator('.countdown')).toBeVisible()

  // Nothing saved yet: header still shows 0 shots.
  const header = page.locator('.session-meta').nth(1)
  await expect(header).toContainText('0 Schläge')

  // Manual "Bestätigen" short-circuits the 5 s countdown and saves the shot.
  await page.click('#confirm-shot')
  await expect(header).toContainText('1 Schläge')
  // The new target is announced and input mode (numpad) is active again.
  await expect(page.locator('.numpad')).toBeVisible()
})

test('recognized value is auto-confirmed after the 5 s countdown', async ({ page }) => {
  await installVoiceMocks(page, ['dreiundsiebzig'])
  await openSettings(page)
  await addClub(page)
  await enableVoice(page)
  await startSession(page)

  await expect(page.locator('.confirm-value')).toContainText('73', { timeout: 10000 })
  await expect(page.locator('#confirm-countdown')).toContainText('Wird in 5 Sekunden gespeichert …')
  const header = page.locator('.session-meta').nth(1)
  await expect(header).toContainText('0 Schläge')

  // The old 3 s countdown would already have saved the shot; the new one is
  // still running after 3.5 s.
  await page.waitForTimeout(3500)
  await expect(header).toContainText('0 Schläge')

  // Wait out the rest of the real 5 s countdown (generous timeout: TTS mock
  // + 250 ms render interval + chunk scheduling).
  await expect(header).toContainText('1 Schläge', { timeout: 10000 })
  await expect(page.locator('.numpad')).toBeVisible()
})

test('confirm button keeps one node and a steady colour during the countdown', async ({ page }) => {
  await installVoiceMocks(page, ['dreiundsiebzig'])
  await openSettings(page)
  await addClub(page)
  await enableVoice(page)
  await startSession(page)

  await expect(page.locator('.confirm-value')).toContainText('73', { timeout: 10000 })
  // The specified countdown visual is present and running.
  await expect(page.locator('.countdown')).toContainText('Wird in')

  // Watch the confirm button while the countdown ticks: the node must not be
  // replaced and its background colour must stay the same. A full re-render
  // per countdown tick (every 250 ms) used to swap the button node, which made
  // its colour flicker on iOS.
  const observed = await page.evaluate(async () => {
    const button = document.querySelector('#confirm-shot')
    const backgrounds = new Set()
    const countdownStart = document.querySelector('#confirm-countdown')?.textContent ?? ''

    const sample = () => {
      const current = document.querySelector('#confirm-shot')
      if (current) backgrounds.add(getComputedStyle(current).backgroundColor)
    }
    const timer = setInterval(sample, 50)
    sample()
    await new Promise((resolve) => setTimeout(resolve, 1200))
    clearInterval(timer)

    return {
      sameNode: document.querySelector('#confirm-shot') === button,
      backgrounds: [...backgrounds],
      countdownStart,
      countdownEnd: document.querySelector('#confirm-countdown')?.textContent ?? '',
    }
  })

  expect(observed.sameNode).toBe(true)
  expect(observed.backgrounds).toHaveLength(1)
  // The countdown visual itself keeps ticking (specified behaviour).
  expect(observed.countdownEnd).not.toBe(observed.countdownStart)
  expect(observed.countdownEnd).toMatch(/Wird in \d Sekunden gespeichert/)
})

test('correct button keeps one node and a steady colour while the phase ticks', async ({ page }) => {
  // Two recognized values in a row: the second one arrives while the first
  // countdown is still running – exactly the correction path that used to
  // re-render the session view per recognized value.
  await installVoiceMocks(page, ['dreiundsiebzig', 'fünfundsiebzig', 'fünfundsiebzig'])
  await openSettings(page)
  await addClub(page)
  await enableVoice(page)
  await startSession(page)

  await expect(page.locator('.confirm-value')).toContainText('73', { timeout: 10000 })
  await expect(page.locator('.countdown')).toContainText('Wird in')

  // Watch the correct button while the confirmation phase keeps ticking and a
  // corrected value arrives: the node must not be replaced and its background
  // colour must stay the same. A full render per recognized value swapped the
  // button node, which made its colour flicker on iOS.
  const observed = await page.evaluate(async () => {
    const button = document.querySelector('#correct-shot')
    const backgrounds = new Set()
    const values = new Set()
    const countdownTexts = new Set()

    const sample = () => {
      const current = document.querySelector('#correct-shot')
      if (current) backgrounds.add(getComputedStyle(current).backgroundColor)
      const value = document.querySelector('.confirm-value')?.textContent?.trim()
      if (value) values.add(value)
      const countdown = document.querySelector('#confirm-countdown')?.textContent
      if (countdown) countdownTexts.add(countdown)
    }
    const timer = setInterval(sample, 50)
    sample()
    await new Promise((resolve) => setTimeout(resolve, 1500))
    clearInterval(timer)

    return {
      sameNode: document.querySelector('#correct-shot') === button,
      backgrounds: [...backgrounds],
      values: [...values],
      countdownTexts: [...countdownTexts],
      label: document.querySelector('#correct-shot')?.textContent,
    }
  })

  expect(observed.sameNode).toBe(true)
  expect(observed.backgrounds).toHaveLength(1)
  // The correction itself still happens and the countdown still ticks.
  expect(observed.values.some((value) => /^75\b/.test(value))).toBe(true)
  expect(observed.countdownTexts.some((text) => /Wird in \d Sekunden gespeichert/.test(text))).toBe(true)
  expect(observed.countdownTexts.length).toBeGreaterThan(1)
  expect(observed.label).toBe('Korrigieren')
})

test('unrecognized speech keeps listening and manual input available', async ({ page }) => {
  await installVoiceMocks(page, ['ähm das war nix verständliches'])
  await openSettings(page)
  await addClub(page)
  await enableVoice(page)
  await startSession(page)

  // Let at least one chunk be processed – implausible transcripts are ignored
  // in the streaming path (no error banner), the app stays in awaiting-result.
  await page.waitForTimeout(700)
  await expect(page.locator('.voice-status')).toContainText('Hört zu')
  await expect(page.locator('.confirm-value')).toHaveCount(0)
  await expect(page.locator('.numpad')).toBeVisible()

  // Manual input works and overrides the voice flow.
  await page.click('.numpad-key[data-key="8"]')
  await page.click('.numpad-key[data-key="0"]')
  await page.click('text=Weiter')
  await expect(page.locator('.confirm-value')).toContainText('80')
  await expect(page.locator('.confirm-label')).toHaveText('Erkannte Distanz')

  await page.click('#confirm-shot')
  await expect(page.locator('.session-meta').nth(1)).toContainText('1 Schläge')
})

test('voice disabled: numpad flow without listening', async ({ page }) => {
  await installVoiceMocks(page)
  await openSettings(page)
  await addClub(page)
  // No enableVoice() – the session must not start listening.
  await startSession(page)

  await expect(page.locator('.numpad')).toBeVisible()
  await expect(page.locator('.voice-status', { hasText: 'Hört zu' })).toHaveCount(0)

  // Manual numpad flow reaches confirming-countdown and saves.
  await page.click('.numpad-key[data-key="8"]')
  await page.click('.numpad-key[data-key="0"]')
  await page.click('text=Weiter')
  await expect(page.locator('.confirm-value')).toContainText('80')
  await page.click('#confirm-shot')
  await expect(page.locator('.session-meta').nth(1)).toContainText('1 Schläge')
})

test('voice toggle persists after reload', async ({ page }) => {
  await installVoiceMocks(page)
  await openSettings(page)
  await enableVoice(page)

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
          resolve(s && s.voiceEnabled === true)
        }
        getReq.onerror = () => resolve(false)
      }
      request.onerror = () => resolve(false)
    })
  }, { timeout: 10000 })

  await page.reload()
  await openSettings(page)
  await openVoice(page)
  await expect(page.locator('#settings-voice-enabled')).toBeChecked()
})
