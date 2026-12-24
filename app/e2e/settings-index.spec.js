import { test, expect } from './helpers/lang.js'
import { installVoiceMocks, startSession } from './helpers/voiceMocks.js'
import { openSettings, openUnit, openSync, openVoice, addClub, readSettings, writeSettings } from './helpers/settings.js'
import { mockAuthMode } from './helpers/accountMocks.js'

// Saving sync with the switch on probes the public auth mode (single here);
// answer it so no request leaves the browser.
test.beforeEach(async ({ page }) => {
  await mockAuthMode(page)
})

// The settings index is the phone entry point: assert it at iPhone width.
test.use({ viewport: { width: 390, height: 844 } })

test('index shows the five groups with summary and chevron, no save button', async ({ page }) => {
  await openSettings(page)

  const rows = [
    ['#settings-row-clubs', 'Schläger'],
    ['#settings-row-unit', 'Einheit und Toleranz'],
    ['#settings-row-voice', 'Spracheingabe'],
    ['#settings-row-data', 'Daten'],
    ['#settings-row-sync', 'Sync'],
  ]

  await expect(page.locator('.settings-row')).toHaveCount(rows.length)
  for (const [id, label] of rows) {
    const row = page.locator(id)
    await expect(row).toBeVisible()
    await expect(row.locator('.settings-row-label')).toHaveText(label)
    // Every group answers "where am I / what is set?" without opening it.
    await expect(row.locator('.settings-row-summary')).not.toBeEmpty()
    await expect(row.locator('.settings-row-chevron')).toBeVisible()
  }

  // The index is a navigation screen: there is no save button.
  await expect(page.locator('.settings-index-view button', { hasText: 'Speichern' })).toHaveCount(0)
  // Reserved slot for build stamp / future footer content.
  await expect(page.locator('#settings-footer')).toBeAttached()
})

test('each group row opens its own sub-screen and back returns to the index', async ({ page }) => {
  await openSettings(page)

  const screens = [
    ['#settings-row-clubs', '.bag-view', 'Schläger'],
    ['#settings-row-unit', '.unit-view', 'Einheit und Toleranz'],
    ['#settings-row-voice', '.voice-view', 'Spracheingabe'],
    ['#settings-row-data', '.data-view', 'Daten'],
    ['#settings-row-sync', '.sync-view', 'Sync'],
  ]

  for (const [rowId, viewClass, heading] of screens) {
    await page.click(rowId)
    await expect(page.locator(viewClass)).toBeVisible()
    await expect(page.locator('.settings-header h1')).toHaveText(heading)
    // A sub-screen always returns to the index, never straight to the setup.
    await page.click('#config-back')
    await expect(page.locator('.settings-index-view')).toBeVisible()
  }
})

test('the bag summary updates after adding a club', async ({ page }) => {
  await openSettings(page)
  await expect(page.locator('#settings-row-clubs .settings-row-summary')).toHaveText('Noch keine')

  await addClub(page, { name: 'SW', min: '60', max: '110' })
  await expect(page.locator('#settings-row-clubs')).not.toBeVisible()
  await page.click('#config-back')

  const summary = page.locator('#settings-row-clubs .settings-row-summary')
  await expect(summary).toContainText('1')
  await expect(summary).toContainText('60–110 yd')
})

test('back from the index returns to the setup view it was opened from', async ({ page }) => {
  await openSettings(page)
  await page.click('#config-back')

  await expect(page.locator('.setup-view')).toBeVisible()
  await expect(page.locator('h1')).toHaveText('Neue Session')
})

test('back from the index returns to the stats view it was opened from', async ({ page }) => {
  await installVoiceMocks(page)
  await openSettings(page)
  await addClub(page, { name: 'SW', min: '60', max: '110' })
  await startSession(page)
  await page.click('text=Beenden')
  await expect(page.locator('.stats-view')).toBeVisible()

  await page.click('#open-config')
  await expect(page.locator('.settings-index-view')).toBeVisible()
  await page.click('#config-back')

  await expect(page.locator('.stats-view')).toBeVisible()
  await expect(page.locator('h1')).toHaveText('Session-Zusammenfassung')
})

test('unit and threshold autosave and report Gespeichert in a polite live region', async ({ page }) => {
  await openSettings(page)
  await openUnit(page)

  const saved = page.locator('#unit-saved')
  await expect(saved).toHaveAttribute('aria-live', 'polite')
  await expect(saved).toHaveText('')

  await page.selectOption('#settings-unit', 'm')
  await expect(saved).toHaveText('Gespeichert', { timeout: 5000 })
  await expect.poll(() => readSettings(page).then((s) => s.unit)).toBe('m')

  await page.fill('#settings-threshold', '7')
  await expect(saved).toHaveText('Gespeichert', { timeout: 5000 })
  await expect.poll(() => readSettings(page).then((s) => s.threshold)).toBe(7)

  // The index shows the saved change after navigating back.
  await page.click('#config-back')
  const unitSummary = page.locator('#settings-row-unit .settings-row-summary')
  await expect(unitSummary).toContainText('Meter')
  await expect(unitSummary).toContainText('7 m')
})

test('an invalid threshold keeps the input, shows an English error and never persists', async ({ page }) => {
  await openSettings(page)
  await openUnit(page)
  const input = page.locator('#settings-threshold')
  const error = page.locator('#settings-threshold-error')
  const label = page.locator('#settings-threshold-label')
  await expect(label).toHaveText('Toleranz (Yards)')

  // Empty value: the error appears after the debounce, the input keeps "".
  await input.fill('')
  await expect(error).toBeVisible({ timeout: 5000 })
  await expect(error).toHaveText('The tolerance must be greater than 0.')
  await expect(error).toContainText('greater than 0')
  await expect(input).toHaveAttribute('aria-invalid', 'true')
  await expect(input).toHaveValue('')
  await expect(input).toBeFocused()
  await expect(label).toHaveText('Toleranz (Yards)')

  // Zero is not a threshold either.
  await input.fill('0')
  await expect(error).toBeVisible()
  await expect(error).toHaveText('The tolerance must be greater than 0.')
  await expect(input).toHaveAttribute('aria-invalid', 'true')
  await expect(input).toHaveValue('0')
  await expect(input).toBeFocused()
  await expect(label).toHaveText('Toleranz (Yards)')

  // Absolute thresholds are whole distances.
  await input.fill('7.5')
  await expect(error).toHaveText('The absolute tolerance must be a whole number.')
  await expect(error).toContainText('whole number')
  await expect(input).toHaveAttribute('aria-invalid', 'true')
  await expect(input).toHaveValue('7.5')
  await expect(input).toBeFocused()
  await expect(label).toHaveText('Toleranz (Yards)')

  // Nothing invalid reached the store.
  const settings = await readSettings(page)
  expect(settings.threshold).toBe(5)
  expect(settings.thresholdMode).toBe('absolute')
})

test('a decimal threshold is valid in percent mode and clears the error', async ({ page }) => {
  await openSettings(page)
  await openUnit(page)

  await page.selectOption('#settings-threshold-mode', 'percent')
  await page.fill('#settings-threshold', '7.5')

  await expect(page.locator('#settings-threshold-error')).toBeHidden()
  await expect(page.locator('#settings-threshold')).not.toHaveAttribute('aria-invalid', 'true')
  await expect(page.locator('#unit-saved')).toHaveText('Gespeichert', { timeout: 5000 })
  await expect.poll(() => readSettings(page).then((s) => s.threshold)).toBe(7.5)
  await expect.poll(() => readSettings(page).then((s) => s.thresholdMode)).toBe('percent')
})

test('the threshold is entered in the display unit and keeps its value when the unit changes', async ({ page }) => {
  await openSettings(page)
  await openUnit(page)

  const input = page.locator('#settings-threshold')
  await expect(page.locator('#settings-threshold-label')).toHaveText('Toleranz (Yards)')
  await expect(page.locator('#settings-threshold-hint')).toContainText('Yards')
  // The hint explains the hit term in one sentence (a session capability,
  // shown where the default is configured).
  await expect(page.locator('#settings-threshold-hint')).toContainText(
    'Ein Schlag zählt als Treffer, wenn seine Abweichung höchstens der Toleranz entspricht.'
  )
  // No second stored unit next to the display unit.
  await expect(page.locator('#settings-threshold-converted')).toHaveCount(0)

  await input.fill('7')
  await expect(page.locator('#unit-saved')).toHaveText('Gespeichert', { timeout: 5000 })
  await expect.poll(() => readSettings(page).then((s) => s.threshold)).toBe(7)
  await expect.poll(() => readSettings(page).then((s) => s.thresholdUnit)).toBe('yd')

  // Switching the display unit keeps the number and only moves the unit.
  await page.selectOption('#settings-unit', 'm')
  await expect.poll(() => readSettings(page).then((s) => s.unit)).toBe('m')
  await expect.poll(() => readSettings(page).then((s) => s.thresholdUnit)).toBe('m')
  await expect(input).toHaveValue('7')
  await expect(page.locator('#settings-threshold-label')).toHaveText('Toleranz (Meter)')
  const settings = await readSettings(page)
  expect(settings.threshold).toBe(7)

  await page.selectOption('#settings-threshold-mode', 'percent')
  await expect(page.locator('#settings-threshold-label')).toHaveText('Toleranz (%)')
})

test('a legacy metre threshold moves to the display unit without converting the value', async ({ page }) => {
  // An existing install still stores the threshold in metres while the display
  // unit is yards. The next boot has to align the unit, not rewrite the number.
  await page.goto('/')
  await writeSettings(page, {
    unit: 'yd',
    thresholdMode: 'absolute',
    threshold: 5,
    thresholdUnit: 'm',
  })

  await openSettings(page)
  await openUnit(page)
  await expect(page.locator('#settings-threshold-label')).toHaveText('Toleranz (Yards)')
  await expect(page.locator('#settings-threshold')).toHaveValue('5')
  await expect.poll(() => readSettings(page).then((s) => s.thresholdUnit)).toBe('yd')

  const settings = await readSettings(page)
  expect(settings.threshold).toBe(5)
})

test('navigation puts the focus on the new heading', async ({ page }) => {
  await openSettings(page)
  expect(await page.evaluate(() => document.activeElement?.tagName)).toBe('H1')
  expect(await page.evaluate(() => document.activeElement?.textContent)).toBe('Einstellungen')

  await page.click('#settings-row-unit')
  await expect(page.locator('.unit-view')).toBeVisible()
  expect(await page.evaluate(() => document.activeElement?.textContent)).toBe('Einheit und Toleranz')

  await page.click('#config-back')
  await expect(page.locator('.settings-index-view')).toBeVisible()
  expect(await page.evaluate(() => document.activeElement?.textContent)).toBe('Einstellungen')
})

test('the header keeps one height and a centred title on every settings screen', async ({ page }) => {
  await openSettings(page)

  async function assertHeader() {
    const header = await page.locator('.settings-header').boundingBox()
    // 44 px control + 12 px padding + 1 px border, never a two-line label.
    expect(header.height).toBeGreaterThanOrEqual(56)
    expect(header.height).toBeLessThanOrEqual(58)

    const title = await page.locator('.settings-header h1').boundingBox()
    // Viewport centre of 390 px is 195; the title must be centred there.
    expect(Math.abs(title.x + title.width / 2 - 195)).toBeLessThanOrEqual(1)

    const back = await page.locator('#config-back').boundingBox()
    expect(back.width).toBeGreaterThanOrEqual(44)
    expect(back.height).toBe(44)
  }

  await assertHeader()

  const screens = [
    ['#settings-row-clubs', '.bag-view'],
    ['#settings-row-unit', '.unit-view'],
    ['#settings-row-voice', '.voice-view'],
    ['#settings-row-data', '.data-view'],
    ['#settings-row-sync', '.sync-view'],
  ]
  for (const [rowId, viewClass] of screens) {
    await page.click(rowId)
    await expect(page.locator(viewClass)).toBeVisible()
    await assertHeader()
    await page.click('#config-back')
    await expect(page.locator('.settings-index-view')).toBeVisible()
  }
})

test('voice and sync switches are 44 px rows that expose role=switch', async ({ page }) => {
  await openSettings(page)
  await openVoice(page)

  const voiceRow = page.locator('label.toggle-row', { hasText: 'Spracheingabe' })
  expect((await voiceRow.boundingBox()).height).toBeGreaterThanOrEqual(44)
  const voiceSwitch = page.getByRole('switch', { name: 'Spracheingabe' })
  await expect(voiceSwitch).toHaveAttribute('aria-checked', 'false')
  await voiceSwitch.click()
  await expect(voiceSwitch).toHaveAttribute('aria-checked', 'true')
  await expect.poll(() => readSettings(page).then((settings) => settings.voiceEnabled)).toBe(true)

  await openSync(page)
  const syncRow = page.locator('label.toggle-row', { hasText: 'Sync aktivieren' })
  expect((await syncRow.boundingBox()).height).toBeGreaterThanOrEqual(44)
  const syncSwitch = page.getByRole('switch', { name: 'Sync aktivieren' })
  await expect(syncSwitch).toHaveAttribute('aria-checked', 'false')
  await syncSwitch.click()
  await expect(syncSwitch).toHaveAttribute('aria-checked', 'true')
  // The switch alone still never persists; only "Speichern" writes sync.
  expect(await readSettings(page).then((settings) => settings.syncEnabled)).toBe(false)
})

test('sync stays an explicit save: dirty marker, saved confirmation and stored summary', async ({ page }) => {
  await openSettings(page)
  await openSync(page)

  // Both feedback lines are polite live regions.
  const saved = page.locator('#sync-saved')
  await expect(saved).toHaveAttribute('role', 'status')
  await expect(saved).toHaveAttribute('aria-live', 'polite')
  await expect(saved).toHaveText('')
  await expect(page.locator('#sync-test-result')).toHaveAttribute('role', 'status')
  await expect(page.locator('#sync-test-result')).toHaveAttribute('aria-live', 'polite')

  // Clean: no sticky bar and no visible save button cover content.
  await expect(page.locator('#save-sync')).toBeHidden()
  expect(
    await page.locator('#sync-save-bar').evaluate((el) => getComputedStyle(el).position)
  ).not.toBe('sticky')

  // Toggling alone changes nothing in the store, but is marked as unsaved.
  await page.check('#settings-sync-enabled')
  await expect(saved).toHaveText('Ungespeicherte Änderungen')
  expect(await readSettings(page).then((settings) => settings.syncEnabled)).toBe(false)

  // The save action is inside the first viewport and thumb-sized.
  const saveBox = await page.locator('#save-sync').boundingBox()
  expect(saveBox).not.toBeNull()
  expect(saveBox.y + saveBox.height).toBeLessThanOrEqual(844)
  expect(saveBox.height).toBeGreaterThanOrEqual(44)

  // The index keeps naming the stored state and flags the differing draft.
  await page.click('#config-back')
  const syncRow = page.locator('#settings-row-sync')
  await expect(syncRow.locator('.settings-row-summary')).toHaveText('Aus')
  await expect(syncRow.locator('.settings-row-unsaved')).toHaveText('Ungespeicherte Änderung')

  // Re-entering restores the draft; saving confirms in place and keeps focus.
  await page.click('#settings-row-sync')
  await expect(page.locator('#settings-sync-enabled')).toBeChecked()
  await page.click('#save-sync')
  await expect(saved).toHaveText('Gespeichert')
  await expect.poll(() => readSettings(page).then((settings) => settings.syncEnabled)).toBe(true)
  expect(await page.evaluate(() => document.activeElement?.id)).toBe('sync-saved')

  // The index now reports the saved state and the marker is gone.
  await page.click('#config-back')
  await expect(page.locator('#settings-row-sync .settings-row-summary')).toHaveText('An')
  await expect(page.locator('.settings-row-unsaved')).toHaveCount(0)
})
