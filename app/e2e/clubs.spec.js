import { test, expect } from './helpers/lang.js'
import { openSettings, openBag, addClub } from './helpers/settings.js'

test('add-club flow says Hinzufügen, edit flow says Änderungen speichern', async ({ page }) => {
  await openSettings(page)
  await openBag(page)

  // Adding a club (empty bag: the single empty-state CTA opens the form).
  await page.click('#empty-add-club')
  await expect(page.locator('#save-club')).toHaveText('Hinzufügen')
  await page.fill('#club-name', 'SW')
  await page.fill('#club-min', '60')
  await page.fill('#club-max', '110')
  await page.click('#save-club')
  await expect(page.locator('.club-list li')).toContainText('SW')

  // Editing opens the explicit panel with "Änderungen speichern".
  await page.click('.club-row-main')
  await expect(page.locator('#club-form-title')).toContainText('Schläger bearbeiten')
  await expect(page.locator('#save-club')).toHaveText('Änderungen speichern')
  await page.fill('#club-max', '120')
  await page.click('#save-club')
  await expect(page.locator('.club-list li')).toContainText('120')

  // A fresh add flow still says "Hinzufügen".
  await page.click('#add-club')
  await expect(page.locator('#save-club')).toHaveText('Hinzufügen')
})

test('adds a new club and shows it in the list', async ({ page }) => {
  await openSettings(page)
  await expect(page.locator('h1')).toHaveText('Einstellungen')

  await addClub(page, { name: 'SW', min: '60', max: '110' })
  await expect(page.locator('.club-list li')).toHaveCount(1)
  await expect(page.locator('.club-list li')).toContainText('SW')

  // Go back (bag -> index -> setup) and verify the club is selectable.
  await page.click('#config-back')
  await page.click('#config-back')
  await expect(page.locator('#club-select option')).toContainText('SW')
})