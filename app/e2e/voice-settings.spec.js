import { test, expect } from '@playwright/test'

test('voice settings show model toggle and selection, and persist after reload', async ({ page }) => {
  await page.goto('/')

  // Navigate to settings
  await page.click('text=Einstellungen')

  // Voice section should be visible
  await expect(page.locator('h2:has-text("Spracheingabe")')).toBeVisible()
  await expect(page.locator('#settings-voice-enabled')).toBeVisible()
  await expect(page.locator('#settings-voice-model')).toBeVisible()

  // Default: disabled, model set to tiny
  await expect(page.locator('#settings-voice-enabled')).not.toBeChecked()
  await expect(page.locator('#settings-voice-model')).toHaveValue('tiny')

  // Change model before enabling voice (select is disabled while loading)
  await page.selectOption('#settings-voice-model', 'base')
  await expect(page.locator('#settings-voice-model')).toHaveValue('base')

  // Enable voice input – this triggers a background model load that may fail in the test browser
  await page.check('#settings-voice-enabled')
  await expect(page.locator('#settings-voice-enabled')).toBeChecked()

  // Wait briefly so the settings save can complete before reloading
  await page.waitForTimeout(500)

  // Reload and verify persistence
  await page.reload()
  await page.click('text=Einstellungen')
  await expect(page.locator('#settings-voice-enabled')).toBeChecked()
  await expect(page.locator('#settings-voice-model')).toHaveValue('base')
})
