import { test, expect } from './helpers/lang.js'
import { installVoiceMocks } from './helpers/voiceMocks.js'
import { readStore } from './helpers/settings.js'
import { seedSecurityData } from './helpers/securityData.js'

// The summary must say which session it belongs to: club, local date and
// duration, derived from the same stored session the history row shows. This
// spec proves the de-DE formats, the honest legacy cases and the narrow layout.
test.use({ viewport: { width: 390, height: 844 } })

// Constructed in local time so the test asserts the local calendar day
// regardless of the machine's time zone.
const START = new Date(2026, 10, 28, 9, 0, 0)
const END = new Date(2026, 10, 28, 9, 12, 20)

function makeClub(overrides = {}) {
  return {
    id: 'club-1',
    name: '7er Eisen',
    minDistance: 60,
    maxDistance: 110,
    unit: 'yd',
    syncStatus: 'synced',
    ...overrides,
  }
}

function makeSession(id, overrides = {}) {
  return {
    id,
    clubId: 'club-1',
    clubName: '7er Eisen',
    mode: 'carry',
    rangeMin: 60,
    rangeMax: 110,
    unit: 'yd',
    toleranceMode: 'absolute',
    tolerance: 5,
    toleranceUnit: 'yd',
    startedAt: START.toISOString(),
    endedAt: END.toISOString(),
    syncStatus: 'synced',
    ...overrides,
  }
}

function makeShot(id, sessionId, overrides = {}) {
  return {
    id,
    sessionId,
    clubId: 'club-1',
    clubName: '7er Eisen',
    targetDistance: 80,
    actualDistance: 78,
    unit: 'yd',
    mode: 'carry',
    createdAt: START.toISOString(),
    syncStatus: 'synced',
    ...overrides,
  }
}

/** Loads the app once (so the database exists), seeds, then opens a route. */
async function seedAndOpen(
  page,
  { sessions, shots = [], clubs = [makeClub()], route, view = '.stats-view' }
) {
  await page.goto('/')
  await expect(page.locator('#start-session')).toBeVisible()
  await seedSecurityData(page, { clubs, sessions, shots })
  await page.goto(route)
  await expect(page.locator(view)).toBeVisible()
}

test.beforeEach(async ({ page }) => {
  await installVoiceMocks(page)
})

test('names the session the history row was tapped for', async ({ page }) => {
  const session = makeSession('session-history')
  const shot = makeShot('shot-1', session.id)

  await seedAndOpen(page, { sessions: [session], shots: [shot], route: '/#/sessions', view: '.sessions-view' })

  const row = page.locator('.session-item[data-session-id="session-history"]')
  await expect(row).toBeVisible()
  await expect(row.locator('.session-item-title')).toHaveText('7er Eisen')
  // The row's stored date; the summary must name the same calendar day.
  await expect(row.locator('.session-item-meta')).toContainText('28.11.2026')

  await row.click()
  await expect(page.locator('.stats-view')).toBeVisible()

  const meta = page.locator('.summary-identity')
  await expect(meta).toHaveText('7er Eisen · Sa, 28. Nov · 12 min')
  // Same values as the tapped row, in the summary's compact form.
  await expect(meta).toContainText('7er Eisen')
  await expect(meta).toContainText('Sa, 28. Nov')
  await expect(meta).toContainText('12 min')

  // The stored timestamps back the shown duration instead of a guess.
  const stored = (await readStore(page, 'sessions')).find((entry) => entry.id === session.id)
  const minutes = Math.round(
    (new Date(stored.endedAt).getTime() - new Date(stored.startedAt).getTime()) / 60000
  )
  await expect(meta).toContainText(`${minutes} min`)
})

test('row and summary agree on the calendar day of a second session', async ({ page }) => {
  const session = makeSession('session-other', {
    clubName: 'Pitching Wedge',
    startedAt: new Date(2026, 10, 27, 18, 5, 0).toISOString(),
    endedAt: new Date(2026, 10, 27, 18, 41, 0).toISOString(),
  })

  await seedAndOpen(page, { sessions: [session], route: '/#/sessions', view: '.sessions-view' })
  const row = page.locator('.session-item[data-session-id="session-other"]')
  await expect(row.locator('.session-item-meta')).toContainText('27.11.2026')

  await row.click()
  await expect(page.locator('.summary-identity')).toHaveText(
    'Pitching Wedge · Fr, 27. Nov · 36 min'
  )
})

test('an open session names club and date but never invents a duration', async ({ page }) => {
  const startedAt = new Date(Date.now() - 10 * 60000).toISOString()
  const session = makeSession('session-open', { startedAt, endedAt: null })

  await seedAndOpen(page, { sessions: [session], route: '/#/statistik/session-open' })

  const meta = page.locator('.summary-identity')
  await expect(meta).toContainText('7er Eisen')
  await expect(meta.locator('.summary-identity-duration')).toHaveCount(0)
  await expect(meta).not.toContainText('0 min')
  await expect(meta).not.toContainText('min')
})

test('legacy data without club and timestamps stays honest', async ({ page }) => {
  const session = makeSession('session-legacy', {
    clubName: undefined,
    startedAt: undefined,
    endedAt: undefined,
  })

  await seedAndOpen(page, { sessions: [session], route: '/#/statistik/session-legacy' })

  const meta = page.locator('.summary-identity')
  await expect(meta).toHaveText('Unbekannter Schläger')
  await expect(meta.locator('.summary-identity-date')).toHaveCount(0)
  await expect(meta.locator('.summary-identity-duration')).toHaveCount(0)
  await expect(meta).not.toContainText('undefined')
})

test('a long club name wraps at 320 px and at 200 % text without overflow', async ({ page }) => {
  const longClub = '7er-Eisen-mit-einem-sehr-langen-Namen-fuer-den-Test'
  const session = makeSession('session-long', { clubName: longClub })
  const shot = makeShot('shot-1', session.id, { clubName: longClub })

  await seedAndOpen(page, {
    sessions: [session],
    shots: [shot],
    clubs: [makeClub({ name: longClub })],
    route: '/#/statistik/session-long',
  })

  await expect(page.locator('.summary-identity')).toHaveText(
    `${longClub} · Sa, 28. Nov · 12 min`
  )

  async function measure() {
    return page.evaluate(() => {
      const meta = document.querySelector('.summary-identity')
      const header = document.querySelector('.stats-view .view-header')
      const title = header.querySelector('h1')
      const titleStyle = getComputedStyle(title)
      return {
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
        metaHeight: meta.getBoundingClientRect().height,
        metaLineHeight: parseFloat(getComputedStyle(meta).lineHeight),
        headerHeight: header.getBoundingClientRect().height,
        titleLines: title.getBoundingClientRect().height / parseFloat(titleStyle.lineHeight),
        titleWhiteSpace: titleStyle.whiteSpace,
      }
    })
  }

  await page.setViewportSize({ width: 320, height: 568 })
  await page.evaluate(() => {
    document.documentElement.style.fontSize = ''
  })
  const narrow = await measure()

  expect(narrow.scrollWidth).toBe(narrow.clientWidth)
  // The identity line grows vertically instead of truncating the club name.
  expect(narrow.metaHeight).toBeGreaterThan(narrow.metaLineHeight * 1.5)
  // The header keeps its one-line geometry; the meta line never enters it.
  expect(narrow.headerHeight).toBeLessThanOrEqual(58)
  expect(narrow.titleLines).toBeLessThanOrEqual(1.01)
  expect(narrow.titleWhiteSpace).toBe('nowrap')

  await page.setViewportSize({ width: 390, height: 844 })
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '32px'
  })
  const large = await measure()

  expect(large.scrollWidth).toBe(large.clientWidth)
  expect(large.metaHeight).toBeGreaterThan(large.metaLineHeight * 1.5)
  // Text grows instead of being zoomed down; the title stays on one line.
  expect(large.titleLines).toBeLessThanOrEqual(1.01)
  expect(large.titleWhiteSpace).toBe('nowrap')
  expect(large.headerHeight).toBeGreaterThanOrEqual(57)
})

test('the heading is described by the identity group without a second announcement', async ({
  page,
}) => {
  const session = makeSession('session-a11y')
  const shot = makeShot('shot-1', session.id)

  await seedAndOpen(page, {
    sessions: [session],
    shots: [shot],
    route: '/#/statistik/session-a11y',
  })

  const heading = page.locator('.stats-view .view-header h1')
  const meta = page.locator('.summary-identity')

  await expect(heading).toHaveText('Session-Zusammenfassung')
  await expect(heading).toHaveAttribute('aria-describedby', 'summary-identity')
  await expect(heading).toHaveAccessibleDescription(
    '7er Eisen, Samstag, 28. November, 12 Minuten'
  )

  await expect(meta).toHaveAttribute('role', 'group')
  await expect(meta).toHaveAccessibleName('7er Eisen, Samstag, 28. November, 12 Minuten')
  // The visible abbreviations are hidden from the accessibility tree, so the
  // group's label is the one announcement.
  await expect(meta.locator(':scope > span[aria-hidden="true"]')).toHaveCount(1)
  await expect(page.locator('.stats-view [aria-live]')).toHaveCount(0)
})
