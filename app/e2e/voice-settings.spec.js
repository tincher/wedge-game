import { test, expect } from '@playwright/test'

test('voice settings show enable toggle and Vosk model label, and persist after reload', async ({ page }) => {
  await page.goto('/')

  // Navigate to settings
  await page.click('text=Einstellungen')

  // Voice section should be visible
  await expect(page.locator('h2:has-text("Spracheingabe")')).toBeVisible()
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
  await page.click('text=Einstellungen')
  await expect(page.locator('#settings-voice-enabled')).toBeChecked()
})
