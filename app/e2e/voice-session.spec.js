import { test, expect } from '@playwright/test'

test('voice input button appears when voice is enabled', async ({ page }) => {
  await page.goto('/')

  // Add a club and wait until it appears
  await page.click('text=Einstellungen')
  await page.fill('#club-name', 'SW')
  await page.fill('#club-min', '60')
  await page.fill('#club-max', '110')
  await page.click('#save-club')
  await expect(page.locator('.club-list li')).toHaveCount(1)

  // Enable voice input and give the background settings save time to complete
  await page.check('#settings-voice-enabled')
  await expect(page.locator('#settings-voice-enabled')).toBeChecked()
  await page.waitForTimeout(500)

  // Go back and start session
  await page.click('text=Zurück')
  await page.click('text=Session starten')

  // Enter input mode
  await page.click('text=Eingeben')

  // Voice button should be visible (label depends on current model load state)
  await expect(page.locator('#voice-input')).toBeVisible()
})

test('voice input button is hidden when voice is disabled', async ({ page }) => {
  await page.goto('/')

  // Add a club
  await page.click('text=Einstellungen')
  await page.fill('#club-name', 'SW')
  await page.fill('#club-min', '60')
  await page.fill('#club-max', '110')
  await page.click('#save-club')
  await expect(page.locator('.club-list li')).toHaveCount(1)

  // Ensure voice is disabled
  if (await page.locator('#settings-voice-enabled').isChecked()) {
    await page.uncheck('#settings-voice-enabled')
    await page.waitForTimeout(500)
  }

  // Go back and start session
  await page.click('text=Zurück')
  await page.click('text=Session starten')

  // Enter input mode
  await page.click('text=Eingeben')

  // Voice button should not be present
  await expect(page.locator('#voice-input')).not.toBeVisible()
})
