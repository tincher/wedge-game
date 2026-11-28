import { test, expect } from '@playwright/test'

// The stamp is baked in at build time: short git HEAD + UTC build time
// (vite define __WEDGE_BUILD__, see src/buildInfo.js).
const STAMP_PATTERN = /^Build: [0-9a-f]{7,40} \d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/

test('settings footer shows which build is running', async ({ page }) => {
  const consoleLines = []
  page.on('console', (message) => consoleLines.push(message.text()))

  await page.goto('/')
  await page.click('text=Einstellungen')

  const stamp = page.locator('#build-stamp')
  await expect(stamp).toBeVisible()
  await expect(stamp).toHaveText(STAMP_PATTERN)

  // The same stamp is logged once on init, so a remote console can tell the
  // deployed build without opening the settings view.
  await expect
    .poll(() => consoleLines.filter((line) => line.startsWith('[wedge] build ')).length)
    .toBe(1)
  expect(consoleLines.find((line) => line.startsWith('[wedge] build '))).toMatch(
    /\[wedge\] build [0-9a-f]{7,40} \d{4}-\d{2}-\d{2}T/
  )
})
