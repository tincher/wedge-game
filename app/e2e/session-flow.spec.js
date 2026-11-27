import { test, expect } from '@playwright/test'
import { installVoiceMocks, openSettings, addClub, startSession } from './helpers/voiceMocks.js'

// Hinweis: „Rückgängig“ (#undo-shot) wird nur im transienten announcing-State
// gerendert und ist im Hands-Free-Flow nicht erreichbar (Session-Start und
// Bestätigen transitionieren direkt nach awaiting-result). Shots lassen sich
// erst in der Stats-Ansicht korrigieren/löschen – dort separat abgedeckt.
test('full session flow: setup, shots, end, stats', async ({ page }) => {
  // TTS mock: session start and every confirm announce a target – without the
  // mock every step would hang on the 3.5 s watchdog.
  await installVoiceMocks(page)
  await openSettings(page)
  await addClub(page)

  // Hands-free: session start lands directly in awaiting-result (numpad),
  // no "Eingeben" click needed.
  await startSession(page)

  // Shot 1: numpad → Weiter (lands in confirming-countdown) → Bestätigen
  await page.click('.numpad-key[data-key="8"]')
  await page.click('.numpad-key[data-key="0"]')
  await page.click('text=Weiter')
  await expect(page.locator('.confirm-value')).toContainText('80')
  await page.click('#confirm-shot')
  await expect(page.locator('.session-meta').nth(1)).toContainText('1 Schläge')

  // Shot 2
  await page.click('.numpad-key[data-key="7"]')
  await page.click('.numpad-key[data-key="5"]')
  await page.click('text=Weiter')
  await expect(page.locator('.confirm-value')).toContainText('75')
  await page.click('#confirm-shot')
  await expect(page.locator('.session-meta').nth(1)).toContainText('2 Schläge')

  // End session
  await page.click('text=Beenden')

  // Stats view should show both shots
  await expect(page.locator('h1')).toHaveText('Session-Zusammenfassung')
  await expect(page.locator('.stat-value').first()).toHaveText('2')
})

test('empty session shows hint instead of metrics', async ({ page }) => {
  await installVoiceMocks(page)
  await openSettings(page)
  await addClub(page)

  await startSession(page)

  // "Beenden" is available directly in awaiting-result (no shot entered).
  await page.click('text=Beenden')

  await expect(page.locator('.empty-session')).toContainText('Keine Schläge aufgezeichnet')
})
