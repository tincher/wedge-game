import { test, expect } from '@playwright/test'

test('settings persist after reload', async ({ page }) => {
  await page.goto('/')

  await page.click('text=Einstellungen')
  await page.selectOption('#settings-unit', 'm')
  await page.fill('#settings-threshold', '3')
  await page.fill('#settings-server', 'http://wedge.example.com')
  await page.click('text=Einstellungen speichern')

  // Wait briefly for the IndexedDB write to complete before reloading
  await page.waitForTimeout(500)

  // Reload and verify settings are still there
  await page.reload()
  await page.click('text=Einstellungen')
  await expect(page.locator('#settings-unit')).toHaveValue('m')
  await expect(page.locator('#settings-threshold')).toHaveValue('3')
  await expect(page.locator('#settings-server')).toHaveValue('http://wedge.example.com')
})

test('edits and deletes a club', async ({ page }) => {
  await page.goto('/')

  await page.click('text=Einstellungen')

  // Create club
  await page.fill('#club-name', 'SW')
  await page.fill('#club-min', '60')
  await page.fill('#club-max', '110')
  await page.click('#save-club')
  await expect(page.locator('.club-list li')).toContainText('SW')

  // Edit club
  await page.click('.btn-edit')
  await page.fill('#club-name', 'GW')
  await page.fill('#club-max', '120')
  await page.click('#save-club')
  await expect(page.locator('.club-list li')).toContainText('GW')
  await expect(page.locator('.club-list li')).toContainText('120')

  // Delete club
  page.once('dialog', async (dialog) => {
    await dialog.accept()
  })
  await page.click('.btn-danger')
  await expect(page.locator('.club-list li')).toHaveCount(0)
})
