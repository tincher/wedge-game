import { test, expect } from '@playwright/test'

test('pre-fills actual distance with target and lets user type directly', async ({ page }) => {
  await page.goto('/')

  // Add a club
  await page.click('text=Einstellungen')
  await page.fill('#club-name', 'SW')
  await page.fill('#club-min', '60')
  await page.fill('#club-max', '110')
  await page.click('#save-club')
  await expect(page.locator('.club-list li')).toHaveCount(1)

  // Go back and start session
  await page.click('text=Zurück')
  await page.click('text=Session starten')

  // Read the displayed target distance
  const targetText = await page.locator('.target-value').textContent()
  const targetDistance = Number(targetText.replace(/\D/g, ''))
  expect(targetDistance).toBeGreaterThanOrEqual(60)
  expect(targetDistance).toBeLessThanOrEqual(110)

  // Enter input mode
  await page.click('text=Eingeben')

  // Input should be pre-filled with the target distance
  const inputText = await page.locator('.input-display').textContent()
  expect(Number(inputText.replace(/\D/g, ''))).toBe(targetDistance)

  // Pressing a number replaces the pre-filled value
  await page.click('.numpad-key[data-key="8"]')
  await page.click('.numpad-key[data-key="0"]')
  const typedText = await page.locator('.input-display').textContent()
  expect(Number(typedText.replace(/\D/g, ''))).toBe(80)

  // ± buttons work from the current value
  await page.click('text=+5')
  const adjustedText = await page.locator('.input-display').textContent()
  expect(Number(adjustedText.replace(/\D/g, ''))).toBe(85)
})
