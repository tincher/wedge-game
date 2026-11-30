import { test, expect } from './helpers/lang.js'
import { installVoiceMocks, openSettings, addClub, startSession } from './helpers/voiceMocks.js'

test('pre-fills actual distance with target and lets user type directly', async ({ page }) => {
  // TTS mock so the target announcement at session start does not delay the flow.
  await installVoiceMocks(page)
  await openSettings(page)
  await addClub(page)

  // Read the displayed target distance in the announcing state… but hands-free
  // start goes straight to awaiting-result, where the input display is
  // pre-filled with the target.
  await startSession(page)

  // Input is pre-filled with the target distance (club range 60–110). The
  // target has its own permanent line above the number.
  const targetLine = (await page.locator('.target-line').textContent()).replace(/\s+/g, ' ').trim()
  expect(targetLine).toMatch(/^Ziel \d+ yd$/)
  await expect(page.locator('.display-label')).toHaveText('Ist')

  const inputText = await page.locator('.input-display').textContent()
  const targetDistance = Number(inputText.replace(/\D/g, ''))
  expect(targetDistance).toBeGreaterThanOrEqual(60)
  expect(targetDistance).toBeLessThanOrEqual(110)

  // Pressing a number replaces the pre-filled value
  await page.click('.numpad-key[data-key="8"]')
  await page.click('.numpad-key[data-key="0"]')
  const typedText = await page.locator('.input-display').textContent()
  expect(Number(typedText.replace(/\D/g, ''))).toBe(80)
  // …and never the target line.
  await expect(page.locator('.target-line')).toHaveText(targetLine)

  // ± buttons work from the current value
  await page.click('text=+5')
  const adjustedText = await page.locator('.input-display').textContent()
  expect(Number(adjustedText.replace(/\D/g, ''))).toBe(85)
})

test('C clears only the actual input and keeps the target', async ({ page }) => {
  await installVoiceMocks(page)
  await openSettings(page)
  await addClub(page)
  await startSession(page)

  const targetLine = (await page.locator('.target-line').textContent()).replace(/\s+/g, ' ').trim()

  await page.click('.numpad-key[data-key="1"]')
  await page.click('.numpad-key[data-key="8"]')
  await page.click('.numpad-key[data-key="clear"]')

  await expect(page.locator('.input-display')).toContainText('0')
  await expect(page.locator('#submit-input')).toBeDisabled()
  await expect(page.locator('.target-line')).toHaveText(targetLine)
})
