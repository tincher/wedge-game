import { test, expect } from '@playwright/test'

test('full session flow: setup, shots, undo, end, stats', async ({ page }) => {
  await page.goto('/')

  // Add a club
  await page.click('text=Einstellungen')
  await page.fill('#club-name', 'SW')
  await page.fill('#club-min', '60')
  await page.fill('#club-max', '110')
  await page.click('#save-club')
  await expect(page.locator('.club-list li')).toHaveCount(1)

  // Go back and start session
  await page.click('text=Zurück')
  await page.click('text=Session starten')

  // Shot 1
  await page.click('text=Eingeben')
  await page.click('.numpad-key[data-key="8"]')
  await page.click('.numpad-key[data-key="0"]')
  await page.click('text=Weiter')
  await page.click('text=Bestätigen')

  // Shot 2
  await page.click('text=Eingeben')
  await page.click('.numpad-key[data-key="7"]')
  await page.click('.numpad-key[data-key="5"]')
  await page.click('text=Weiter')
  await page.click('text=Bestätigen')

  // Undo shot 2
  await page.click('text=Rückgängig')

  // End session
  await page.click('text=Beenden')

  // Stats view should show 1 shot
  await expect(page.locator('h1')).toHaveText('Session-Zusammenfassung')
  await expect(page.locator('.stat-value').first()).toHaveText('1')
})

test('empty session shows hint instead of metrics', async ({ page }) => {
  await page.goto('/')

  await page.click('text=Einstellungen')
  await page.fill('#club-name', 'SW')
  await page.fill('#club-min', '60')
  await page.fill('#club-max', '110')
  await page.click('#save-club')
  await expect(page.locator('.club-list li')).toHaveCount(1)

  await page.click('text=Zurück')
  await page.click('text=Session starten')
  await page.click('text=Beenden')

  await expect(page.locator('.empty-session')).toContainText('Keine Schläge aufgezeichnet')
})
