import { test, expect } from './helpers/lang.js'
import { openSettings, openVoice } from './helpers/settings.js'

test('voice settings show enable toggle and Vosk model label, and persist after reload', async ({ page }) => {
  await openSettings(page)
  await openVoice(page)

  // Voice screen should be visible
  await expect(page.locator('h1')).toHaveText('Spracheingabe')
  await expect(page.locator('#settings-voice-enabled')).toBeVisible()

  // Model label shows the single Vosk model (no dropdown anymore)
  await expect(page.locator('.voice-model-label')).toContainText('Vosk de (1–250)')

  // Default: disabled
  await expect(page.locator('#settings-voice-enabled')).not.toBeChecked()

  // Enable voice input – this triggers a background model load that may fail in the test browser
  await page.check('#settings-voice-enabled')
  await expect(page.locator('#settings-voice-enabled')).toBeChecked()

  // Wait briefly so the settings save can complete before reloading
  await page.waitForTimeout(500)

  // Reload and verify persistence
  await page.reload()
  await openSettings(page)
  await openVoice(page)
  await expect(page.locator('#settings-voice-enabled')).toBeChecked()
})