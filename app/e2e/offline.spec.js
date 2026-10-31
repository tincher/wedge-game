import { test, expect } from '@playwright/test'

test('service worker precaches app shell and works offline', async ({ page, context }) => {
  await page.goto('/')

  // Wait for service worker to be registered and activated
  await page.waitForFunction(() => {
    return navigator.serviceWorker?.controller?.state === 'activated'
  }, { timeout: 10000 })

  // Add a club so the app has some state
  await page.getByRole('button', { name: 'Einstellungen' }).click()
  await page.fill('#club-name', 'SW')
  await page.fill('#club-min', '60')
  await page.fill('#club-max', '110')
  await page.click('#save-club')
  await expect(page.locator('.club-list li')).toContainText('SW')

  // Go offline
  await context.setOffline(true)

  // Reload the page – the app shell should still load because of the service worker
  await page.reload()
  await expect(page.getByRole('button', { name: 'Session starten' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Einstellungen' })).toBeVisible()

  // Settings page should also be served from cache; IndexedDB data survives the reload
  await page.getByRole('button', { name: 'Einstellungen' }).click()
  await expect(page.locator('h1')).toHaveText('Einstellungen')
  await expect(page.locator('h2').first()).toHaveText('Schläger')
  await expect(page.locator('.club-list li')).toContainText('SW')
})
