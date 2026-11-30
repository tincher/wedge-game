import { test, expect } from './helpers/lang.js'
import { installVoiceMocks, startSession } from './helpers/voiceMocks.js'
import { openSettings, addClub, readStore } from './helpers/settings.js'
import { ageSession, stripSessionTolerance } from './helpers/sessionData.js'

// The history hub and the summary are the phone surfaces: assert navigation,
// header geometry and history behaviour at iPhone width. The setup header is
// additionally checked at the narrowest supported width (see one test below).
test.use({ viewport: { width: 390, height: 844 } })

/** Current fragment of the address bar ('' for the setup route). */
function fragment(page) {
  return page.evaluate(() => location.hash)
}

function historyLength(page) {
  return page.evaluate(() => history.length)
}

/** Creates the club the session start needs; leaves the app on the setup. */
async function prepareWithClub(page) {
  await installVoiceMocks(page)
  await openSettings(page)
  await addClub(page)
}

/** Confirms the target the session pre-fills into the numpad. */
async function confirmPrefilledShot(page) {
  await page.click('#submit-input')
  await expect(page.locator('.confirm-value')).toBeVisible()
  await page.click('#confirm-shot')
  await expect(page.locator('.numpad')).toBeVisible({ timeout: 5000 })
}

/** Starts a session from the setup, records one in-tolerance shot and ends it. */
async function completeSession(page) {
  await startSession(page)
  await confirmPrefilledShot(page)
  await page.click('#end-session')
  await expect(page.locator('.stats-view')).toBeVisible()
}

/** Leaves the settings (sub-screen -> index -> setup) for the setup screen. */
async function backToSetup(page) {
  while (await page.locator('#config-back').isVisible()) {
    await page.click('#config-back')
  }
  await expect(page.locator('.setup-view')).toBeVisible()
}

/** Opens the history hub through the setup header action. */
async function openHubFromSetup(page) {
  await page.click('#open-sessions')
  await expect(page.locator('.sessions-view')).toBeVisible()
}

/** Header of a sub-screen: 57 px row, 44x44 chevron, viewport-centred title. */
async function assertSubpageHeader(page, viewSelector, backSelector) {
  const header = page.locator(`${viewSelector} .view-header.settings-header`)
  await expect(header).toBeVisible()

  const box = await header.boundingBox()
  expect(Math.abs(box.height - 57)).toBeLessThanOrEqual(1)

  const back = page.locator(backSelector)
  const backBox = await back.boundingBox()
  expect(Math.abs(backBox.width - 44)).toBeLessThanOrEqual(1)
  expect(Math.abs(backBox.height - 44)).toBeLessThanOrEqual(1)
  // No two-line chevron: the glyph and the control stay on one line.
  expect(await back.evaluate((el) => getComputedStyle(el).whiteSpace)).toBe('nowrap')

  const title = header.locator('h1')
  const titleBox = await title.boundingBox()
  // Viewport centre of 390 px is 195; the title must be centred there.
  expect(Math.abs(titleBox.x + titleBox.width / 2 - 195)).toBeLessThanOrEqual(1)
  expect(await title.evaluate((el) => getComputedStyle(el).whiteSpace)).toBe('nowrap')
}

/**
 * Geometry of the summary header at the current viewport. `overflow: hidden`
 * clips the line at the `h1`'s own box, so the visible text never starts left
 * of it even where the text range reports the wider layout box.
 */
async function summaryHeaderGeometry(page) {
  return page.evaluate(() => {
    const header = document.querySelector('.stats-view .view-header')
    const back = document.querySelector('#stats-back')
    const title = header.querySelector('h1')
    const range = document.createRange()
    range.selectNodeContents(title)
    const hb = header.getBoundingClientRect()
    const bb = back.getBoundingClientRect()
    const tb = title.getBoundingClientRect()
    const text = range.getBoundingClientRect()
    const lineHeight = parseFloat(getComputedStyle(title).lineHeight)
    return {
      headerHeight: hb.height,
      back: { left: bb.left, right: bb.right, width: bb.width, height: bb.height },
      title: {
        left: tb.left,
        right: tb.right,
        height: tb.height,
        center: tb.left + tb.width / 2,
        lines: tb.height / lineHeight,
        truncates: title.scrollWidth > title.clientWidth,
      },
      titleText: title.textContent.trim(),
      titleWhiteSpace: getComputedStyle(title).whiteSpace,
      titleTextOverflow: getComputedStyle(title).textOverflow,
      visibleTextLeft: Math.max(text.left, tb.left),
      visibleTextRight: Math.min(text.right, tb.right),
      textFullyVisible: text.left >= tb.left - 0.5 && text.right <= tb.right + 0.5,
      viewportCenter: innerWidth / 2,
    }
  })
}

test('the KPI row counts the two completed sessions', async ({ page }) => {
  await prepareWithClub(page)
  await completeSession(page)

  await page.click('#new-session')
  await expect(page.locator('.setup-view')).toBeVisible()
  await completeSession(page)

  await page.click('#stats-back')
  await expect(page.locator('.setup-view')).toBeVisible()
  await openHubFromSetup(page)

  const cards = page.locator('.history-stats .stat-card')
  await expect(cards).toHaveCount(3)
  await expect(cards.nth(0).locator('.stat-label')).toHaveText('Abgeschlossen')
  await expect(cards.nth(0).locator('.stat-value')).toHaveText('2')
  await expect(cards.nth(1).locator('.stat-label')).toHaveText('Schläge')
  await expect(cards.nth(1).locator('.stat-value')).toHaveText('2')
  await expect(cards.nth(2).locator('.stat-label')).toHaveText('Trefferquote')
  await expect(cards.nth(2).locator('.stat-value')).toHaveText('100 %')
  await expect(cards.nth(2).locator('.stat-basis')).toHaveText('2 von 2 Schlägen')
})

test('a fresh open session stays out of the KPI row but in the list', async ({ page }) => {
  await prepareWithClub(page)
  await completeSession(page)
  await page.click('#new-session')
  await expect(page.locator('.setup-view')).toBeVisible()
  await completeSession(page)

  // Third session: started, not ended. Leaving it via browser Back keeps it
  // open (well below the 24 h limit), so the hub must still count only two.
  await page.click('#new-session')
  await expect(page.locator('.setup-view')).toBeVisible()
  await startSession(page)
  await page.goBack()
  await expect(page.locator('.setup-view')).toBeVisible()

  await openHubFromSetup(page)

  await expect(page.locator('.session-item')).toHaveCount(3)
  await expect(page.locator('.session-item-is-live')).toHaveCount(1)
  await expect(page.locator('.session-item-live')).toHaveText('Läuft · 0 Schläge')
  // The open session is reconciled above the cards instead of being counted.
  await expect(page.locator('.history-scope')).toHaveText('2 abgeschlossen · 1 offen')
  await expect(page.locator('.history-stats .stat-card').nth(0).locator('.stat-value')).toHaveText('2')
  await expect(page.locator('.history-stats .stat-card').nth(1).locator('.stat-value')).toHaveText('2')
  await expect(page.locator('.history-stats .stat-card').nth(2).locator('.stat-value')).toHaveText('100 %')

  const sessions = await readStore(page, 'sessions')
  const open = sessions.filter((session) => !session.endedAt)
  expect(open).toHaveLength(1)
})

test('a 25 hour old open session is closed on reload and redirects to its summary', async ({ page }) => {
  await prepareWithClub(page)
  await startSession(page)
  const liveHash = await fragment(page)
  expect(liveHash).toMatch(/^#\/session\/.+/)
  const sessionId = decodeURIComponent(liveHash.split('/').pop())

  await confirmPrefilledShot(page)
  const past = await ageSession(page, sessionId, 25)

  // A reload closes the stale session before the first route is applied; the
  // still-linked live session then redirects to its summary (replace).
  await page.reload()
  await expect(page.locator('.stats-view')).toBeVisible({ timeout: 10000 })
  expect(await fragment(page)).toBe(`#/statistik/${sessionId}`)
  await expect(page.locator('.numpad')).toHaveCount(0)

  const sessions = await readStore(page, 'sessions')
  expect(sessions).toHaveLength(1)
  // Closed at its last activity (the aged shot), not at app start time.
  expect(sessions[0].endedAt).toBe(past)

  // The session now counts as completed in the history hub.
  await page.click('#stats-back')
  await expect(page.locator('.setup-view')).toBeVisible()
  await openHubFromSetup(page)
  await expect(page.locator('.session-item')).toHaveCount(1)
  await expect(page.locator('.history-stats .stat-card').nth(0).locator('.stat-value')).toHaveText('1')
  await expect(page.locator('.history-stats .stat-card').nth(1).locator('.stat-value')).toHaveText('1')
  await expect(page.locator('.history-stats .stat-card').nth(2).locator('.stat-value')).toHaveText('100 %')

  // A deep link to the closed session still lands on the summary.
  await page.goto(`/?closed=1#/session/${encodeURIComponent(sessionId)}`)
  await expect(page.locator('.stats-view')).toBeVisible()
  expect(await fragment(page)).toBe(`#/statistik/${sessionId}`)
  await expect(page.locator('.numpad')).toHaveCount(0)
})

test('the KPI row is absent while no session has ended', async ({ page }) => {
  await prepareWithClub(page)
  await backToSetup(page)

  // No session at all: only the empty state, no KPI row.
  await openHubFromSetup(page)
  await expect(page.locator('.history-stats')).toHaveCount(0)
  await expect(page.locator('.sessions-view .empty-session')).toContainText('Noch keine Sessions')
  await expect(page.locator('.sessions-view .empty-session')).toContainText(
    'Starte deine erste Session – die App sagt die Distanz an.'
  )
  await expect(page.locator('#new-session')).toHaveText('Neue Session')

  // A fresh open session shows up in the list but still creates no KPI row.
  await page.click('#new-session')
  await expect(page.locator('.setup-view')).toBeVisible()
  await startSession(page)
  await page.goBack()
  await expect(page.locator('.setup-view')).toBeVisible()
  await openHubFromSetup(page)

  await expect(page.locator('.session-item')).toHaveCount(1)
  await expect(page.locator('.history-stats')).toHaveCount(0)
  const sessions = await readStore(page, 'sessions')
  expect(sessions[0].endedAt).toBeNull()
})

test('a completed session without shots shows a dash instead of 0 %', async ({ page }) => {
  await prepareWithClub(page)

  // Start and end without a shot: the session is completed but has nothing
  // that could be scored against a threshold.
  await startSession(page)
  await page.click('#end-session')
  await expect(page.locator('.stats-view')).toBeVisible()
  await page.click('#stats-back')
  await expect(page.locator('.setup-view')).toBeVisible()
  await openHubFromSetup(page)

  const cards = page.locator('.history-stats .stat-card')
  await expect(cards.nth(0).locator('.stat-value')).toHaveText('1')
  await expect(cards.nth(1).locator('.stat-value')).toHaveText('0')
  await expect(cards.nth(2).locator('.stat-value')).toHaveText('–')
  await expect(cards.nth(2).locator('.stat-basis')).toHaveText('keine bewertbaren Schläge')
})

test('legacy sessions without a threshold count only as sessions and shots', async ({
  page,
}) => {
  await prepareWithClub(page)
  await completeSession(page)

  // Simulate a row written before the session stored its threshold.
  const [session] = await readStore(page, 'sessions')
  await stripSessionTolerance(page, session.id)

  await page.click('#stats-back')
  await expect(page.locator('.setup-view')).toBeVisible()
  await openHubFromSetup(page)

  const cards = page.locator('.history-stats .stat-card')
  await expect(cards.nth(0).locator('.stat-value')).toHaveText('1')
  await expect(cards.nth(1).locator('.stat-value')).toHaveText('1')
  // No scorable shot left: a dash, not 0 %.
  await expect(cards.nth(2).locator('.stat-value')).toHaveText('–')
  await expect(page.locator('.history-note')).toHaveText(
    'Altdaten ohne Schwelle zählen nur bei den Schlägen.'
  )
  await expect(page.locator('.session-item-result')).toHaveText('1 Schlag · ohne Schwelle')
})

test('the KPI row follows a shot deleted in the summary', async ({ page }) => {
  await prepareWithClub(page)
  await completeSession(page)

  await page.click('#stats-back')
  await expect(page.locator('.setup-view')).toBeVisible()
  await openHubFromSetup(page)
  await expect(page.locator('.history-stats .stat-card').nth(1).locator('.stat-value')).toHaveText('1')
  await expect(page.locator('.history-stats .stat-card').nth(2).locator('.stat-value')).toHaveText('100 %')

  // Open the same session from the hub, delete its only shot through the
  // editor, go back.
  await page.locator('.session-item').first().click()
  await expect(page.locator('.stats-view')).toBeVisible()
  await expect(page.locator('.shot-row')).toHaveCount(1)
  await page.locator('.shot-row [data-action="edit"]').first().click()
  await page.locator('.shot-edit-row [data-action="delete"]').click()
  await expect(page.locator('.shot-row')).toHaveCount(0)

  await page.click('#stats-back')
  await expect(page.locator('.sessions-view')).toBeVisible()
  await expect(page.locator('.history-stats .stat-card').nth(0).locator('.stat-value')).toHaveText('1')
  await expect(page.locator('.history-stats .stat-card').nth(1).locator('.stat-value')).toHaveText('0')
  await expect(page.locator('.history-stats .stat-card').nth(2).locator('.stat-value')).toHaveText('–')
  await expect(page.locator('.session-item .session-item-result')).toHaveText('keine Schläge')
})

test('the KPI row is computed from local data while offline', async ({ page, context }) => {
  await prepareWithClub(page)
  await completeSession(page)
  await page.click('#stats-back')
  await expect(page.locator('.setup-view')).toBeVisible()

  // The app is loaded; cutting the network must not change the hub numbers.
  await context.setOffline(true)
  await page.click('#open-sessions')
  await expect(page.locator('.sessions-view')).toBeVisible()
  await expect(page.locator('.status-bar')).toContainText('Offline')

  await expect(page.locator('.history-stats .stat-card').nth(0).locator('.stat-value')).toHaveText('1')
  await expect(page.locator('.history-stats .stat-card').nth(1).locator('.stat-value')).toHaveText('1')
  await expect(page.locator('.history-stats .stat-card').nth(2).locator('.stat-value')).toHaveText('100 %')
  await expect(page.locator('.session-item')).toHaveCount(1)

  await context.setOffline(false)
})

test('the hub chevron and a deep-linked hub replace instead of stacking', async ({ page }) => {
  await prepareWithClub(page)
  await backToSetup(page)
  await openHubFromSetup(page)

  let before = await historyLength(page)
  await page.click('#back-to-setup')
  await expect(page.locator('.setup-view')).toBeVisible()
  expect(await fragment(page)).toBe('')
  expect(await historyLength(page)).toBe(before)

  // A deep link has no internal predecessor: back replaces it with the setup.
  await page.goto('/?deeplink=hub#/sessions')
  await expect(page.locator('.sessions-view')).toBeVisible()
  before = await historyLength(page)
  await page.click('#back-to-setup')
  await expect(page.locator('.setup-view')).toBeVisible()
  expect(await fragment(page)).toBe('')
  expect(await historyLength(page)).toBe(before)
})

test('the primary action opens the countdown and does not end the session', async ({ page }) => {
  await prepareWithClub(page)
  await startSession(page)

  await page.click('#submit-input')
  await expect(page.locator('.confirm-value')).toBeVisible()
  await expect(page.locator('.countdown')).toBeVisible()

  // "Weiter" started the confirmation, not the end: the session stays open.
  await expect(page.locator('.session-view')).toBeVisible()
  await expect(page.locator('.stats-view')).toHaveCount(0)
  await expect(page.locator('#end-session')).toBeVisible()
  const [open] = await readStore(page, 'sessions')
  expect(open.endedAt).toBeNull()

  // Only the header action ends it, and the summary follows.
  await page.click('#end-session')
  await expect(page.locator('.stats-view')).toBeVisible()
  const [ended] = await readStore(page, 'sessions')
  expect(ended.endedAt).toBeTruthy()
})

test('undo belongs to the shot loop after a saved shot', async ({ page }) => {
  await prepareWithClub(page)
  await startSession(page)

  // Before the first shot there is no undo action.
  await expect(page.locator('.numpad')).toBeVisible()
  await expect(page.locator('#undo-shot')).toHaveCount(0)
  await expect(page.getByRole('button', { name: /Rückgängig/ })).toHaveCount(0)

  // The countdown never offers it either.
  await page.click('#submit-input')
  await expect(page.locator('.confirm-value')).toBeVisible()
  await expect(page.locator('#undo-shot')).toHaveCount(0)

  // After a saved shot it sits inside .shot-feedback (not in the header and
  // not in the lower action block), and the session stays open.
  await page.click('#confirm-shot')
  await expect(page.locator('.numpad')).toBeVisible({ timeout: 5000 })
  const undo = page.locator('.shot-feedback #undo-shot')
  await expect(undo).toHaveCount(1)
  await expect(undo).toHaveText('Rückgängig')
  await expect(page.locator('.session-header #undo-shot')).toHaveCount(0)
  await expect(page.locator('.session-submit #undo-shot')).toHaveCount(0)
  expect(await fragment(page)).toMatch(/^#\/session\/.+/)
})

test('sessions and summary share the 57 px header geometry', async ({ page }) => {
  await prepareWithClub(page)
  await completeSession(page)

  // Session summary.
  await assertSubpageHeader(page, '.stats-view', '#stats-back')

  // The summary footer offers exactly one primary and two secondary actions;
  // "Alle Sessions" is gone (the chevron is the way into the hub).
  await expect(page.locator('.stats-view #open-sessions')).toHaveCount(0)
  await expect(page.locator('.stats-view .stats-actions .btn')).toHaveCount(3)
  await expect(page.locator('.stats-view #new-session')).toHaveText('Neue Session')
  await expect(page.locator('.stats-view #export-session-csv')).toHaveText('CSV exportieren')
  await expect(page.locator('.stats-view #open-config')).toHaveText('Einstellungen')
  await expect(page.locator('.stats-view .stats-actions')).not.toContainText('Alle Sessions')

  // History hub.
  await page.click('#stats-back')
  await expect(page.locator('.setup-view')).toBeVisible()
  await openHubFromSetup(page)
  await assertSubpageHeader(page, '.sessions-view', '#back-to-setup')
  await expect(page.locator('.sessions-view h1')).toHaveText('Deine Sessions')
})

test('the long summary title clears the chevron from 390 px downwards', async ({ page }) => {
  await prepareWithClub(page)
  await completeSession(page)

  // 390 px: the full title still fits next to the absolutely placed chevron.
  const wide = await summaryHeaderGeometry(page)
  expect(wide.titleText).toBe('Session-Zusammenfassung')
  expect(wide.textFullyVisible).toBe(true)
  expect(Math.abs(wide.title.center - wide.viewportCenter)).toBeLessThanOrEqual(1)
  expect(wide.visibleTextLeft).toBeGreaterThanOrEqual(wide.back.right)

  // Below 390 px the title reserves the chevron column and truncates instead
  // of sliding under the 44 px control.
  for (const [width, height] of [
    [375, 812],
    [320, 700],
  ]) {
    await page.setViewportSize({ width, height })
    const geometry = await summaryHeaderGeometry(page)

    expect(Math.abs(geometry.headerHeight - 57)).toBeLessThanOrEqual(1)
    expect(Math.abs(geometry.back.width - 44)).toBeLessThanOrEqual(1)
    expect(Math.abs(geometry.back.height - 44)).toBeLessThanOrEqual(1)

    // One line, still viewport-centred, and no text box under the chevron.
    expect(geometry.titleWhiteSpace).toBe('nowrap')
    expect(geometry.title.lines).toBeLessThanOrEqual(1.01)
    expect(geometry.title.height).toBeLessThan(40)
    expect(Math.abs(geometry.title.center - geometry.viewportCenter)).toBeLessThanOrEqual(1)
    expect(geometry.visibleTextLeft).toBeGreaterThanOrEqual(geometry.back.right)
    expect(geometry.visibleTextLeft).toBeLessThan(geometry.visibleTextRight)

    // The full text stays the accessible name; only the visible box shrinks.
    expect(geometry.titleText).toBe('Session-Zusammenfassung')
    expect(geometry.titleTextOverflow).toBe('ellipsis')
    expect(geometry.textFullyVisible).toBe(false)
    expect(geometry.title.truncates).toBe(true)
  }
})

test('the setup header stays on one line at 390 and 320 px', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('.setup-view')).toBeVisible()

  for (const [width, height] of [
    [390, 844],
    [320, 700],
  ]) {
    await page.setViewportSize({ width, height })

    const header = page.locator('.setup-view .view-header')
    const box = await header.boundingBox()
    expect(Math.abs(box.height - 57)).toBeLessThanOrEqual(1)

    // The header carries only the title: navigation moved to the footer.
    await expect(header.locator('button')).toHaveCount(0)

    const heading = page.locator('.setup-view .view-header h1')
    await expect(heading).toBeVisible()
    await expect(heading).toHaveAccessibleName('Neue Session')
    expect(await heading.evaluate((el) => getComputedStyle(el).whiteSpace)).toBe('nowrap')
    const headingBox = await heading.boundingBox()
    // One line, not a header that grew to 75 px through wrapping.
    expect(headingBox.height).toBeLessThan(40)
    // Full title at both widths – the setup no longer has to shrink for two
    // header actions (spec: "vollständig lesbar und einzeilig").
    expect(await heading.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true)

    // "Sessions" and "Einstellungen" are secondary footer actions under the
    // primary action, fully inside the viewport and at least 44 px high.
    const startBox = page.locator('#start-session')
    await expect(startBox).toBeVisible()
    const startBounding = await startBox.boundingBox()
    for (const [id, label] of [
      ['#open-sessions', 'Sessions'],
      ['#open-config', 'Einstellungen'],
    ]) {
      const action = page.locator(id)
      await expect(action).toBeVisible()
      await expect(action).toHaveText(label)
      const actionBox = await action.boundingBox()
      expect(actionBox.height).toBeGreaterThanOrEqual(44)
      // Fully visible inside the viewport, not clipped by the narrow width.
      expect(actionBox.x).toBeGreaterThanOrEqual(0)
      expect(actionBox.x + actionBox.width).toBeLessThanOrEqual(width)
      expect(actionBox.y).toBeGreaterThanOrEqual(startBounding.y + startBounding.height)
      expect(
        await action.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)
      ).toBe(true)
    }
  }
})

test('back from the summary returns to the list without a new history entry', async ({ page }) => {
  await prepareWithClub(page)
  await completeSession(page)

  await page.click('#stats-back')
  await expect(page.locator('.setup-view')).toBeVisible()
  await openHubFromSetup(page)

  await page.locator('.session-item').first().click()
  await expect(page.locator('.stats-view')).toBeVisible()
  await expect(page.locator('.stats-view h1')).toHaveText('Session-Zusammenfassung')
  expect(await fragment(page)).toMatch(/^#\/statistik\/.+/)

  const before = await historyLength(page)
  await page.click('#stats-back')

  await expect(page.locator('.sessions-view')).toBeVisible()
  expect(await fragment(page)).toBe('#/sessions')
  expect(await historyLength(page)).toBe(before)
})

test('the settings index knows whether the list or the summary opened it', async ({ page }) => {
  await prepareWithClub(page)
  await completeSession(page)

  // Origin: session summary.
  await page.click('#open-config')
  await expect(page.locator('.settings-index-view')).toBeVisible()
  await page.click('#config-back')
  await expect(page.locator('.stats-view')).toBeVisible()
  await expect(page.locator('.stats-view h1')).toHaveText('Session-Zusammenfassung')

  // Origin: history hub.
  await page.click('#stats-back')
  await expect(page.locator('.setup-view')).toBeVisible()
  await openHubFromSetup(page)
  await page.click('#open-config')
  await expect(page.locator('.settings-index-view')).toBeVisible()
  await page.click('#config-back')
  await expect(page.locator('.sessions-view')).toBeVisible()
  await expect(page.locator('.sessions-view h1')).toHaveText('Deine Sessions')
})

test('a deep link to the summary falls back to the setup without stacking', async ({ page }) => {
  await prepareWithClub(page)
  await completeSession(page)
  const statsHash = await fragment(page)
  expect(statsHash).toMatch(/^#\/statistik\/.+/)

  // Fresh document with its own entry: no internal predecessor, so back must
  // replace instead of pushing another entry.
  await page.goto(`/?deeplink=1${statsHash}`)
  await expect(page.locator('.stats-view')).toBeVisible()
  expect(await fragment(page)).toBe(statsHash)

  const before = await historyLength(page)
  await page.click('#stats-back')

  await expect(page.locator('.setup-view')).toBeVisible()
  expect(await fragment(page)).toBe('')
  expect(await historyLength(page)).toBe(before)
})

test('navigation moves the focus onto the visible heading', async ({ page }) => {
  await prepareWithClub(page)
  await completeSession(page)
  await page.click('#stats-back')
  await expect(page.locator('.setup-view')).toBeVisible()

  // Setup -> history hub.
  await openHubFromSetup(page)
  await expect(page.locator('.sessions-view h1')).toBeFocused()
  expect(await page.evaluate(() => document.activeElement?.textContent)).toBe('Deine Sessions')

  // List -> summary.
  await page.locator('.session-item').first().click()
  await expect(page.locator('.stats-view')).toBeVisible()
  await expect(page.locator('.stats-view h1')).toBeFocused()
  expect(await page.evaluate(() => document.activeElement?.textContent)).toBe(
    'Session-Zusammenfassung'
  )
})

test('end session lives in the session header, the lower block only continues the loop', async ({
  page,
}) => {
  await prepareWithClub(page)
  await startSession(page)

  const header = page.locator('.session-view .session-header')
  await expect(header).toBeVisible()
  const end = header.locator('#end-session')
  await expect(end).toBeVisible()
  await expect(end).toHaveText('Beenden')

  const endBox = await end.boundingBox()
  expect(endBox.height).toBeGreaterThanOrEqual(44)
  const headerBox = await header.boundingBox()
  expect(endBox.y).toBeGreaterThanOrEqual(headerBox.y)
  expect(endBox.y + endBox.height).toBeLessThanOrEqual(headerBox.y + headerBox.height + 1)

  // Exactly one end action, and it is not in a lower action block.
  await expect(page.locator('#end-session')).toHaveCount(1)
  await expect(page.locator('.secondary-actions')).toHaveCount(0)
  await expect(page.locator('.session-view > :not(.session-header) #end-session')).toHaveCount(0)

  // The lower block is the shot loop: numpad, quick corrections and "Weiter".
  await expect(page.locator('.session-view #submit-input')).toHaveText('Weiter')
  await expect(page.locator('.session-view .quick-actions')).toBeVisible()

  // Tapping it in input mode ends the session and opens the summary.
  await page.click('#end-session')
  await expect(page.locator('.stats-view')).toBeVisible()
})
