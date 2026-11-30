import { test, expect } from './helpers/lang.js'
import { installVoiceMocks, startSession } from './helpers/voiceMocks.js'
import { openSettings, addClub, readStore } from './helpers/settings.js'
import { localTimestamp, readSession, seedHistory } from './helpers/sessionData.js'

// The history hub is a phone surface: navigation, KPI scope and the 200 % text
// layout only mean something at iPhone width.
test.use({ viewport: { width: 390, height: 844 } })

/** Current fragment of the address bar ('' for the setup route). */
function fragment(page) {
  return page.evaluate(() => location.hash)
}

/** Installs the voice mocks and creates the club a session start needs. */
async function prepareWithClub(page) {
  await installVoiceMocks(page)
  await openSettings(page)
  await addClub(page)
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

/** Writes fixtures into IndexedDB, reloads and opens the hub on its route. */
async function seedAndOpenHub(page, fixture) {
  await page.goto('/')
  await expect(page.locator('.setup-view')).toBeVisible()
  await seedHistory(page, fixture)
  await page.goto('/#/sessions')
  await expect(page.locator('.sessions-view')).toBeVisible()
}

/** Records one pre-filled shot in the open session (keeps the numpad up). */
async function confirmPrefilledShot(page) {
  await page.click('#submit-input')
  await expect(page.locator('.confirm-value')).toBeVisible()
  await page.click('#confirm-shot')
  await expect(page.locator('.numpad')).toBeVisible({ timeout: 5000 })
}

/** Starts a live session, stores one shot and leaves it open via browser Back. */
async function startOpenSessionWithShot(page) {
  await startSession(page)
  const hash = await fragment(page)
  expect(hash).toMatch(/^#\/session\/.+/)
  const sessionId = decodeURIComponent(hash.split('/').pop())
  await confirmPrefilledShot(page)
  await page.goBack()
  await expect(page.locator('.setup-view')).toBeVisible()
  return sessionId
}

const CLUB = {
  id: 'club-1',
  name: 'SW',
  minDistance: 60,
  maxDistance: 110,
  unit: 'yd',
}

/** A completed session with deterministic shots; one inside, one outside. */
function completedSession({ id, clubName = 'SW', daysAgo = 1, hour = 9, tolerance = 5, shots }) {
  return {
    id,
    clubId: CLUB.id,
    clubName,
    mode: 'carry',
    rangeMin: 60,
    rangeMax: 110,
    unit: 'yd',
    toleranceMode: 'absolute',
    tolerance,
    toleranceUnit: 'yd',
    startedAt: localTimestamp(daysAgo, hour, 0),
    endedAt: localTimestamp(daysAgo, hour + 1, 0),
    shots:
      shots ??
      [
        { targetDistance: 80, actualDistance: 78, unit: 'yd' },
        { targetDistance: 80, actualDistance: 60, unit: 'yd' },
      ],
  }
}

test.describe('Live-Session im Verlauf', () => {
  test('die offene Zeile setzt die Session fort statt eine Review zu öffnen', async ({ page }) => {
    await prepareWithClub(page)
    const sessionId = await startOpenSessionWithShot(page)

    await openHubFromSetup(page)

    const liveRow = page.locator('.session-item-is-live')
    await expect(liveRow).toHaveCount(1)
    await expect(liveRow.locator('.session-item-live')).toHaveText('Läuft · 1 Schlag')
    await expect(liveRow).toContainText(/läuft/i)

    await liveRow.click()

    await expect(page.locator('.numpad')).toBeVisible()
    expect(await fragment(page)).toBe(`#/session/${sessionId}`)
    await expect(page.locator('.stats-view')).toHaveCount(0)
    expect((await readSession(page, sessionId)).endedAt).toBeNull()
    // The stored shot survived the resume; the session was not restarted.
    const shots = await readStore(page, 'shots')
    expect(shots.filter((shot) => shot.sessionId === sessionId)).toHaveLength(1)
  })

  test('das Banner setzt die neueste offene Session fort', async ({ page }) => {
    await prepareWithClub(page)
    const sessionId = await startOpenSessionWithShot(page)

    await openHubFromSetup(page)

    const banner = page.locator('#history-live-banner')
    await expect(banner).toBeVisible()
    await expect(banner).toHaveText(/Session läuft seit \d{2}:\d{2} · Fortsetzen/)

    await banner.click()

    await expect(page.locator('.numpad')).toBeVisible()
    expect(await fragment(page)).toBe(`#/session/${sessionId}`)
    await expect(page.locator('.stats-view')).toHaveCount(0)
    expect((await readSession(page, sessionId)).endedAt).toBeNull()
  })

  test('ohne offene Session erscheint kein Banner', async ({ page }) => {
    await seedAndOpenHub(page, {
      clubs: [CLUB],
      sessions: [completedSession({ id: 'done-1' })],
    })

    await expect(page.locator('.session-item')).toHaveCount(1)
    await expect(page.locator('#history-live-banner')).toHaveCount(0)
  })
})

test.describe('Kennzahlen im Verlauf', () => {
  test('die KPI zählt abgeschlossene Sessions und weist die offene aus', async ({ page }) => {
    await installVoiceMocks(page)
    await page.goto('/')
    await expect(page.locator('.setup-view')).toBeVisible()
    await seedHistory(page, {
      clubs: [CLUB],
      sessions: [
        completedSession({
          id: 'done-1',
          daysAgo: 2,
          shots: [{ targetDistance: 80, actualDistance: 78, unit: 'yd' }],
        }),
        completedSession({
          id: 'done-2',
          daysAgo: 1,
          shots: [{ targetDistance: 80, actualDistance: 78, unit: 'yd' }],
        }),
      ],
    })
    await page.reload()
    await expect(page.locator('.setup-view')).toBeVisible()

    // Third session: started through the real UI and left open with one shot.
    await startSession(page)
    await confirmPrefilledShot(page)
    await page.goBack()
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

    await expect(page.locator('.history-scope')).toHaveText('2 abgeschlossen · 1 offen')
    await expect(page.locator('.session-item-live')).toHaveText('Läuft · 1 Schlag')
  })

  test('die Trefferquote nennt Basis und einheitliche Schwelle', async ({ page }) => {
    await seedAndOpenHub(page, {
      clubs: [CLUB],
      sessions: [completedSession({ id: 'done-1', tolerance: 5 })],
    })

    const card = page.locator('.history-stats .stat-card').nth(2)
    await expect(card.locator('.stat-value')).toHaveText('50 %')
    await expect(card.locator('.stat-basis')).toHaveText('1 von 2 Schlägen')
    await expect(card.locator('.stat-threshold')).toHaveText('± 5 yd')
  })

  test('gemischte Schwellen werden als solche benannt', async ({ page }) => {
    await seedAndOpenHub(page, {
      clubs: [CLUB],
      sessions: [
        completedSession({ id: 'done-1', daysAgo: 2, tolerance: 5 }),
        completedSession({ id: 'done-2', daysAgo: 1, tolerance: 10 }),
      ],
    })

    const card = page.locator('.history-stats .stat-card').nth(2)
    await expect(card.locator('.stat-threshold')).toHaveText('Schwellen je Session')
    await expect(card).not.toContainText('± 5 yd')
    await expect(card).not.toContainText('± 10 yd')
  })

  test('jede abgeschlossene Zeile trägt ihr Ergebnis', async ({ page }) => {
    await seedAndOpenHub(page, {
      clubs: [CLUB],
      sessions: [completedSession({ id: 'done-1' })],
    })

    await expect(page.locator('.session-item-result')).toHaveText('1 von 2 in Schwelle')
  })

  test('eine abgeschlossene Zeile öffnet weiterhin die Zusammenfassung', async ({ page }) => {
    await seedAndOpenHub(page, {
      clubs: [CLUB],
      sessions: [completedSession({ id: 'done-1' })],
    })

    await page.locator('.session-item').click()

    await expect(page.locator('.stats-view')).toBeVisible()
    expect(await fragment(page)).toBe('#/statistik/done-1')
  })
})

test.describe('Gruppierung im Verlauf', () => {
  test('Neueste gruppiert nach Tag, Schläger gruppiert nach Schläger', async ({ page }) => {
    await seedAndOpenHub(page, {
      clubs: [CLUB],
      sessions: [
        completedSession({ id: 'today', clubName: '9i', daysAgo: 0, hour: 8 }),
        completedSession({ id: 'yesterday', clubName: 'PW', daysAgo: 1, hour: 8 }),
        completedSession({ id: 'week', clubName: '9i', daysAgo: 3, hour: 8 }),
        completedSession({ id: 'older', clubName: 'PW', daysAgo: 10, hour: 8 }),
      ],
    })

    await expect(page.locator('.history-group-btn[aria-pressed="true"]')).toHaveText('Neueste')
    await expect(page.locator('.session-group-title')).toHaveText([
      'Heute',
      'Gestern',
      'Diese Woche',
      'Älter',
    ])

    await page.click('.history-group-btn[data-grouping="club"]')

    await expect(page.locator('.history-group-btn[data-grouping="club"]')).toHaveAttribute(
      'aria-pressed',
      'true'
    )
    // The group of the newest session (9i, today) leads.
    await expect(page.locator('.session-group-title')).toHaveText(['9i', 'PW'])
    await expect(page.locator('.session-group').first().locator('.session-item').first()).toHaveAttribute(
      'data-session-id',
      'today'
    )
  })
})

test.describe('Leerzustand im Verlauf', () => {
  test('mit Schlägern erklärt der Leerzustand den ersten Start', async ({ page }) => {
    await prepareWithClub(page)
    await backToSetup(page)
    await openHubFromSetup(page)

    const empty = page.locator('.sessions-view .empty-session')
    await expect(empty).toContainText('Noch keine Sessions')
    await expect(empty).toContainText(
      'Eine Session trainiert die Ziel-Distanzen eines Schlägers. Danach siehst du hier Trefferquote und Verlauf.'
    )
    await expect(empty).toContainText('Starte deine erste Session – die App sagt die Distanz an.')
    await expect(page.locator('#new-session')).toHaveText('Neue Session')
    await expect(page.locator('#create-first-club')).toHaveCount(0)
  })

  test('ohne Schläger führt der Leerzustand zur Schläger-Seite', async ({ page }) => {
    await installVoiceMocks(page)
    await page.goto('/')
    await expect(page.locator('.setup-view')).toBeVisible()
    await openHubFromSetup(page)

    await expect(page.locator('.sessions-view .empty-session')).toContainText(
      'Lege zuerst einen Schläger an. Ohne Schläger kann keine Session starten.'
    )
    await expect(page.locator('#new-session')).toHaveCount(0)

    await page.click('#create-first-club')

    await expect(page.locator('.bag-view')).toBeVisible()
    expect(await fragment(page)).toBe('#/einstellungen/schlaeger')
    // The way back leads into the overview.
    await page.click('#config-back')
    await expect(page.locator('.sessions-view')).toBeVisible()
    expect(await fragment(page)).toBe('#/sessions')
  })
})

test.describe('200 % Textgröße im Verlauf', () => {
  /** Nine completed sessions across all four day groups. */
  const nineSessions = Array.from({ length: 9 }, (_, index) =>
    completedSession({
      id: `session-${index + 1}`,
      clubName: index % 2 === 0 ? '9i' : 'PW',
      daysAgo: index,
      hour: 8,
      shots: [{ targetDistance: 80, actualDistance: 78, unit: 'yd' }],
    })
  )

  test('die KPI steht bei 390 px auf einer Grundlinie und stapelt bei 200 %', async ({ page }) => {
    await seedAndOpenHub(page, { clubs: [CLUB], sessions: nineSessions })

    const normal = await page.evaluate(() => {
      const cardBoxes = Array.from(document.querySelectorAll('.history-stats .stat-card')).map(
        (card) => card.getBoundingClientRect()
      )
      const values = Array.from(document.querySelectorAll('.history-stats .stat-value')).map(
        (value) => value.getBoundingClientRect()
      )
      return {
        cards: cardBoxes.map((box) => ({ x: box.x, y: box.y, right: box.right })),
        values: values.map((box) => box.top),
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      }
    })

    expect(normal.cards).toHaveLength(3)
    // Three cards in one row …
    expect(Math.abs(normal.cards[0].y - normal.cards[2].y)).toBeLessThanOrEqual(1)
    // … values on one baseline, inside the 16 px gutter.
    expect(Math.abs(normal.values[0] - normal.values[2])).toBeLessThanOrEqual(1)
    for (const card of normal.cards) {
      expect(card.x).toBeGreaterThanOrEqual(15)
      expect(card.right).toBeLessThanOrEqual(375)
    }
    expect(normal.scrollWidth).toBe(normal.clientWidth)

    await page.evaluate(() => {
      document.documentElement.style.fontSize = '32px'
    })

    const large = await page.evaluate(() => {
      const cards = Array.from(document.querySelectorAll('.history-stats .stat-card')).map((card) => {
        const box = card.getBoundingClientRect()
        return { x: box.x, y: box.y, right: box.right }
      })
      const labels = Array.from(document.querySelectorAll('.history-stats .stat-label')).map(
        (label) => label.scrollWidth <= label.clientWidth + 1
      )
      return {
        cards,
        labels,
        rows: document.querySelectorAll('.session-item').length,
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      }
    })

    // One column: each card below the previous, full width inside the gutter.
    expect(large.cards[1].y).toBeGreaterThan(large.cards[0].y)
    expect(large.cards[2].y).toBeGreaterThan(large.cards[1].y)
    for (const card of large.cards) {
      expect(card.x).toBeGreaterThanOrEqual(15)
      expect(card.right).toBeLessThanOrEqual(375)
    }
    expect(large.labels.every(Boolean)).toBe(true)
    expect(large.rows).toBe(9)
    expect(large.scrollWidth).toBe(large.clientWidth)
  })

  test('der Titel überlappt den Chevron bei 200 % nicht', async ({ page }) => {
    await seedAndOpenHub(page, { clubs: [CLUB], sessions: nineSessions })

    await page.evaluate(() => {
      document.documentElement.style.fontSize = '32px'
    })

    const geometry = await page.evaluate(() => {
      const header = document.querySelector('.sessions-view .view-header')
      const back = document.querySelector('#back-to-setup')
      const title = header.querySelector('h1')
      const range = document.createRange()
      range.selectNodeContents(title)
      const titleBox = title.getBoundingClientRect()
      const textBox = range.getBoundingClientRect()
      const backBox = back.getBoundingClientRect()
      return {
        backRight: backBox.right,
        textLeft: textBox.left,
        textRight: textBox.right,
        fullyVisible: textBox.left >= titleBox.left - 0.5 && textBox.right <= titleBox.right + 0.5,
        lines: titleBox.height / parseFloat(getComputedStyle(title).lineHeight),
        whiteSpace: getComputedStyle(title).whiteSpace,
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      }
    })

    // The chevron ends before the visible title text …
    expect(geometry.backRight).toBeLessThanOrEqual(geometry.textLeft)
    // … which stays complete and on one line.
    expect(geometry.fullyVisible).toBe(true)
    expect(geometry.whiteSpace).toBe('nowrap')
    expect(geometry.lines).toBeLessThanOrEqual(1.01)
    expect(geometry.scrollWidth).toBe(geometry.clientWidth)
  })

  test('320 px und neun Zeilen bleiben bei 200 % ohne horizontalen Überlauf', async ({ page }) => {
    await seedAndOpenHub(page, { clubs: [CLUB], sessions: nineSessions })

    await page.setViewportSize({ width: 320, height: 568 })

    const narrow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
      labels: Array.from(document.querySelectorAll('.history-stats .stat-label')).map(
        (label) => label.scrollWidth <= label.clientWidth + 1
      ),
      cardTops: Array.from(document.querySelectorAll('.history-stats .stat-card')).map(
        (card) => card.getBoundingClientRect().top
      ),
    }))

    expect(narrow.scrollWidth).toBe(narrow.clientWidth)
    expect(narrow.labels.every(Boolean)).toBe(true)
    // 320 px still shows the three cards in one row.
    expect(Math.abs(narrow.cardTops[0] - narrow.cardTops[2])).toBeLessThanOrEqual(1)

    await page.setViewportSize({ width: 390, height: 844 })
    await page.evaluate(() => {
      document.documentElement.style.fontSize = '32px'
    })

    const large = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
      rows: document.querySelectorAll('.session-item').length,
    }))

    expect(large.rows).toBe(9)
    expect(large.scrollWidth).toBe(large.clientWidth)
  })
})
