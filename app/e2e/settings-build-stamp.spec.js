import { test, expect } from './helpers/lang.js'
import { openSettings } from './helpers/settings.js'

// The stamp is baked in at build time: short git HEAD + UTC build time to the
// minute (vite define __WEDGE_BUILD__, see src/buildInfo.js).
const STAMP_PATTERN = /^Build: [0-9a-f]{7,40} \d{4}-\d{2}-\d{2}T\d{2}:\d{2}Z$/

test.use({ viewport: { width: 390, height: 844 } })

test('settings footer shows which build is running', async ({ page }) => {
  const consoleLines = []
  page.on('console', (message) => consoleLines.push(message.text()))

  await openSettings(page)

  // The stamp lives in the index footer: quiet, but visible without scrolling.
  const stamp = page.locator('#build-stamp')
  await expect(stamp).toBeVisible()
  await expect(stamp).toHaveText(STAMP_PATTERN)
  await expect(page.locator('#settings-footer')).toContainText('Build:')
  // Quiet must not mean unreadable: 12 px is the floor (below is tiny text).
  const fontSize = await stamp.evaluate((el) => parseFloat(getComputedStyle(el).fontSize))
  expect(fontSize).toBeGreaterThanOrEqual(12)

  // The same stamp is logged once on init, so a remote console can tell the
  // deployed build without opening the settings view.
  await expect
    .poll(() => consoleLines.filter((line) => line.startsWith('[wedge] build ')).length)
    .toBe(1)
  expect(consoleLines.find((line) => line.startsWith('[wedge] build '))).toMatch(
    /^\[wedge\] build [0-9a-f]{7,40} \d{4}-\d{2}-\d{2}T\d{2}:\d{2}Z$/
  )
})
