import { test, expect } from './helpers/lang.js'
import { installVoiceMocks } from './helpers/voiceMocks.js'
import { seedSecurityData } from './helpers/securityData.js'

// The summary explains its hit rate to a beginner: the card carries the hub's
// name, names the session threshold in the display unit, and keeps the one
// sentence available to screenreaders after the first visit.
test.use({ viewport: { width: 390, height: 844 } })

const NOW = '2026-11-29T10:00:00.000Z'
const EXPLANATION = 'Sie zählt die Schläge, die innerhalb der Schwelle am Ziel liegen.'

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

function hitrateCard(page) {
  return page.locator('.stats-view .stat-card-hitrate')
}

test.beforeEach(async ({ page }) => {
  await installVoiceMocks(page)
})

test('names the hit rate, its converted threshold and explains it once', async ({ page }) => {
  const session = makeSession('session-m', { unit: 'm', tolerance: 5, toleranceUnit: 'm' })
  const shot = makeShot('shot-1', session.id, {
    unit: 'm',
    targetDistance: 60,
    actualDistance: 65,
  })

  await loadAndSeed(page, { sessions: [session], shots: [shot] })

  const card = hitrateCard(page)
  await expect(card.locator('.stat-label')).toHaveText('Trefferquote')
  await expect(card.locator('.stat-value')).toHaveText('100 %')
  await expect(card.locator('.stat-threshold')).toHaveText('innerhalb 5,5 yd')

  // The group is named by the label and described by the explanation.
  await expect(card).toHaveAttribute('role', 'group')
  await expect(card).toHaveAttribute('aria-labelledby', 'hitrate-label')
  await expect(card).toHaveAttribute('aria-describedby', 'hitrate-explanation')
  const explanation = page.locator('#hitrate-explanation')
  await expect(explanation).toHaveText(EXPLANATION)
  await expect(explanation).not.toHaveClass(/sr-only/)

  // A reload keeps the local marker: no visible sentence any more, but the
  // description stays in the DOM for screenreaders.
  await page.reload()
  await expect(page.locator('.stats-view')).toBeVisible()

  const reloadedCard = hitrateCard(page)
  const reloadedExplanation = page.locator('#hitrate-explanation')
  await expect(reloadedCard).toHaveAttribute('aria-describedby', 'hitrate-explanation')
  await expect(reloadedExplanation).toHaveText(EXPLANATION)
  await expect(reloadedExplanation).toHaveClass(/sr-only/)
  const hiddenBox = await reloadedExplanation.boundingBox()
  expect(hiddenBox.width).toBeLessThanOrEqual(1)
  expect(hiddenBox.height).toBeLessThanOrEqual(1)
})

test('names a percent threshold without a distance unit', async ({ page }) => {
  const session = makeSession('session-percent', {
    toleranceMode: 'percent',
    tolerance: 10,
    toleranceUnit: 'yd',
  })
  const shot = makeShot('shot-1', session.id, { targetDistance: 80, actualDistance: 74 })

  await loadAndSeed(page, { sessions: [session], shots: [shot] })

  await expect(hitrateCard(page).locator('.stat-threshold')).toHaveText(
    'innerhalb 10 % der Ziel-Distanz'
  )
})

test('shows no invented hit rate for legacy sessions without a threshold', async ({ page }) => {
  const { toleranceMode, tolerance, toleranceUnit, ...legacy } = makeSession('session-legacy')
  const shot = makeShot('shot-1', legacy.id)

  await loadAndSeed(page, { sessions: [legacy], shots: [shot] })

  const card = hitrateCard(page)
  await expect(card.locator('.stat-label')).toHaveText('Trefferquote')
  await expect(card.locator('.stat-value')).toHaveText('–')
  await expect(card.locator('.stat-threshold')).toHaveText('ohne Schwelle')
  await expect(card.locator('.stat-explanation')).toHaveCount(0)
  await expect(card).not.toHaveAttribute('aria-describedby')
  await expect(page.locator('.session-tolerance')).toHaveText('Toleranz: nicht gespeichert')
})

test('stays readable at 320 px and at 200 % text without horizontal scrolling', async ({
  page,
}) => {
  const session = makeSession('session-layout')
  const shots = Array.from({ length: 4 }, (_, index) =>
    makeShot(`shot-${index + 1}`, session.id)
  )

  await loadAndSeed(page, { sessions: [session], shots })

  await page.setViewportSize({ width: 320, height: 568 })
  await page.evaluate(() => {
    document.documentElement.style.fontSize = ''
  })

  const narrow = await page.evaluate(() => {
    const card = document.querySelector('.stat-card-hitrate')
    const box = card.getBoundingClientRect()
    return {
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
      cardRight: box.right,
      cardLeft: box.left,
      cardScrollWidth: card.scrollWidth,
      cardClientWidth: card.clientWidth,
    }
  })
  expect(narrow.scrollWidth).toBe(narrow.clientWidth)
  expect(narrow.cardLeft).toBeGreaterThanOrEqual(0)
  expect(narrow.cardRight).toBeLessThanOrEqual(narrow.clientWidth)
  expect(narrow.cardScrollWidth).toBeLessThanOrEqual(narrow.cardClientWidth + 1)

  await page.setViewportSize({ width: 390, height: 844 })
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '32px'
  })

  const large = await page.evaluate(() => {
    const card = document.querySelector('.stat-card-hitrate')
    const box = card.getBoundingClientRect()
    return {
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
      cardRight: box.right,
      cardLeft: box.left,
      cardScrollWidth: card.scrollWidth,
      cardClientWidth: card.clientWidth,
    }
  })
  expect(large.scrollWidth).toBe(large.clientWidth)
  expect(large.cardLeft).toBeGreaterThanOrEqual(0)
  expect(large.cardRight).toBeLessThanOrEqual(large.clientWidth)
  expect(large.cardScrollWidth).toBeLessThanOrEqual(large.cardClientWidth + 1)
})
