import { test, expect } from '@playwright/test'

test('add-club flow says Hinzufügen, edit flow says Speichern', async ({ page }) => {
  await page.goto('/')
  await page.click('text=Einstellungen')

  // Adding a club.
  await expect(page.locator('#save-club')).toHaveText('Hinzufügen')
  await page.fill('#club-name', 'SW')
  await page.fill('#club-min', '60')
  await page.fill('#club-max', '110')
  await page.click('#save-club')
  await expect(page.locator('.club-list li')).toContainText('SW')
  await expect(page.locator('#save-club')).toHaveText('Hinzufügen')

  // Editing keeps the established "Speichern" wording.
  await page.click('.btn-edit')
  await expect(page.locator('#save-club')).toHaveText('Speichern')
  await page.fill('#club-max', '120')
  await page.click('#save-club')
  await expect(page.locator('.club-list li')).toContainText('120')
  await expect(page.locator('#save-club')).toHaveText('Hinzufügen')
})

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
