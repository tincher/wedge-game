import { test, expect } from './helpers/lang.js'
import { installVoiceMocks, enableVoice, startSession } from './helpers/voiceMocks.js'
import { addClub, openBag, openSettings, readStore } from './helpers/settings.js'

// The setup screen is a pre-shot card: it confirms the session that is about to
// start (last session, club, range as display number, mode, tolerance) and has
// exactly one primary action at the lower end. These tests cover that contract
// in a real browser – widths 390/320, 200 % text, disclosure, inline validation
// and the first-start path.

/** Leaves the settings (sub-screen -> index -> setup) for the setup screen. */
async function backToSetup(page) {
  while (await page.locator('#config-back').isVisible()) {
    await page.click('#config-back')
  }
  await expect(page.locator('.setup-view')).toBeVisible()
}

/** Records one shot and ends the session (mock TTS keeps it fast). */
async function finishSession(page) {
  await page.click('#submit-input')
  await expect(page.locator('.confirm-value')).toBeVisible()
  await page.click('#confirm-shot')
  await expect(page.locator('.numpad')).toBeVisible({ timeout: 5000 })
  await page.click('#end-session')
  await expect(page.locator('.stats-view')).toBeVisible()
}

async function newestSession(page) {
  const sessions = await readStore(page, 'sessions')
  return [...sessions].sort((a, b) => String(b.startedAt).localeCompare(String(a.startedAt)))[0]
}

async function openTolerance(page) {
  await page.click('#tolerance-disclosure')
  await expect(page.locator('#tolerance-fields')).toBeVisible()
}

/**
 * Taps the primary action while the card reports it as blocked. `aria-disabled`
 * keeps it announceable for screen readers, so the button still handles the
 * tap (and shows the reason) – `force` skips Playwright's own enabled check,
 * which would otherwise wait forever.
 */
async function tapBlockedStart(page) {
  await expect(page.locator('#start-session')).toHaveAttribute('aria-disabled', 'true')
  await page.locator('#start-session').click({ force: true })
}

test('one tap repeats the last session', async ({ page }) => {
  await installVoiceMocks(page)
  await openSettings(page)
  await addClub(page, { name: 'Eisen 7', min: '130', max: '145' })
  await startSession(page)
  await finishSession(page)

  await page.click('#stats-back')
  await expect(page.locator('.setup-view')).toBeVisible()

  // The card names its origin and shows the session in one glance.
  await expect(page.locator('#setup-origin')).toBeVisible()
  await expect(page.locator('#setup-origin')).toHaveText('Wie letzte Session')
  await expect(page.locator('#setup-club-name')).toHaveText('Eisen 7')
  await expect(page.locator('#setup-range-value')).toHaveText('130–145')
  await expect(page.locator('#setup-facts')).toHaveText('Carry · Toleranz ±5 yd')

  // One tap starts exactly that session.
  await page.click('#start-session')
  await expect(page.locator('.numpad')).toBeVisible({ timeout: 5000 })

  const session = await newestSession(page)
  expect(session.clubName).toBe('Eisen 7')
  expect(session.rangeMin).toBe(130)
  expect(session.rangeMax).toBe(145)
  expect(session.mode).toBe('carry')
  expect(session.toleranceMode).toBe('absolute')
  expect(session.tolerance).toBe(5)
})

test('a saved club range replaces the last-session range on the card', async ({ page }) => {
  await installVoiceMocks(page)
  await openSettings(page)
  await addClub(page, { name: 'Eisen 7', min: '130', max: '145' })
  await startSession(page)
  await finishSession(page)

  // The completed session is the card's origin and carries the old range.
  await page.click('#stats-back')
  await expect(page.locator('#setup-origin')).toHaveText('Wie letzte Session')
  await expect(page.locator('#setup-range-value')).toHaveText('130–145')

  // The club range is widened in the settings and saved.
  await openSettings(page)
  await openBag(page)
  await page.click('.club-row-main')
  await page.fill('#club-max', '165')
  await page.click('#save-club')
  await expect(page.locator('.club-list li')).toContainText('165')

  // The new-session card shows the saved club range, not the session snapshot.
  await backToSetup(page)
  await expect(page.locator('#setup-range-value')).toHaveText('130–165')
  await expect(page.locator('#setup-range-value')).not.toContainText('145')

  // The displayed range is the one the next session actually uses.
  await page.click('#start-session')
  await expect(page.locator('.numpad')).toBeVisible({ timeout: 5000 })
  const session = await newestSession(page)
  expect(session.rangeMin).toBe(130)
  expect(session.rangeMax).toBe(165)
})

test('without history the card pre-fills the club and starts from it', async ({ page }) => {
  await installVoiceMocks(page)
  await openSettings(page)
  await addClub(page, { name: 'Eisen 7', min: '130', max: '145' })
  await backToSetup(page)

  await expect(page.locator('#setup-origin')).toBeHidden()
  await expect(page.locator('#setup-club-name')).toHaveText('Eisen 7')
  await expect(page.locator('#setup-range-value')).toHaveText('130–145')
  await expect(page.locator('#setup-facts')).toContainText('Carry')

  await page.click('#start-session')
  await expect(page.locator('.numpad')).toBeVisible({ timeout: 5000 })
  const session = await newestSession(page)
  expect(session.clubId).toBeTruthy()
  expect(session.rangeMin).toBe(130)
  expect(session.rangeMax).toBe(145)
})

test('range disclosure adjusts and resets the session range only', async ({ page }) => {
  await installVoiceMocks(page)
  await openSettings(page)
  await addClub(page, { name: 'Eisen 7', min: '130', max: '145' })
  await backToSetup(page)

  const disclosure = page.locator('#range-disclosure')
  await expect(disclosure).toHaveAttribute('aria-expanded', 'false')
  await expect(page.locator('#range-fields')).toBeHidden()

  await disclosure.click()
  await expect(disclosure).toHaveAttribute('aria-expanded', 'true')
  await expect(page.locator('#range-fields')).toBeVisible()
  await expect(page.locator('#range-min')).toHaveValue('130')

  await page.fill('#range-min', '120')
  await page.fill('#range-max', '150')

  await expect(page.locator('#range-adjust')).toBeVisible()
  await expect(page.locator('#range-adjust')).toContainText('angepasst')
  await expect(page.locator('#range-adjust')).toContainText('zurücksetzen')
  await expect(page.locator('#setup-range-value')).toHaveText('120–150')

  await page.click('#range-reset')
  await expect(page.locator('#range-adjust')).toBeHidden()
  await expect(page.locator('#range-min')).toHaveValue('130')
  await expect(page.locator('#range-max')).toHaveValue('145')
  await expect(page.locator('#setup-range-value')).toHaveText('130–145')

  // The club configuration was never touched by the session range.
  const clubs = await readStore(page, 'clubs')
  expect(clubs[0].minDistance).toBe(130)
  expect(clubs[0].maxDistance).toBe(145)
})

test('tolerance stays a session capability behind a disclosure, with the exact value', async ({ page }) => {
  await installVoiceMocks(page)
  await openSettings(page)
  await addClub(page, { name: 'Eisen 7', min: '130', max: '145' })
  await backToSetup(page)

  // Read-only row first: the stored default in the display unit (5 yd).
  await expect(page.locator('#tolerance-fields')).toBeHidden()
  await expect(page.locator('#tolerance-readonly')).toContainText('Toleranz')
  await expect(page.locator('#tolerance-display')).toHaveText('5 yd')

  await openTolerance(page)
  await expect(page.locator('#tolerance-mode')).toHaveValue('absolute')
  await expect(page.locator('#tolerance-value')).toHaveValue('5')
  await expect(page.locator('#tolerance-unit')).toHaveText('yd')

  await page.click('#start-session')
  await expect(page.locator('.numpad')).toBeVisible({ timeout: 5000 })
  const session = await newestSession(page)
  expect(session.tolerance).toBe(5)
})

test('a tolerance mode switch clears the value instead of reinterpreting it', async ({ page }) => {
  await installVoiceMocks(page)
  await openSettings(page)
  await addClub(page, { name: 'Eisen 7', min: '130', max: '145' })
  await backToSetup(page)
  await openTolerance(page)

  await page.selectOption('#tolerance-mode', 'percent')
  await expect(page.locator('#tolerance-value')).toHaveValue('')
  await expect(page.locator('#tolerance-unit')).toHaveText('%')
  await expect(page.locator('#setup-facts')).toContainText('Toleranz –')

  // 5 did not silently become 5 %: the start is blocked until a value exists.
  await tapBlockedStart(page)
  await expect(page.locator('#tolerance-error')).toBeVisible()
  await expect(page.locator('.numpad')).toHaveCount(0)
  expect(await page.evaluate(() => location.hash)).toBe('')

  await page.fill('#tolerance-value', '7,5')
  await page.click('#start-session')
  await expect(page.locator('.numpad')).toBeVisible({ timeout: 5000 })

  const session = await newestSession(page)
  expect(session.toleranceMode).toBe('percent')
  expect(session.tolerance).toBe(7.5)
})

test('changing the club re-seeds the card and drops the last-session origin', async ({ page }) => {
  await installVoiceMocks(page)
  await openSettings(page)
  await addClub(page, { name: 'Eisen 7', min: '130', max: '145' })
  await addClub(page, { name: 'Wedge', min: '80', max: '100' })
  await backToSetup(page)

  // getAllClubs returns key order, so which of the two is "first" is not
  // guaranteed; take the card's club and switch to the other one.
  const firstClub = await page.locator('#setup-club-name').textContent()
  const expected =
    firstClub === 'Eisen 7'
      ? { name: 'Wedge', range: '80–100', min: 80, max: 100 }
      : { name: 'Eisen 7', range: '130–145', min: 130, max: 145 }
  const firstRange = firstClub === 'Eisen 7' ? '130–145' : '80–100'

  await expect(page.locator('#setup-range-value')).toHaveText(firstRange)

  await expect(page.locator('#club-select-row')).toBeHidden()
  await page.click('#club-disclosure')
  await expect(page.locator('#club-select-row')).toBeVisible()
  const options = await page.locator('#club-select option').evaluateAll((nodes) =>
    nodes.map((node) => node.textContent)
  )
  await page.selectOption('#club-select', { index: options.indexOf(options.find((text) => !text.startsWith(firstClub))) })

  await expect(page.locator('#setup-club-name')).toHaveText(expected.name)
  await expect(page.locator('#setup-range-value')).toHaveText(expected.range)
  await expect(page.locator('#setup-origin')).toBeHidden()
  await expect(page.locator('#club-select-row')).toBeHidden()

  // The seeded range starts the session.
  await page.click('#start-session')
  await expect(page.locator('.numpad')).toBeVisible({ timeout: 5000 })
  const session = await newestSession(page)
  expect(session.clubName).toBe(expected.name)
  expect(session.rangeMin).toBe(expected.min)
  expect(session.rangeMax).toBe(expected.max)
})

test('a double tap creates exactly one session', async ({ page }) => {
  await installVoiceMocks(page)
  await openSettings(page)
  await addClub(page, { name: 'Eisen 7', min: '130', max: '145' })
  await backToSetup(page)

  // Two taps in the same task: the action is already "Startet …" (disabled,
  // aria-busy) when the second one arrives.
  await page.evaluate(() => {
    const button = document.querySelector('#start-session')
    button.click()
    button.click()
  })

  await expect(page.locator('.numpad')).toBeVisible({ timeout: 5000 })
  expect(await readStore(page, 'sessions')).toHaveLength(1)
})

test('inline validation replaces window.alert and blocks the start', async ({ page }) => {
  const nativeDialogs = []
  page.on('dialog', (dialog) => {
    nativeDialogs.push(dialog.type())
    dialog.dismiss()
  })

  await installVoiceMocks(page)
  await openSettings(page)
  await addClub(page, { name: 'Eisen 7', min: '130', max: '145' })
  await backToSetup(page)

  await page.click('#range-disclosure')
  await page.fill('#range-min', '200')
  await page.fill('#range-max', '150')
  await tapBlockedStart(page)

  await expect(page.locator('#range-error')).toBeVisible()
  await expect(page.locator('#range-error')).toContainText('Min must be less than Max')
  await expect(page.locator('#range-max')).toHaveAttribute('aria-invalid', 'true')
  await expect(page.locator('#start-session')).toHaveAttribute('aria-disabled', 'true')
  expect(await page.evaluate(() => location.hash)).toBe('')
  expect(await page.locator('.numpad').count()).toBe(0)
  expect(await readStore(page, 'sessions')).toHaveLength(0)
  expect(nativeDialogs).toEqual([])

  // Correcting the value unblocks the same action.
  await page.fill('#range-min', '120')
  await page.fill('#range-max', '150')
  await expect(page.locator('#range-error')).toBeHidden()
  await expect(page.locator('#start-session')).not.toHaveAttribute('aria-disabled', 'true')
})

test('voice input accepts a range up to 450', async ({ page }) => {
  await installVoiceMocks(page)
  await openSettings(page)
  await addClub(page, { name: 'Eisen 7', min: '130', max: '145' })
  await enableVoice(page)
  await backToSetup(page)

  await page.click('#range-disclosure')
  await expect(page.locator('#range-unit-hint')).toContainText('450')
  await page.fill('#range-max', '450')
  await page.click('#start-session')
  await expect(page.locator('.numpad')).toBeVisible({ timeout: 5000 })

  const session = await newestSession(page)
  expect(session.rangeMin).toBe(130)
  expect(session.rangeMax).toBe(450)
})

test('voice input limits the range to 450', async ({ page }) => {
  await installVoiceMocks(page)
  await openSettings(page)
  await addClub(page, { name: 'Eisen 7', min: '130', max: '145' })
  await enableVoice(page)
  await backToSetup(page)

  await page.click('#range-disclosure')
  await expect(page.locator('#range-unit-hint')).toContainText('450')
  await page.fill('#range-max', '500')
  await tapBlockedStart(page)

  await expect(page.locator('#range-error')).toContainText('450')
  await expect(page.locator('.numpad')).toHaveCount(0)
  expect(await page.evaluate(() => location.hash)).toBe('')
})

test('the first start without a club leads to the club screen', async ({ page }) => {
  await page.goto('/')
  const action = page.locator('#start-session')

  await expect(action).toHaveText('Ersten Schläger anlegen')
  await expect(action).toBeEnabled()
  await expect(page.locator('#club-select')).toHaveCount(0)
  await expect(page.locator('#range-min')).toHaveCount(0)
  await expect(page.locator('.segment-group')).toHaveCount(0)
  await expect(page.locator('#tolerance-readonly')).toHaveCount(0)
  await expect(page.locator('.setup-view')).toContainText('Ohne Schläger kann keine Session starten.')

  await action.click()

  await expect(page.locator('.bag-view')).toBeVisible()
  expect(await page.evaluate(() => location.hash)).toBe('#/einstellungen/schlaeger')
})

test('hit areas and the footer hold at 390 and 320 px', async ({ page }) => {
  await installVoiceMocks(page)
  await openSettings(page)
  await addClub(page, { name: 'Eisen 7', min: '130', max: '145' })
  await backToSetup(page)

  for (const [width, height] of [
    [390, 844],
    [320, 700],
  ]) {
    await page.setViewportSize({ width, height })

    const metrics = await page.evaluate(() => {
      const box = (selector) => {
        const el = document.querySelector(selector)
        if (!el) return null
        const rect = el.getBoundingClientRect()
        return { top: rect.top, bottom: rect.bottom, height: rect.height }
      }
      return {
        sessions: box('#open-sessions'),
        config: box('#open-config'),
        segment: box('.segment-face'),
        toleranceChange: box('#tolerance-disclosure'),
        start: box('#start-session'),
        toleranceRow: box('#tolerance-readonly'),
        viewportHeight: innerHeight,
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      }
    })

    for (const target of ['sessions', 'config', 'segment', 'toleranceChange']) {
      expect(metrics[target], `${target} at ${width}px`).not.toBeNull()
      expect(metrics[target].height, `${target} at ${width}px`).toBeGreaterThanOrEqual(44)
    }

    // The primary action is the lower end of the column and needs no scroll.
    expect(metrics.start.height).toBeGreaterThanOrEqual(44)
    expect(metrics.start.bottom).toBeLessThanOrEqual(height + 0.5)
    expect(metrics.start.top).toBeGreaterThan(metrics.toleranceRow.bottom)
    // The navigation sits under the primary action, not in the header.
    expect(metrics.sessions.top).toBeGreaterThanOrEqual(metrics.start.bottom)
    expect(metrics.config.top).toBeGreaterThanOrEqual(metrics.start.bottom)

    // 44 px targets and a thumb-anchored action must not cause overflow.
    expect(metrics.scrollWidth).toBe(metrics.clientWidth)
  }
})

test('no horizontal overflow at 320 px and 200 % text', async ({ page }) => {
  await installVoiceMocks(page)
  await openSettings(page)
  await addClub(page, { name: 'Eisen 7', min: '130', max: '145' })
  await backToSetup(page)

  for (const [width, height, rootPx] of [
    [320, 700, 16],
    [320, 700, 32],
    [390, 844, 32],
  ]) {
    await page.setViewportSize({ width, height })
    if (rootPx !== 16) {
      await page.evaluate((px) => {
        document.documentElement.style.fontSize = `${px}px`
      }, rootPx)
    } else {
      await page.evaluate(() => {
        document.documentElement.style.fontSize = ''
      })
    }

    const layout = await page.evaluate(() => {
      const title = document.querySelector('.setup-view .view-header h1')
      const start = document.querySelector('#start-session').getBoundingClientRect()
      return {
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
        titleText: title.textContent.trim(),
        titleClipped: title.scrollWidth > title.clientWidth + 1,
        titleHeight: title.getBoundingClientRect().height,
        lineHeight: parseFloat(getComputedStyle(title).lineHeight),
        startBottom: start.bottom,
      }
    })

    expect(layout.scrollWidth, `width ${width}, root ${rootPx}px`).toBe(layout.clientWidth)
    expect(layout.titleText).toBe('Neue Session')
    expect(layout.titleClipped).toBe(false)
    // One line: the header may grow with the text, but the title never wraps.
    expect(layout.titleHeight).toBeLessThan(layout.lineHeight * 1.6)

    // At normal text the primary action needs no scroll at 320 px either; at
    // 200 % text the card may grow (only the 390 px case keeps it visible).
    if (rootPx === 16 || (width === 390 && rootPx === 32)) {
      expect(layout.startBottom).toBeLessThanOrEqual(height + 0.5)
    }
  }
})
