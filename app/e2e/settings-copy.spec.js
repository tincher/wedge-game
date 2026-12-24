import { test, expect } from './helpers/lang.js'
import { pinBrowserLanguage } from './helpers/lang.js'
import {
  openSettings,
  openUnit,
  openSync,
  openVoice,
  expandSyncAdvanced,
  writeSettings,
} from './helpers/settings.js'
import { mockAuthMode } from './helpers/accountMocks.js'
import { VOICE_MODEL_KEYS } from './helpers/voiceMocks.js'

/**
 * Settings copy and terminology (Change 4, `settings-copy-and-spec`):
 * - consistent "Toleranz" / "Tolerance" wording in the settings,
 * - English threshold errors from errors.json in the German UI,
 * - plain-language sync copy without jargon in German and English,
 * - speech-model rows with endonyms only (no locale-code tag).
 */

test.use({ viewport: { width: 390, height: 844 } })

// Typing the server URL probes the public auth mode; answer it so no request
// leaves the browser. No real model download is triggered (no clicks).
test.beforeEach(async ({ page }) => {
  await mockAuthMode(page, 'single')
})

/** Seeds an installation without a configured server before the next boot. */
async function seedUnconfiguredSync(page) {
  await page.goto('/')
  await expect(page.locator('.setup-view')).toBeVisible()
  await writeSettings(page, { serverUrl: '', syncEnabled: false, authMode: null })
  await page.reload()
  await expect(page.locator('.setup-view')).toBeVisible()
}

/** Opens the settings from the setup without depending on the UI language. */
async function openSettingsInEnglish(page) {
  await page.goto('/')
  await page.click('#open-config')
  await expect(page.locator('.settings-index-view')).toBeVisible()
}

test('German settings terminology is consistent', async ({ page }) => {
  await openSettings(page)
  const row = page.locator('#settings-row-unit')
  await expect(row.locator('.settings-row-label')).toHaveText('Einheit und Toleranz')
  await expect(row.locator('.settings-row-summary')).toContainText('Toleranz')
  await expect(row).not.toContainText('Schwelle')

  await openUnit(page)
  await expect(page.locator('.settings-header h1')).toHaveText('Einheit und Toleranz')
  await expect(page.locator('label[for="settings-threshold-mode"]')).toHaveText('Toleranz-Modus')
  await expect(page.locator('#settings-threshold-label')).toHaveText('Toleranz (Yards)')
  const text = await page.locator('.unit-view').innerText()
  expect(text).not.toContain('Schwellen-Modus')
  expect(text).not.toContain('Schwelle')
})

test('English settings terminology is consistent', async ({ page }) => {
  await pinBrowserLanguage(page, 'en-US')
  await openSettingsInEnglish(page)
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')

  const row = page.locator('#settings-row-unit')
  await expect(row.locator('.settings-row-label')).toHaveText('Unit and tolerance')
  await expect(row.locator('.settings-row-summary')).toContainText('Tolerance')
  await expect(row).not.toContainText('Threshold')

  await openUnit(page)
  await expect(page.locator('.settings-header h1')).toHaveText('Unit and tolerance')
  await expect(page.locator('label[for="settings-threshold-mode"]')).toHaveText('Tolerance mode')
  await expect(page.locator('#settings-threshold-label')).toHaveText('Tolerance (Yards)')
  const text = await page.locator('.unit-view').innerText()
  expect(text).not.toContain('Threshold mode')
  expect(text).not.toContain('Threshold')
})

test('invalid threshold shows English errors in the German UI', async ({ page }) => {
  await openSettings(page)
  await openUnit(page)

  const input = page.locator('#settings-threshold')
  const error = page.locator('#settings-threshold-error')
  const label = page.locator('#settings-threshold-label')

  await input.fill('0')
  await expect(error).toBeVisible({ timeout: 5000 })
  await expect(error).toHaveText('The tolerance must be greater than 0.')
  await expect(label).toHaveText('Toleranz (Yards)')
  await expect(input).toHaveAttribute('aria-invalid', 'true')
  await expect(input).toBeFocused()
  expect(await error.textContent()).not.toMatch(/muss|größer|ganze Zahl|ungültig/i)

  await input.fill('7.5')
  await expect(error).toHaveText('The absolute tolerance must be a whole number.')
  await expect(label).toHaveText('Toleranz (Yards)')
  await expect(input).toHaveAttribute('aria-invalid', 'true')
  await expect(input).toBeFocused()
  expect(await error.textContent()).not.toMatch(/muss|größer|ganze Zahl|ungültig/i)
})

test('German sync copy avoids jargon', async ({ page }) => {
  await seedUnconfiguredSync(page)
  await openSettings(page)
  await openSync(page)

  const disclosure = page.locator('#sync-advanced-toggle')
  await expect(disclosure).toHaveText('Erweitert')
  await expandSyncAdvanced(page)
  await page.check('#settings-sync-enabled')

  // First synced on without a configured URL: the neutral unknown status.
  const status = page.locator('#auth-mode-status')
  await expect(status).toBeVisible()
  await expect(status).toHaveText(
    'Noch unbekannt, ob dieser Server Konten nutzt – das wird beim Verbinden geprüft.'
  )

  // Typing a server URL discovers the mocked single mode.
  await page.fill('#settings-server', 'https://sync.example.test')
  await expect(page.locator('#settings-sync-secret')).toBeVisible({ timeout: 5000 })
  await expect(page.locator('label[for="settings-sync-secret"]')).toHaveText(
    'Server-Geheimnis (Shared Secret)'
  )
  await expect(page.locator('#settings-sync-secret')).toHaveAttribute(
    'placeholder',
    'Geheimnis aus der Server-Konfiguration'
  )
  await expect(page.locator('#settings-storage-mode option[value="minimal-local"]')).toHaveText(
    'Minimal lokal (alte synchronisierte Sessions entfernen)'
  )

  // The disclosure label and step labels from Change 3 stay unchanged.
  await expect(disclosure).toHaveText('Erweitert')
  await expect(page.locator('#sync-step-server .sync-step-label')).toHaveText('1 · Server')
  await expect(page.locator('#sync-step-credentials .sync-step-label')).toHaveText('2 · Zugang')
  await expect(page.locator('#sync-step-actions .sync-step-label')).toHaveText('3 · Verbinden')

  const text = await page.locator('.sync-view').innerText()
  expect(text).not.toContain('Anmeldeart')
  expect(text).not.toContain('Bearer-Secret')
  expect(text).not.toMatch(/synced/)
})

test('English sync copy avoids jargon', async ({ page }) => {
  await pinBrowserLanguage(page, 'en-US')
  await seedUnconfiguredSync(page)
  await openSettingsInEnglish(page)
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await openSync(page)

  const disclosure = page.locator('#sync-advanced-toggle')
  await expect(disclosure).toHaveText('Advanced')
  await expandSyncAdvanced(page)
  await page.check('#settings-sync-enabled')

  const status = page.locator('#auth-mode-status')
  await expect(status).toBeVisible()
  await expect(status).toHaveText(
    'Not known yet whether this server uses accounts – it is checked on connect.'
  )

  await page.fill('#settings-server', 'https://sync.example.test')
  await expect(page.locator('#settings-sync-secret')).toBeVisible({ timeout: 5000 })
  await expect(page.locator('label[for="settings-sync-secret"]')).toHaveText(
    'Server secret (shared secret)'
  )
  await expect(page.locator('#settings-sync-secret')).toHaveAttribute(
    'placeholder',
    'Secret from the server configuration'
  )
  await expect(page.locator('#settings-storage-mode option[value="minimal-local"]')).toHaveText(
    'Minimal local (remove old synchronized sessions)'
  )

  await expect(disclosure).toHaveText('Advanced')
  await expect(page.locator('#sync-step-server .sync-step-label')).toHaveText('1 · Server')
  await expect(page.locator('#sync-step-credentials .sync-step-label')).toHaveText('2 · Access')
  await expect(page.locator('#sync-step-actions .sync-step-label')).toHaveText('3 · Connect')

  const text = await page.locator('.sync-view').innerText()
  expect(text).not.toMatch(/sign-in method/i)
  expect(text).not.toMatch(/bearer secret/i)
  expect(text).not.toMatch(/old synced sessions/i)
})

test('speech model rows show endonyms without locale codes', async ({ page }) => {
  const assertEndonymRows = async () => {
    await expect(page.locator('.voice-model-row')).toHaveCount(2)
    await expect(
      page.locator(`[data-voice-model="${VOICE_MODEL_KEYS.de}"] .voice-model-name`)
    ).toHaveText('Deutsch')
    await expect(
      page.locator(`[data-voice-model="${VOICE_MODEL_KEYS.en}"] .voice-model-name`)
    ).toHaveText('English')
    await expect(page.locator('.voice-model-code')).toHaveCount(0)
    for (const key of [VOICE_MODEL_KEYS.de, VOICE_MODEL_KEYS.en]) {
      const name = await page
        .locator(`[data-voice-model="${key}"] .voice-model-name`)
        .textContent()
      expect(name).not.toMatch(/\b(DE|EN|de|en)\b/)
    }
  }

  await openSettings(page)
  await openVoice(page)
  await assertEndonymRows()

  // Switch to English through the settings language selector; the endonyms
  // stay the same and still carry no locale code.
  await openUnit(page)
  await page.selectOption('#settings-language', 'en')
  await expect(page.locator('.settings-header h1')).toHaveText('Unit and tolerance')
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await openVoice(page)
  await assertEndonymRows()
})
