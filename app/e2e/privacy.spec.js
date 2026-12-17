import { test, expect, pinBrowserLanguage } from './helpers/lang.js'
import { openSettings } from './helpers/settings.js'

test.use({ viewport: { width: 390, height: 844 } })

test('settings footer link opens the German privacy notice and back returns to the index', async ({
  page,
}) => {
  await openSettings(page)

  const link = page.locator('#settings-footer #open-privacy')
  await expect(link).toBeVisible()
  await expect(link).toHaveText('Datenschutz')
  await link.click()

  await expect(page).toHaveURL(/#\/datenschutz$/)
  await expect(page.locator('.privacy-view')).toBeVisible()
  await expect(page.locator('.privacy-view h1')).toHaveText('Datenschutzerklärung')

  const notice = page.locator('.privacy-document')
  await expect(notice).toContainText('[PLATZHALTER: Vor- und Nachname]')
  await expect(notice).toContainText('[PLATZHALTER: Kontakt-E-Mail-Adresse]')
  await expect(notice).toContainText('Keine Cookies')
  await expect(notice).toContainText('Vosk')
  await expect(notice).toContainText('Cloudflare')
  await expect(notice).toContainText('Gmail')
  await expect(notice).toContainText('Löschung deiner Server-Daten')
  await expect(notice).toContainText('Aufsichtsbehörde')

  await page.click('#privacy-back')
  await expect(page.locator('.settings-index-view')).toBeVisible()
  await expect(page).toHaveURL(/#\/einstellungen$/)
})

test('the English notice shows the translated content and placeholders', async ({ page }) => {
  await pinBrowserLanguage(page, 'en-US')
  await page.goto('/')
  await expect(page.locator('h1')).toHaveText('New session')
  await page.getByRole('button', { name: 'Settings' }).click()
  await expect(page.locator('.settings-index-view')).toBeVisible()

  const link = page.locator('#open-privacy')
  await expect(link).toHaveText('Privacy')
  await link.click()

  await expect(page).toHaveURL(/#\/datenschutz$/)
  await expect(page.locator('.privacy-view h1')).toHaveText('Privacy Notice')
  const notice = page.locator('.privacy-document')
  await expect(notice).toContainText('[PLACEHOLDER: First and last name]')
  await expect(notice).toContainText('[PLACEHOLDER: Contact email address]')
  await expect(notice).toContainText('No cookies')
  await expect(notice).toContainText('To erase your server data')
  await expect(notice).toContainText('supervisory authority')
})

test('a deep link to the notice falls back to setup on back', async ({ page }) => {
  await page.goto('/#/datenschutz')

  await expect(page.locator('.privacy-view')).toBeVisible()
  await expect(page.locator('.privacy-view h1')).toHaveText('Datenschutzerklärung')

  await page.click('#privacy-back')
  await expect(page.locator('.setup-view')).toBeVisible()
  await expect(page).not.toHaveURL(/#\/datenschutz/)
})

test('renders the configured identity from the runtime endpoint and keeps it offline', async ({
  page,
  context,
}) => {
  await page.route('**/api/legal-config', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        name: 'Erika Mustermann',
        street: 'Musterweg 3',
        postalCode: '12345',
        city: 'Musterstadt',
        country: 'AT',
        email: 'privacy@example.test',
        updated: '2027-01',
      }),
    })
  )
  await page.goto('/')
  await page.waitForFunction(
    async () => {
      const reg = await navigator.serviceWorker.getRegistration()
      return reg?.active?.state === 'activated'
    },
    { timeout: 60000 }
  )
  await page.waitForFunction(() => {
    try {
      return Boolean(JSON.parse(localStorage.getItem('wedge.legalConfig') || '{}').name)
    } catch {
      return false
    }
  })
  await page.goto('/?relaunch=1')
  await expect(page.locator('#start-session')).toBeVisible()
  await page.waitForTimeout(1000)

  // Drop the mock before going offline so the reload must render from the
  // localStorage cache instead of a fulfilled route.
  await page.unroute('**/api/legal-config')
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('button', { name: 'Einstellungen' })).toBeVisible()

  await openSettings(page)
  await page.click('#open-privacy')
  const notice = page.locator('.privacy-document')
  await expect(notice).toContainText('Erika Mustermann')
  await expect(notice).toContainText('Musterweg 3')
  await expect(notice).toContainText('12345 Musterstadt')
  await expect(notice).toContainText('Österreich')
  await expect(notice).toContainText('privacy@example.test')
  await expect(notice).toContainText('Januar 2027')
  await expect(notice).not.toContainText('PLATZHALTER')
})

test('the notice works offline from the precached shell', async ({ page, context }) => {
  await page.goto('/')
  await page.waitForFunction(
    async () => {
      const reg = await navigator.serviceWorker.getRegistration()
      return reg?.active?.state === 'activated'
    },
    { timeout: 60000 }
  )
  // Fresh top-level navigation so the activated worker controls this document.
  await page.goto('/?relaunch=1')
  await expect(page.locator('#start-session')).toBeVisible()
  await page.waitForTimeout(1000)

  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('button', { name: 'Einstellungen' })).toBeVisible()

  await openSettings(page)
  await page.click('#open-privacy')
  await expect(page.locator('.privacy-view h1')).toHaveText('Datenschutzerklärung')
  await expect(page.locator('.privacy-document')).toContainText('Verantwortlicher')
  await expect(page.locator('.status-bar')).toContainText('Offline')
})
