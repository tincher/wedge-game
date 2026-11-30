import { test, expect } from './helpers/lang.js'
import { pinBrowserLanguage } from './helpers/lang.js'
import {
  installVoiceMocks,
  VOICE_MODEL_KEYS,
  openSettings,
  addClub,
  enableVoice,
  startSession,
} from './helpers/voiceMocks.js'
import { gotoSettingsIndex } from './helpers/settings.js'

/**
 * Multilingual voice models end to end, without any real model download.
 *
 * The voice mock owns the model list (`__E2E_VOICE_MODELS__`) and the simulated
 * download progress (`__E2E_MODEL_DOWNLOAD__`), so these specs exercise the
 * selection rule, the language-aware parsing and the missing-model shortcut
 * deterministically.
 */

/** Opens the settings from the setup screen by id (works in every UI language). */
async function openSettingsById(page) {
  await page.goto('/')
  await page.click('#open-config')
  await expect(page.locator('.settings-index-view')).toBeVisible()
}

test('English UI with the English model recognizes "seventy three"', async ({ page }) => {
  await pinBrowserLanguage(page, 'en-US')
  await installVoiceMocks(page, ['seventy three'], {
    loadedModels: [VOICE_MODEL_KEYS.en],
  })

  await openSettingsById(page)
  await expect(page.locator('h1')).toHaveText('Settings')
  await addClub(page)
  await enableVoice(page)
  await startSession(page)

  await expect(page.locator('.confirm-value')).toContainText('73', { timeout: 10000 })
})

test('English UI with only the German model parses German speech', async ({ page }) => {
  await pinBrowserLanguage(page, 'en-US')
  await installVoiceMocks(page, ['dreiundsiebzig'], {
    loadedModels: [VOICE_MODEL_KEYS.de],
  })

  await openSettingsById(page)
  await expect(page.locator('h1')).toHaveText('Settings')
  await addClub(page)
  await enableVoice(page)
  await startSession(page)

  // Parsing follows the model language (German), not the English UI.
  await expect(page.locator('.confirm-value')).toContainText('73', { timeout: 10000 })
})

test('missing model shows the English error with a localized link, then a simulated download succeeds', async ({ page }) => {
  await installVoiceMocks(page, [], { loadedModels: [] })

  await openSettings(page)
  await addClub(page)
  await enableVoice(page)
  await startSession(page)

  // The error text is English even in the German UI; the shortcut is German.
  const banner = page.locator('.error-banner')
  await expect(banner).toContainText('No speech model is loaded.')
  const shortcut = page.locator('#error-banner-voice-settings')
  await expect(shortcut).toHaveText('Zu den Sprachmodellen')

  await shortcut.click()
  await expect(page.locator('.voice-view')).toBeVisible()

  const enRow = page.locator(`[data-voice-model="${VOICE_MODEL_KEYS.en}"]`)
  await expect(enRow.locator('[data-voice-status]')).toHaveText('Nicht geladen')

  // The simulated download reports progress and completes without network.
  await enRow.locator('[data-voice-action="download"]').click()
  await expect(enRow.locator('[data-voice-status]')).toHaveText(/Geladen/)
  await expect(enRow.locator('[data-voice-action="delete"]')).toBeVisible()

  // The model list is persisted; deleting brings the row back to "not loaded".
  await enRow.locator('[data-voice-action="delete"]').click()
  await expect(enRow.locator('[data-voice-status]')).toHaveText('Nicht geladen')
  await expect(enRow.locator('[data-voice-action="download"]')).toBeVisible()
})

test('a simulated download blocks neither navigation nor numpad input', async ({ page }) => {
  await installVoiceMocks(page, [], {
    loadedModels: [],
    modelDownloads: { [VOICE_MODEL_KEYS.en]: [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1] },
  })

  await openSettings(page)
  await addClub(page)
  await gotoSettingsIndex(page)
  await page.click('#settings-row-voice')
  await expect(page.locator('.voice-view')).toBeVisible()

  const enRow = page.locator(`[data-voice-model="${VOICE_MODEL_KEYS.en}"]`)
  await enRow.locator('[data-voice-action="download"]').click()

  // Leaving the settings while the download runs and using the numpad works.
  await startSession(page)
  await page.click('.numpad-key[data-key="8"]')
  await page.click('.numpad-key[data-key="0"]')
  await page.click('text=Weiter')
  await expect(page.locator('.confirm-value')).toContainText('80')
  await page.click('#confirm-shot')
  await expect(page.locator('.session-meta').nth(1)).toContainText('1 Schläge')
})
