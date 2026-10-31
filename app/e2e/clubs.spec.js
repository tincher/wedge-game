import { test, expect } from '@playwright/test'

test('adds a new club and shows it in the list', async ({ page }) => {
  await page.goto('/')

  // Open settings
  await page.click('text=Einstellungen')
  await expect(page.locator('h1')).toHaveText('Einstellungen')

  // Fill club form
  await page.fill('#club-name', 'SW')
  await page.fill('#club-min', '60')
  await page.fill('#club-max', '110')
  await page.click('#save-club')

  // Wait for the async IndexedDB write to complete
  await expect(page.locator('.club-list li')).toHaveCount(1)
  await expect(page.locator('.club-list li')).toContainText('SW')

  // Go back and verify club is selectable
  await page.click('text=Zurück')
  await expect(page.locator('#club-select option')).toContainText('SW')
})
