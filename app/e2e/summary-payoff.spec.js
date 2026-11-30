import { test, expect } from './helpers/lang.js'
import { installVoiceMocks, startSession } from './helpers/voiceMocks.js'
import { openSettings, addClub, readStore } from './helpers/settings.js'
import { seedSecurityData } from './helpers/securityData.js'

// The summary is the phone surface for honest numbers: this spec proves the
// display conversion (stored meters, shown yards), the exact per-shot verdict,
// the safe delete path with undo, the editor inside the design system and the
// narrow/200 % layout.
test.use({ viewport: { width: 390, height: 844 } })

const NOW = '2026-11-28T10:00:00.000Z'

function makeClub({ id = 'club-1', name = 'SW' } = {}) {
  return { id, name, minDistance: 60, maxDistance: 110, unit: 'yd', syncStatus: 'pending' }
}

function makeSession(id, overrides = {}) {
  return {
    id,
    clubId: 'club-1',
    clubName: 'SW',
    mode: 'carry',
    rangeMin: 60,
    rangeMax: 110,
    unit: 'yd',
    toleranceMode: 'absolute',
    tolerance: 5,
    toleranceUnit: 'm',
    startedAt: NOW,
    endedAt: NOW,
    syncStatus: 'pending',
    ...overrides,
  }
}

function makeShot(id, sessionId, overrides = {}) {
  return {
    id,
    sessionId,
    clubId: 'club-1',
    clubName: 'SW',
    targetDistance: 80,
    actualDistance: 76,
    unit: 'yd',
    mode: 'carry',
    createdAt: NOW,
    syncStatus: 'synced',
    ...overrides,
  }
}

/** Loads the app once (so the database exists), seeds, then opens the summary. */
async function loadAndSeed(page, { sessions, shots, clubs = [makeClub()] }) {
  await page.goto('/')
  await expect(page.locator('#start-session')).toBeVisible()
  await seedSecurityData(page, { clubs, sessions, shots })
  await page.goto(`/#/statistik/${sessions[0].id}`)
  await expect(page.locator('.stats-view')).toBeVisible()
}

/** Leaves the summary for the unit screen, switches, and returns. */
async function switchDisplayUnit(page, unit) {
  await page.click('#open-config')
  await expect(page.locator('.settings-index-view')).toBeVisible()
  await page.click('#settings-row-unit')
  await expect(page.locator('.unit-view')).toBeVisible()
  await page.selectOption('#settings-unit', unit)
  await expect(page.locator('#unit-saved')).toHaveText('Gespeichert', { timeout: 5000 })
  await page.click('#config-back')
  await expect(page.locator('.settings-index-view')).toBeVisible()
  await page.click('#config-back')
  await expect(page.locator('.stats-view')).toBeVisible()
}

/** Clicks the pre-filled target as the actual value and confirms it. */
async function confirmPrefilledShot(page) {
  await page.click('#submit-input')
  await expect(page.locator('.confirm-value')).toBeVisible()
  await page.click('#confirm-shot')
  await expect(page.locator('.numpad')).toBeVisible({ timeout: 5000 })
}

test.beforeEach(async ({ page }) => {
  await installVoiceMocks(page)
})

test('shows a session stored in meters in yards and back in meters', async ({ page }) => {
  const session = makeSession('session-m', { unit: 'm', tolerance: 5, toleranceUnit: 'm' })
  const shot = makeShot('shot-1', session.id, {
    unit: 'm',
    targetDistance: 60,
    actualDistance: 70,
  })

  await loadAndSeed(page, { sessions: [session], shots: [shot] })

  const row = page.locator('.shot-row').first()
  await expect(row.locator('.shot-target .distance')).toHaveText('66 yd')
  await expect(row.locator('.shot-actual .distance')).toHaveText('77 yd')
  await expect(page.locator('.session-tolerance')).toHaveText('Toleranz: ±5 m · 5,5 yd')
  await expect(page.locator('.stats-unit')).toHaveText('Entfernungen in Yards')
  // The stored magnitudes are never printed with the foreign unit.
  await expect(page.locator('.stats-view')).not.toContainText('60 yd')
  await expect(page.locator('.stats-view')).not.toContainText('70 yd')

  await switchDisplayUnit(page, 'm')

  await expect(row.locator('.shot-target .distance')).toHaveText('60 m')
  await expect(row.locator('.shot-actual .distance')).toHaveText('70 m')
  await expect(page.locator('.session-tolerance')).toHaveText('Toleranz: ±5 m')
  await expect(page.locator('.stats-unit')).toHaveText('Entfernungen in Metern')
})

test('decides the verdict exactly at the rounded 5 m threshold', async ({ page }) => {
  const session = makeSession('session-edge', { unit: 'yd', tolerance: 5, toleranceUnit: 'm' })
  const shots = [
    // 5.4 yd and 5.6 yd off a 59.7 yd target: both actual values show 65 yd.
    makeShot('shot-inside', session.id, { targetDistance: 59.7, actualDistance: 65.1 }),
    makeShot('shot-outside', session.id, { targetDistance: 59.7, actualDistance: 65.3 }),
  ]

  await loadAndSeed(page, { sessions: [session], shots })

  const inside = page.locator('.shot-row[data-shot-id="shot-inside"]')
  const outside = page.locator('.shot-row[data-shot-id="shot-outside"]')

  await expect(inside.locator('.shot-target .distance')).toHaveText('60 yd')
  await expect(inside.locator('.shot-actual .distance')).toHaveText('65 yd')
  await expect(outside.locator('.shot-actual .distance')).toHaveText('65 yd')

  await expect(inside.locator('.verdict-mark')).toHaveText('✓')
  await expect(inside.locator('.verdict-mark')).toHaveClass(/is-within/)
  await expect(inside.locator('.verdict-text')).toHaveText('5 yd zu weit')
  await expect(inside.locator('.sr-only')).toHaveText('Innerhalb der Schwelle')

  await expect(outside.locator('.verdict-mark')).toHaveText('×')
  await expect(outside.locator('.verdict-mark')).toHaveClass(/is-outside/)
  await expect(outside.locator('.verdict-text')).toHaveText('5 yd zu weit')
  await expect(outside.locator('.sr-only')).toHaveText('Außerhalb der Schwelle')
})

test('keeps delete out of the resting row and restores the shot on undo', async ({ page }) => {
  const session = makeSession('session-12')
  const shots = Array.from({ length: 12 }, (_, index) =>
    makeShot(`shot-${index + 1}`, session.id)
  )

  await loadAndSeed(page, { sessions: [session], shots })

  // Every resting row has exactly one 44 px action and no delete.
  const rows = page.locator('.shot-row')
  await expect(rows).toHaveCount(12)
  await expect(page.locator('.shot-row .shot-actions button')).toHaveCount(12)
  await expect(page.locator('.shot-row [data-action="delete"]')).toHaveCount(0)
  const actionBox = await page.locator('.shot-row .shot-actions button').first().boundingBox()
  expect(actionBox.width).toBeGreaterThanOrEqual(44)
  expect(actionBox.height).toBeGreaterThanOrEqual(44)

  const cardValuesBefore = await page.locator('.stat-card .stat-value').allTextContents()

  // Delete lives in the editor of the fourth displayed row.
  const row4 = rows.nth(3)
  const fourthId = await row4.getAttribute('data-shot-id')
  await row4.locator('[data-action="edit"]').click()
  await expect(page.locator('.shot-edit-row')).toBeVisible()
  await page.locator('.shot-edit-row [data-action="delete"]').click()

  await expect(rows).toHaveCount(11)
  await expect(page.locator(`.shot-row[data-shot-id="${fourthId}"]`)).toHaveCount(0)
  await expect(page.locator('.stat-card .stat-value').first()).toHaveText('11')

  const snackbar = page.locator('.stats-view .undo-snackbar')
  await expect(snackbar).toBeVisible()
  await expect(snackbar).toHaveAttribute('role', 'status')
  await expect(snackbar).toContainText('„Schlag 4“ gelöscht.')
  const undo = snackbar.locator('#undo-delete-shot')
  await expect(undo).toHaveText('Rückgängig')
  const undoBox = await undo.boundingBox()
  expect(undoBox.height).toBeGreaterThanOrEqual(44)

  await undo.click()

  await expect(rows).toHaveCount(12)
  const restored = page.locator(`.shot-row[data-shot-id="${fourthId}"]`)
  await expect(restored).toHaveCount(1)
  await expect(page.locator('.stat-card .stat-value')).toHaveText(cardValuesBefore)
  await expect(snackbar).toHaveCount(0)
  await expect(restored.locator('[data-action="edit"]')).toBeFocused()

  // The stored record is back with its id and its sync status.
  const stored = (await readStore(page, 'shots')).find((shot) => shot.id === fourthId)
  expect(stored).toMatchObject({ id: fourthId, syncStatus: 'synced' })
})

test('opens the editor inside the design system and rejects an empty value', async ({ page }) => {
  await openSettings(page)
  await addClub(page)
  await startSession(page)
  await confirmPrefilledShot(page)
  await page.click('#end-session')
  await expect(page.locator('.stats-view')).toBeVisible()

  const row = page.locator('.shot-row').first()
  const rowHeightBefore = (await row.boundingBox()).height

  await row.locator('[data-action="edit"]').click()
  const editor = page.locator('.shot-edit-row')
  await expect(editor).toBeVisible()

  const input = editor.locator('.shot-edit-input')
  const inputBox = await input.boundingBox()
  expect(inputBox.height).toBeGreaterThanOrEqual(44)
  const inputStyle = await input.evaluate((el) => {
    const style = getComputedStyle(el)
    return { fontSize: parseFloat(style.fontSize), background: style.backgroundColor }
  })
  expect(inputStyle.fontSize).toBeGreaterThanOrEqual(16)
  expect(inputStyle.background).not.toBe('rgb(255, 255, 255)')
  await expect(editor.locator('.shot-edit-unit')).toHaveText('yd')

  // The data row keeps its height; the editor is a row of its own.
  const rowHeightOpen = (await row.boundingBox()).height
  expect(Math.abs(rowHeightOpen - rowHeightBefore)).toBeLessThanOrEqual(0.5)

  // Cancelling writes nothing and returns the focus to the row action.
  await editor.locator('.shot-edit-input').fill('99')
  await editor.locator('[data-action="cancel"]').click()
  await expect(editor).toHaveCount(0)
  await expect(row.locator('[data-action="edit"]')).toBeFocused()

  const storedBefore = await readStore(page, 'shots')
  await row.locator('[data-action="edit"]').click()
  await expect(editor).toBeVisible()
  await editor.locator('.shot-edit-input').fill('')
  await editor.locator('[data-action="save"]').click()

  await expect(editor.locator('.shot-edit-error')).toHaveText(
    'Bitte eine Distanz größer als 0 eingeben.'
  )
  await expect(editor.locator('.shot-edit-error')).toHaveAttribute('role', 'alert')
  await expect(input).toHaveAttribute('aria-invalid', 'true')
  await expect(editor).toBeVisible()
  expect(await readStore(page, 'shots')).toEqual(storedBefore)
})

test('converts a valid editor value back into the stored unit', async ({ page }) => {
  const session = makeSession('session-m', { unit: 'm', tolerance: 5, toleranceUnit: 'm' })
  const shot = makeShot('shot-1', session.id, {
    unit: 'm',
    targetDistance: 60,
    actualDistance: 65,
  })

  await loadAndSeed(page, { sessions: [session], shots: [shot] })
  await expect(page.locator('.stat-card .stat-value').nth(1)).toHaveText('100 %')
  await expect(page.locator('.shot-actual .distance')).toHaveText('71 yd')

  await page.locator('.shot-row [data-action="edit"]').click()
  const input = page.locator('.shot-edit-input')
  await input.fill('77')
  await page.locator('.shot-edit-row [data-action="save"]').click()

  await expect(page.locator('.shot-actual .distance')).toHaveText('77 yd')
  await expect(page.locator('.stat-card .stat-value').nth(1)).toHaveText('0 %')
  await expect(page.locator('.shot-row [data-action="edit"]')).toBeFocused()

  const stored = (await readStore(page, 'shots')).find((row) => row.id === 'shot-1')
  expect(stored.unit).toBe('m')
  expect(stored.actualDistance).toBeCloseTo(70.41, 1)
})

test('stays readable at 320 px and at 200 % text without horizontal scrolling', async ({
  page,
}) => {
  const session = makeSession('session-layout')
  const shots = Array.from({ length: 12 }, (_, index) =>
    makeShot(`shot-${index + 1}`, session.id, {
      targetDistance: 59.7,
      actualDistance: 65.3,
    })
  )

  await loadAndSeed(page, { sessions: [session], shots })

  await page.setViewportSize({ width: 320, height: 568 })
  await page.evaluate(() => {
    document.documentElement.style.fontSize = ''
  })

  const narrow = await page.evaluate(() => {
    const box = (selector) => document.querySelector(selector).getBoundingClientRect()
    return {
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
      targetY: box('.shot-row .shot-target').top,
      actualY: box('.shot-row .shot-actual').top,
      verdictY: box('.shot-row .shot-verdict').top,
      actionsY: box('.shot-row .shot-actions').top,
      distanceWhiteSpace: getComputedStyle(document.querySelector('.shot-row .distance'))
        .whiteSpace,
    }
  })

  expect(narrow.scrollWidth).toBe(narrow.clientWidth)
  expect(narrow.distanceWhiteSpace).toBe('nowrap')
  // Two lines: Ziel and Ist together, Ergebnis and Aktion below.
  expect(Math.abs(narrow.targetY - narrow.actualY)).toBeLessThanOrEqual(1)
  expect(narrow.verdictY).toBeGreaterThan(narrow.targetY)
  expect(Math.abs(narrow.verdictY - narrow.actionsY)).toBeLessThanOrEqual(1)

  await page.setViewportSize({ width: 390, height: 844 })
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '32px'
  })

  const large = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
    cellFontSize: parseFloat(
      getComputedStyle(document.querySelector('.shots-table .shot-target')).fontSize
    ),
    distanceWhiteSpace: getComputedStyle(document.querySelector('.shot-row .distance'))
      .whiteSpace,
  }))

  expect(large.scrollWidth).toBe(large.clientWidth)
  // 0.9375 rem of a 32 px root: text grows instead of being zoomed down.
  expect(large.cellFontSize).toBeGreaterThanOrEqual(24)
  expect(large.distanceWhiteSpace).toBe('nowrap')
})
