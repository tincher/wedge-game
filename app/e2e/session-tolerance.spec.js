import { test, expect } from './helpers/lang.js'
import { installVoiceMocks, openSettings, addClub, startSession, openUnit } from './helpers/voiceMocks.js'

// The target distance is drawn with crypto.getRandomValues. Pin it by
// returning a fixed 32-bit value, so a club range [min, max] always yields
// `min + offset % (max - min + 1)` and the expected hit rate is exact.
async function pinRandomTarget(page, offset) {
  await page.addInitScript((value) => {
    const original = crypto.getRandomValues.bind(crypto)
    crypto.getRandomValues = (array) => {
      if (array instanceof Uint32Array && array.length === 1) {
        array[0] = value
        return array
      }
      return original(array)
    }
  }, offset)
}

async function setThresholdSettings(page, { mode, value }) {
  await openUnit(page)
  await page.selectOption('#settings-threshold-mode', mode)
  await page.fill('#settings-threshold', String(value))
  // Autosave (debounce) replaces the explicit save; wait until it persisted.
  await expect(page.locator('#unit-saved')).toHaveText('Gespeichert', { timeout: 5000 })
}

// From a settings sub-screen, back out to the setup view (sub-screen -> index
// -> setup).
async function backToSetup(page) {
  while (await page.locator('#config-back').isVisible()) {
    await page.click('#config-back')
  }
  await expect(page.locator('.setup-view')).toBeVisible()
}

// The tolerance left the critical path: its fields only exist behind
// "Toleranz ändern" (pre-shot card). The read-only row always names the value.
async function openTolerance(page) {
  await expect(page.locator('#tolerance-readonly')).toContainText('Toleranz')
  await page.click('#tolerance-disclosure')
  await expect(page.locator('#tolerance-fields')).toBeVisible()
}

async function enterShot(page, value) {
  for (const digit of String(value)) {
    await page.click(`.numpad-key[data-key="${digit}"]`)
  }
  await page.click('text=Weiter')
  await expect(page.locator('.confirm-value')).toContainText(String(value))
  await page.click('#confirm-shot')
  await expect(page.locator('.numpad')).toBeVisible({ timeout: 5000 })
}

async function startSessionFromSetup(page) {
  await page.click('text=Session starten')
  await expect(page.locator('.numpad')).toBeVisible({ timeout: 5000 })
}

async function endSessionAndWaitForStats(page) {
  await page.click('text=Beenden')
  await expect(page.locator('h1')).toHaveText('Session-Zusammenfassung')
}

async function readSessions(page) {
  return page.evaluate(
    () =>
      new Promise((resolve, reject) => {
        const request = indexedDB.open('wedge-game')
        request.onerror = () => reject(request.error)
        request.onsuccess = () => {
          const db = request.result
          const all = db.transaction('sessions', 'readonly').objectStore('sessions').getAll()
          all.onsuccess = () => resolve(all.result)
          all.onerror = () => reject(all.error)
        }
      })
  )
}

test('settings threshold mode is pre-filled into the session setup', async ({ page }) => {
  await installVoiceMocks(page)
  await openSettings(page)
  await addClub(page)
  await setThresholdSettings(page, { mode: 'percent', value: 10 })

  await backToSetup(page)
  await expect(page.locator('.setup-view')).toBeVisible()
  // The card names the default as a read-only line; the fields carry it too.
  await expect(page.locator('#tolerance-display')).toHaveText('10 %')
  await openTolerance(page)
  await expect(page.locator('#tolerance-mode')).toHaveValue('percent')
  await expect(page.locator('#tolerance-value')).toHaveValue('10')
  await expect(page.locator('#tolerance-unit')).toHaveText('%')
})

test('setup override changes only the session, not the settings', async ({ page }) => {
  await installVoiceMocks(page)
  await pinRandomTarget(page, 20) // club range 60–110 -> target 80
  await openSettings(page)
  await addClub(page)
  await setThresholdSettings(page, { mode: 'percent', value: 10 })

  await backToSetup(page)
  await openTolerance(page)
  await page.fill('#tolerance-value', '5')
  await startSessionFromSetup(page)

  // 5 % of 80 = 4: deviation 4 is inside, deviation 6 is outside -> 50 %.
  await enterShot(page, 76)
  await enterShot(page, 74)
  await endSessionAndWaitForStats(page)

  await expect(page.locator('.session-tolerance')).toContainText('5 %')
  await expect(page.locator('.stat-card').nth(1)).toContainText('50 %')

  // The settings still hold the default 10 %.
  await page.click('#open-config')
  await openUnit(page)
  await expect(page.locator('#settings-threshold-mode')).toHaveValue('percent')
  await expect(page.locator('#settings-threshold')).toHaveValue('10')
})

test('percent threshold decides the hit rate exactly', async ({ page }) => {
  await installVoiceMocks(page)
  await pinRandomTarget(page, 10) // club range 70–90 -> target 80
  await openSettings(page)
  await addClub(page, { min: '70', max: '90' })
  await setThresholdSettings(page, { mode: 'percent', value: 10 })

  await startSession(page)

  // Target 80, 10 % = 8: 74 (deviation 6) inside, 70 (deviation 10) outside.
  await enterShot(page, 74)
  await enterShot(page, 70)
  await endSessionAndWaitForStats(page)

  await expect(page.locator('.session-tolerance')).toContainText('10 %')
  await expect(page.locator('.stat-card').nth(1)).toContainText('50 %')
})

test('absolute threshold is stored exactly in the session unit', async ({ page }) => {
  await installVoiceMocks(page)
  await pinRandomTarget(page, 20) // club range 60–110 -> target 80
  await openSettings(page)
  await addClub(page)

  // Defaults: display unit yd, threshold 5 yd.
  await startSession(page)

  const sessions = await readSessions(page)
  expect(sessions).toHaveLength(1)
  expect(sessions[0].toleranceMode).toBe('absolute')
  expect(sessions[0].toleranceUnit).toBe('yd')
  // The default is entered in the display unit, so it is stored as 5 yd.
  expect(sessions[0].tolerance).toBe(5)

  // Deviation 5 yd is exactly at the 5 yd threshold and still inside.
  await enterShot(page, 75)
  await endSessionAndWaitForStats(page)

  await expect(page.locator('.session-tolerance')).toContainText('±5 yd')
  await expect(page.locator('.stat-card').nth(1)).toContainText('100 %')
})

test('session threshold survives a reload', async ({ page }) => {
  await installVoiceMocks(page)
  await pinRandomTarget(page, 20) // club range 60–110 -> target 80
  await openSettings(page)
  await addClub(page)
  await setThresholdSettings(page, { mode: 'percent', value: 10 })

  await backToSetup(page)
  await openTolerance(page)
  await page.fill('#tolerance-value', '5')
  await startSessionFromSetup(page)

  await enterShot(page, 76) // inside 5 % of 80 (deviation 4)
  await enterShot(page, 74) // outside (deviation 6)
  await endSessionAndWaitForStats(page)

  await expect(page.locator('.session-tolerance')).toContainText('5 %')
  await expect(page.locator('.stat-card').nth(1)).toContainText('50 %')

  await page.reload()
  // The reload restores the summary; the list is reached via its chevron.
  await page.click('#stats-back')
  await expect(page.locator('.setup-view')).toBeVisible()
  await page.click('#open-sessions')
  await expect(page.locator('.session-item')).toHaveCount(1)
  await page.click('.session-item')

  await expect(page.locator('h1')).toHaveText('Session-Zusammenfassung')
  await expect(page.locator('.session-tolerance')).toContainText('5 %')
  await expect(page.locator('.stat-card').nth(1)).toContainText('50 %')
})
