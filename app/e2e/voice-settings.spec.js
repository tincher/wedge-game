import { test, expect } from './helpers/lang.js'
import { openSettings, openVoice } from './helpers/settings.js'
import { VOICE_MODEL_KEYS } from './helpers/voiceMocks.js'

test('voice settings show the enable toggle and the model list, and persist after reload', async ({ page }) => {
  await openSettings(page)
  await openVoice(page)

  // Voice screen should be visible
  await expect(page.locator('h1')).toHaveText('Spracheingabe')
  await expect(page.locator('#settings-voice-enabled')).toBeVisible()

  // Model list: one row per supported model, none downloaded by default.
  await expect(page.locator('h2')).toContainText('Sprachmodelle')
  const deRow = page.locator(`[data-voice-model="${VOICE_MODEL_KEYS.de}"]`)
  const enRow = page.locator(`[data-voice-model="${VOICE_MODEL_KEYS.en}"]`)
  await expect(deRow).toContainText('Deutsch')
  await expect(enRow).toContainText('English')
  await expect(deRow.locator('[data-voice-status]')).toHaveText('Nicht geladen')
  await expect(enRow.locator('[data-voice-status]')).toHaveText('Nicht geladen')
  await expect(deRow.locator('[data-voice-action="download"]')).toBeVisible()

  // Default: disabled
  await expect(page.locator('#settings-voice-enabled')).not.toBeChecked()

  // Enabling voice does not download a model (no implicit download).
  await page.check('#settings-voice-enabled')
  await expect(page.locator('#settings-voice-enabled')).toBeChecked()
  await expect(deRow.locator('[data-voice-status]')).toHaveText('Nicht geladen')

  // Wait briefly so the settings save can complete before reloading
  await page.waitForTimeout(500)

  // Reload and verify persistence
  await page.reload()
  await openSettings(page)
  await openVoice(page)
  await expect(page.locator('#settings-voice-enabled')).toBeChecked()
})
