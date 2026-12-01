import { test as base, expect } from '@playwright/test'
import { pinBrowserLanguage } from './helpers/lang.js'
import { test } from './helpers/lang.js'
import { openSettings, openUnit, openData, readSettings } from './helpers/settings.js'
import { seedHistory } from './helpers/sessionData.js'

// The suite's default fixture pins German; these assertions are about the
// switch itself, so the German start is the known baseline.
test.use({ viewport: { width: 390, height: 844 } })

/**
 * Local time today at `hour:minute`, computed in Node so browser and runner
 * agree on the calendar day. The noon anchor keeps the fixture away from
 * midnight, where a run could otherwise cross the day the history groups by.
 */
function todayAt(hour, minute = 0) {
  const now = new Date()
  return new Date(now.getFullYear(), now.getMonth(), now.getDate(), hour, minute)
}

/** `date` rendered in `locale`, so the assertions never pin a calendar date. */
function formatIn(locale, date, options) {
  return new Intl.DateTimeFormat(locale, options).format(date)
}

/** The English "today" day-group word, taken from `Intl` relative time. */
function todayTitleEn() {
  const word = new Intl.RelativeTimeFormat('en', { numeric: 'auto' }).format(0, 'day')
  return word.charAt(0).toUpperCase() + word.slice(1)
}

test('switching to English re-renders the settings immediately and persists without a reload', async ({
  page,
}) => {
  await page.goto('/')
  await expect(page.locator('html')).toHaveAttribute('lang', 'de')
  await expect(page.locator('h1')).toHaveText('Neue Session')

  await openSettings(page)
  await openUnit(page)
  await expect(page.locator('.settings-header h1')).toHaveText('Einheit und Schwelle')

  // Native endonyms stay constant regardless of the active language.
  const options = page.locator('#settings-language option')
  await expect(options).toHaveText(['Deutsch', 'English'])

  const urlBefore = page.url()
  await page.selectOption('#settings-language', 'en')

  // Same DOM screen, English copy, no navigation/reload.
  await expect(page.locator('.settings-header h1')).toHaveText('Unit and threshold')
  await expect(page.locator('label[for="settings-unit"]')).toHaveText('Display unit')
  await expect(page.locator('#unit-saved')).toHaveText('Saved')
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  expect(page.url()).toBe(urlBefore)

  await expect.poll(() => readSettings(page).then((settings) => settings.language)).toBe('en')

  // The index summary names the active language.
  await page.click('#config-back')
  await expect(page.locator('.settings-index-view')).toBeVisible()
  await expect(page.locator('.settings-header h1')).toHaveText('Settings')
  await expect(page.locator('#settings-row-unit .settings-row-summary')).toContainText('English')

  // Following screens are English too.
  await page.click('#config-back')
  await expect(page.locator('h1')).toHaveText('New session')

  // The stored choice survives a restart, independent of the pinned German
  // browser language.
  await page.reload()
  await expect(page.locator('h1')).toHaveText('New session')
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
})

base('a fresh install detects an English browser and starts in English', async ({ page }) => {
  await pinBrowserLanguage(page, 'en-US')
  await page.goto('/')

  await expect(page.locator('h1')).toHaveText('New session')
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await expect.poll(() => readSettings(page).then((settings) => settings.language)).toBe('en')
})

test('English formats dates and decimals while user data stays untouched', async ({ page }) => {
  // Noon today in local time: the session always lands in the app's "today"
  // day bucket, whatever the run date and time zone.
  const START = todayAt(12, 0)
  const END = todayAt(12, 12)
  const startedAt = START.toISOString()
  const endedAt = END.toISOString()

  // The expected renderings come from the same Date the fixture stores, in both
  // languages: English proves the English format, German proves it did not leak.
  const enDateTime = formatIn('en', START, { dateStyle: 'medium', timeStyle: 'short' })
  const enTime = formatIn('en', START, { timeStyle: 'short' })
  const enDayMonth = formatIn('en', START, { month: 'short', day: 'numeric' })
  const deDate = formatIn('de', START, { dateStyle: 'medium' })
  const deDayMonth = formatIn('de', START, { day: '2-digit', month: '2-digit' })

  // Let the app create its database once, then seed one deterministic session.
  await page.goto('/')
  await seedHistory(page, {
    sessions: [
      {
        id: 'i18n-session',
        clubId: 'i18n-club',
        clubName: '7er Eisen',
        mode: 'carry',
        rangeMin: 100,
        rangeMax: 140,
        unit: 'yd',
        toleranceMode: 'absolute',
        tolerance: 5.5,
        toleranceUnit: 'yd',
        startedAt,
        endedAt,
        shots: [{ targetDistance: 120, actualDistance: 118, unit: 'yd' }],
      },
    ],
  })

  // Switch the UI language through the settings (the user path).
  await openSettings(page)
  await openUnit(page)
  await page.selectOption('#settings-language', 'en')
  await expect(page.locator('.settings-header h1')).toHaveText('Unit and threshold')

  // Summary: English date and dot decimal for the tolerance.
  await page.goto('/#/statistik/i18n-session')
  await expect(page.locator('.stats-view')).toBeVisible()
  await expect(page.locator('.stats-view h1')).toHaveText('Session summary')
  const identity = page.locator('.summary-identity-date')
  await expect(identity).toContainText(enDayMonth)
  await expect(identity).not.toContainText(deDayMonth)
  await expect(page.locator('.session-tolerance')).toContainText('±5.5 yd')
  await expect(page.locator('.session-tolerance')).not.toContainText('5,5')
  await expect(page.locator('.stats-unit')).toHaveText('Distances in yards')
  // User data (the club name) is not translated.
  await expect(page.locator('.summary-identity-club')).toHaveText('7er Eisen')

  // History row: English medium date/time, no German day group.
  await page.goto('/#/sessions')
  await expect(page.locator('.sessions-view')).toBeVisible()
  await expect(page.locator('.sessions-view h1')).toHaveText('Your sessions')
  const meta = page.locator('.session-item-meta').first()
  await expect(meta).toContainText(enDateTime)
  await expect(meta).toContainText(enTime)
  await expect(meta).not.toContainText(deDate)
  // The seeded session is today's, so it heads the newest day group.
  await expect(page.locator('.session-group-title').first()).toHaveText(todayTitleEn())

  // Data/export labels follow too (the CSV content itself stays English-only,
  // which is this change's explicit non-goal).
  await page.goto('/#/einstellungen/daten')
  await openData(page)
  await expect(page.locator('#export-all-csv')).toHaveText('Export all')
})
