import { test, expect } from './helpers/lang.js'
import { openSettings, openUnit, openSync, addClub, readSettings } from './helpers/settings.js'
import { mockAuthMode } from './helpers/accountMocks.js'

// Typing a server URL probes the public auth mode (single here); answer it so
// no request leaves the browser.
test.beforeEach(async ({ page }) => {
  await mockAuthMode(page)
})

test('settings persist after reload', async ({ page }) => {
  await openSettings(page)

  // Einheit und Schwelle autosave on change (no save button).
  await openUnit(page)
  await page.selectOption('#settings-unit', 'm')
  await page.fill('#settings-threshold', '3')
  await expect(page.locator('#unit-saved')).toHaveText('Gespeichert', { timeout: 5000 })
  await expect.poll(() => readSettings(page).then((s) => s.unit)).toBe('m')
  await expect.poll(() => readSettings(page).then((s) => s.threshold)).toBe(3)

  // Sync stays an explicit save.
  await openSync(page)
  await page.fill('#settings-server', 'http://wedge.example.com')
  await page.click('#save-sync')
  await expect
    .poll(() => readSettings(page).then((s) => s.serverUrl))
    .toBe('http://wedge.example.com')

  // Reload and verify settings are still there.
  await page.reload()
  await openSettings(page)
  await openUnit(page)
  await expect(page.locator('#settings-unit')).toHaveValue('m')
  await expect(page.locator('#settings-threshold')).toHaveValue('3')
  await openSync(page)
  await expect(page.locator('#settings-server')).toHaveValue('http://wedge.example.com')
})

test('edits and deletes a club', async ({ page }) => {
  await openSettings(page)

  // Create club
  await addClub(page, { name: 'SW', min: '60', max: '110' })
  await expect(page.locator('.club-list li')).toContainText('SW')

  // Edit club: tapping the row opens the explicit edit panel.
  await page.click('.club-row-main')
  await expect(page.locator('#club-form-title')).toContainText('Schläger bearbeiten')
  await page.fill('#club-name', 'GW')
  await page.fill('#club-max', '120')
  await page.click('#save-club')
  await expect(page.locator('.club-list li')).toContainText('GW')
  await expect(page.locator('.club-list li')).toContainText('120')

  // Delete club: quiet row action with an in-app confirmation (no dialog).
  await page.click('.club-row-delete')
  await expect(page.locator('#delete-confirm')).toBeVisible()
  await expect(page.locator('#delete-confirm-text')).toContainText('GW')
  await page.click('#confirm-delete')
  await expect(page.locator('.club-list li')).toHaveCount(0)
})