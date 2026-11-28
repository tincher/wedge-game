import { test, expect } from '@playwright/test'

// sessionStorage entry of the mirrored settings draft
// (src/ui/settingsDraftStorage.js, DRAFT_KEY_PREFIX = 'wedge.draft.').
const DRAFT_KEY = 'wedge.draft.settings'
const SECRET_INPUT_ID = 'settings-sync-secret'

function readDraft(page) {
  return page.evaluate((key) => sessionStorage.getItem(key), DRAFT_KEY)
}

test('a settings draft survives a full reload and never stores the secret', async ({ page }) => {
  const TYPO_URL = 'https://typo.example.test'
  const TYPED_SECRET = 'draft-secret'

  await page.goto('/')
  await page.click('text=Einstellungen')
  await page.fill('#settings-server', TYPO_URL)
  await page.fill('#settings-threshold', '7')
  await page.fill(`#${SECRET_INPUT_ID}`, TYPED_SECRET)

  // The mirror is written after a short debounce.
  await expect.poll(() => readDraft(page)).not.toBeNull()
  const raw = await readDraft(page)
  expect(raw).not.toContain(TYPED_SECRET)
  expect(raw).not.toContain(SECRET_INPUT_ID)

  // A navigation (service-worker reload / iOS tab restore) rebuilds the app
  // from the stored settings – the draft must come back.
  await page.reload()
  await page.click('text=Einstellungen')
  await expect(page.locator('#settings-server')).toHaveValue(TYPO_URL)
  await expect(page.locator('#settings-threshold')).toHaveValue('7')
  // The one field the mirror never carries falls back to the stored value.
  await expect(page.locator(`#${SECRET_INPUT_ID}`)).toHaveValue('')
})

test('the draft mirror is cleared on save and when the settings view is left', async ({ page }) => {
  const SAVED_URL = 'https://saved.example.test'

  await page.goto('/')
  await page.click('text=Einstellungen')
  await page.fill('#settings-server', SAVED_URL)
  await expect.poll(() => readDraft(page)).not.toBeNull()

  // An explicit save drops the mirror (rule: only after updateSettings resolved).
  await page.click('text=Einstellungen speichern')
  await expect.poll(() => readDraft(page)).toBeNull()

  // Leaving the settings view drops a newer, unsaved draft too.
  await page.fill('#settings-server', 'https://another-typo.example.test')
  await expect.poll(() => readDraft(page)).not.toBeNull()
  await page.click('#config-back')
  await expect.poll(() => readDraft(page)).toBeNull()
  await page.click('text=Einstellungen')
  await expect(page.locator('#settings-server')).toHaveValue(SAVED_URL)
})
