import { test, expect } from './helpers/lang.js'
import { installVoiceMocks, openSettings, addClub, enableVoice, startSession } from './helpers/voiceMocks.js'

test('hands-free listening starts automatically when voice is enabled', async ({ page }) => {
  await installVoiceMocks(page, ['dreiundsiebzig'])
  await openSettings(page)
  await addClub(page)
  await enableVoice(page)

  // Session start lands directly in awaiting-result – no "Eingeben" click.
  await startSession(page)

  // Auto-listen: the hands-free status appears without any further click.
  await expect(page.locator('.voice-status')).toContainText('Hört zu')
})

test('no listening status when voice is disabled', async ({ page }) => {
  await installVoiceMocks(page)
  await openSettings(page)
  await addClub(page)

  // Voice stays disabled (default) – the session still starts into awaiting-result.
  await startSession(page)

  await expect(page.locator('.numpad')).toBeVisible()
  await expect(page.locator('.voice-status', { hasText: 'Hört zu' })).toHaveCount(0)
})
