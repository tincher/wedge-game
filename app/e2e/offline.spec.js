import { test, expect } from '@playwright/test'

test('service worker precaches app shell and works offline', async ({ page, context }) => {
  await page.goto('/')

  // Wait until the service worker has registered, precached everything
  // (app shell + model zip) and activated. Do NOT wait on
  // navigator.serviceWorker.controller here: the generated SW has no
  // clients.claim(), so the FIRST document never becomes controlled itself –
  // control starts with the NEXT navigation (the app uses the same
  // registration-based readiness signal for iOS home-screen PWAs, see app.js).
  await page.waitForFunction(async () => {
    const reg = await navigator.serviceWorker.getRegistration()
    return reg?.active?.state === 'activated'
  }, { timeout: 60000 })

  // Add a club so the app has some state
  await page.getByRole('button', { name: 'Einstellungen' }).click()
  await page.fill('#club-name', 'SW')
  await page.fill('#club-min', '60')
  await page.fill('#club-max', '110')
  await page.click('#save-club')
  await expect(page.locator('.club-list li')).toContainText('SW')

  // Reopen the app with a fresh top-level navigation (like a home-screen
  // relaunch) so the activated worker takes over this point on. A plain
  // reload of the first, still uncontrolled document would bypass the worker
  // – Chromium retains the controller state across reloads. (The app may
  // reload itself once on controllerchange, see app.js.)
  await page.goto('/?relaunch=1')
  await expect(page.getByRole('button', { name: 'Session starten' })).toBeVisible()
  await page.waitForTimeout(1000)

  // Go offline and reload – the app shell must come from the SW precache.
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('button', { name: 'Session starten' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Einstellungen' })).toBeVisible()
  await expect(page.locator('.status-bar')).toContainText('Offline')

  // Settings page is served from cache too; IndexedDB data survived the reload
  await page.getByRole('button', { name: 'Einstellungen' }).click()
  await expect(page.locator('h1')).toHaveText('Einstellungen')
  await expect(page.locator('h2').first()).toHaveText('Schläger')
  await expect(page.locator('.club-list li')).toContainText('SW')
})
