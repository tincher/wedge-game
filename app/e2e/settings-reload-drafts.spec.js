import { test, expect } from './helpers/lang.js'
import { openSettings, openUnit, openSync, readSettings } from './helpers/settings.js'
import { mockAuthMode } from './helpers/accountMocks.js'

// Typing a server URL probes the public auth mode (single here); answer it so
// no request leaves the browser.
test.beforeEach(async ({ page }) => {
  await mockAuthMode(page)
})

// sessionStorage entry of the mirrored settings draft
// (src/ui/settingsDraftStorage.js, DRAFT_KEY_PREFIX = 'wedge.draft.').
const DRAFT_KEY = 'wedge.draft.settings'
const SECRET_INPUT_ID = 'settings-sync-secret'

function readDraft(page) {
  return page.evaluate((key) => sessionStorage.getItem(key), DRAFT_KEY)
}

test.use({ viewport: { width: 390, height: 844 } })

test('a settings draft survives a full reload and never stores the secret', async ({ page }) => {
  const TYPO_URL = 'https://typo.example.test'
  const TYPED_SECRET = 'draft-secret'

  await openSettings(page)
  await openSync(page)
  await page.fill('#settings-server', TYPO_URL)
  // The secret field lives in the credential surface revealed with sync on.
  await page.check('#settings-sync-enabled')
  await expect(page.locator(`#${SECRET_INPUT_ID}`)).toBeVisible()
  await page.fill(`#${SECRET_INPUT_ID}`, TYPED_SECRET)
  // The threshold lives on its own sub-screen; the mirror is one id-keyed
  // payload and must span both screens.
  await openUnit(page)
  await page.fill('#settings-threshold', '7')

  // The mirror is written after a short debounce.
  await expect.poll(() => readDraft(page)).not.toBeNull()
  const raw = await readDraft(page)
  expect(raw).toContain(TYPO_URL)
  expect(raw).not.toContain(TYPED_SECRET)
  expect(raw).not.toContain(SECRET_INPUT_ID)

  // A navigation (service-worker reload / iOS tab restore) rebuilds the app
  // from the stored settings – the draft must come back on every sub-screen.
  await page.reload()
  await openSettings(page)
  await openUnit(page)
  await expect(page.locator('#settings-threshold')).toHaveValue('7')
  await openSync(page)
  await expect(page.locator('#settings-server')).toHaveValue(TYPO_URL)
  // The one field the mirror never carries is not restored at all: the probe
  // for the restored URL runs only when the user types or connects, so the
  // credential area stays neutral instead of guessing the shared-secret field.
  await expect(page.locator('#sync-credentials')).toHaveAttribute('data-auth-mode', 'unknown')
  await expect(page.locator(`#${SECRET_INPUT_ID}`)).toHaveCount(0)
})

test('the draft mirror is cleared on save and when the settings view is left', async ({ page }) => {
  const SAVED_URL = 'https://saved.example.test'

  await openSettings(page)
  await openSync(page)
  await page.fill('#settings-server', SAVED_URL)
  await expect.poll(() => readDraft(page)).not.toBeNull()

  // An explicit save drops the mirror (rule: only after updateSettings resolved).
  await page.click('#save-sync')
  await expect.poll(() => readDraft(page)).toBeNull()

  // Back to the index keeps a newer, unsaved draft on the sub-screen ...
  await page.fill('#settings-server', 'https://another-typo.example.test')
  await expect.poll(() => readDraft(page)).not.toBeNull()
  await page.click('#config-back')
  await expect(page.locator('.settings-index-view')).toBeVisible()
  expect(await readDraft(page)).not.toBeNull()

  // ... leaving the settings area dismisses it (not a save).
  await page.click('#config-back')
  await expect(page.locator('.setup-view')).toBeVisible()
  await expect.poll(() => readDraft(page)).toBeNull()
  await openSettings(page)
  await openSync(page)
  await expect(page.locator('#settings-server')).toHaveValue(SAVED_URL)
})

test('an autosaved threshold is cleared from the mirror and does not resurrect', async ({ page }) => {
  await openSettings(page)
  await openUnit(page)
  await page.fill('#settings-threshold', '9')
  await expect(page.locator('#unit-saved')).toHaveText('Gespeichert', { timeout: 5000 })

  // The autosave persisted the value: its mirror entry is gone, so a reload
  // cannot bring an older threshold back (other untouched fields are equal to
  // the stored settings and harmless).
  await expect
    .poll(async () => {
      const raw = await readDraft(page)
      if (!raw) return true
      return !Object.prototype.hasOwnProperty.call(JSON.parse(raw), 'settings-threshold')
    })
    .toBe(true)

  await page.reload()
  await openSettings(page)
  await openUnit(page)
  await expect(page.locator('#settings-threshold')).toHaveValue('9')
  await expect.poll(() => readSettings(page).then((settings) => settings.threshold)).toBe(9)
})
