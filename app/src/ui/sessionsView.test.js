import { describe, it, expect, vi } from 'vitest'
import { renderSessionsView, formatSessionDate, formatClock, groupSessions } from './sessionsView.js'
import { changeLanguage } from '../i18n/index.js'

function makeSession(overrides = {}) {
  return {
    id: 'session-1',
    clubId: 'club-1',
    clubName: 'SW',
    mode: 'carry',
    rangeMin: 60,
    rangeMax: 110,
    unit: 'yd',
    startedAt: '2026-10-31T10:30:00.000Z',
    endedAt: '2026-10-31T11:00:00.000Z',
    shotCount: 2,
    result: { kind: 'scored', label: '1 von 2 in Schwelle' },
    ...overrides,
  }
}

function makeHistoryStats(overrides = {}) {
  return {
    sessionCount: 1,
    shotCount: 2,
    scorableShotCount: 2,
    withinCount: 1,
    withinThresholdPercent: 50,
    unscoredShotCount: 0,
    openSessionCount: 0,
    hasUniformTolerance: true,
    toleranceLabel: '± 5 yd',
    ...overrides,
  }
}

function render(props) {
  return renderSessionsView({
    sessions: [makeSession()],
    settings: { unit: 'yd' },
    historyStats: makeHistoryStats(),
    hasClubs: true,
    onOpenSession: vi.fn(),
    onResumeSession: vi.fn(),
    onNewSession: vi.fn(),
    onCreateClub: vi.fn(),
    onOpenConfig: vi.fn(),
    onBack: vi.fn(),
    ...props,
  })
}

describe('sessionsView', () => {
  it('renders the session list with club, mode, range and its result', () => {
    const el = render()
    expect(el.textContent).toContain('Deine Sessions')
    expect(el.textContent).toContain('SW')
    expect(el.textContent).toContain('Carry')
    expect(el.textContent).toContain('60–110 yd')
    expect(el.querySelector('.session-item-result').textContent).toBe('1 von 2 in Schwelle')
  })

  it('calls onOpenSession for a completed session', () => {
    const onOpenSession = vi.fn()
    const onResumeSession = vi.fn()
    const session = makeSession()
    const el = render({ sessions: [session], onOpenSession, onResumeSession })
    el.querySelector('.session-item').click()
    expect(onOpenSession).toHaveBeenCalledWith(session)
    expect(onResumeSession).not.toHaveBeenCalled()
  })

  it('calls onNewSession, onOpenConfig and onBack', () => {
    const onNewSession = vi.fn()
    const onOpenConfig = vi.fn()
    const onBack = vi.fn()
    const el = render({ onNewSession, onOpenConfig, onBack })
    el.querySelector('#new-session').click()
    el.querySelector('#open-config').click()
    el.querySelector('#back-to-setup').click()
    expect(onNewSession).toHaveBeenCalled()
    expect(onOpenConfig).toHaveBeenCalled()
    expect(onBack).toHaveBeenCalled()
  })

  it('never renders undefined for a session without club name', () => {
    const el = render({ sessions: [makeSession({ clubName: undefined })] })
    expect(el.textContent).toContain('Unbekannter Schläger')
    expect(el.textContent).not.toContain('undefined')
  })

  it('uses the shared settings header with a compact chevron and focusable title', () => {
    const el = render()
    const header = el.querySelector('.view-header.settings-header')
    expect(header).not.toBeNull()

    const back = el.querySelector('#back-to-setup')
    expect(back.getAttribute('aria-label')).toBe('Zurück')
    expect(back.getAttribute('title')).toBe('Zurück')
    expect(back.textContent.trim()).toBe('←')

    const heading = header.querySelector('h1')
    expect(heading.textContent).toBe('Deine Sessions')
    expect(heading.getAttribute('tabindex')).toBe('-1')

    document.body.appendChild(el)
    heading.focus()
    expect(document.activeElement).toBe(heading)
    el.remove()
  })
})

describe('sessionsView live session', () => {
  it('marks an open row as running with the shot count', () => {
    const el = render({
      sessions: [makeSession({ endedAt: null, shotCount: 2, result: null })],
      historyStats: makeHistoryStats({ sessionCount: 0, shotCount: 0, withinThresholdPercent: null }),
    })
    const row = el.querySelector('.session-item')
    expect(row.classList.contains('session-item-is-live')).toBe(true)
    expect(row.querySelector('.session-item-live').textContent).toBe('Läuft · 2 Schläge')
    // The accessible name is the row text, so it says that the session runs.
    expect(row.textContent).toMatch(/läuft/i)
  })

  it('uses the singular for one shot', () => {
    const el = render({
      sessions: [makeSession({ endedAt: null, shotCount: 1, result: null })],
      historyStats: makeHistoryStats({ sessionCount: 0, shotCount: 0, withinThresholdPercent: null }),
    })
    expect(el.querySelector('.session-item-live').textContent).toBe('Läuft · 1 Schlag')
  })

  it('resumes an open row through onResumeSession, never the review', () => {
    const onOpenSession = vi.fn()
    const onResumeSession = vi.fn()
    const session = makeSession({ endedAt: null, result: null })
    const el = render({ sessions: [session], onOpenSession, onResumeSession })
    el.querySelector('.session-item').click()
    expect(onResumeSession).toHaveBeenCalledWith(session)
    expect(onOpenSession).not.toHaveBeenCalled()
  })

  it('renders the live banner with the local start time and resumes on click', () => {
    const onResumeSession = vi.fn()
    const startedAt = new Date(2026, 9, 31, 20, 20).toISOString()
    const live = makeSession({ endedAt: null, startedAt, result: null })
    const el = render({
      sessions: [live],
      historyStats: makeHistoryStats({ sessionCount: 0, shotCount: 0, withinThresholdPercent: null }),
      onResumeSession,
    })

    const banner = el.querySelector('#history-live-banner')
    expect(banner).not.toBeNull()
    expect(banner.tagName).toBe('BUTTON')
    expect(banner.textContent.trim()).toBe('Session läuft seit 20:20 · Fortsetzen')

    banner.click()
    expect(onResumeSession).toHaveBeenCalledWith(live)
  })

  it('names the newest open session in the banner and keeps both rows resumable', () => {
    const onResumeSession = vi.fn()
    const older = makeSession({
      id: 'session-older',
      endedAt: null,
      startedAt: new Date(2026, 9, 31, 18, 0).toISOString(),
      result: null,
    })
    const newer = makeSession({
      id: 'session-newer',
      endedAt: null,
      startedAt: new Date(2026, 9, 31, 21, 30).toISOString(),
      result: null,
    })
    const el = render({
      sessions: [older, newer],
      historyStats: makeHistoryStats({ sessionCount: 0, shotCount: 0, withinThresholdPercent: null }),
      onResumeSession,
    })

    expect(el.querySelector('#history-live-banner').textContent).toContain('21:30')
    const rows = el.querySelectorAll('.session-item')
    expect(rows).toHaveLength(2)
    rows[1].click()
    expect(onResumeSession).toHaveBeenCalledWith(older)
  })

  it('shows no banner without an open session', () => {
    const el = render()
    expect(el.querySelector('#history-live-banner')).toBeNull()
  })
})

describe('sessionsView KPI row', () => {
  it('renders the three cards with scope, basis and threshold', () => {
    const el = render({ historyStats: makeHistoryStats() })
    const cards = el.querySelectorAll('.history-stats .stat-card')
    expect(cards).toHaveLength(3)
    expect(cards[0].querySelector('.stat-label').textContent).toBe('Abgeschlossen')
    expect(cards[0].querySelector('.stat-value').textContent).toBe('1')
    expect(cards[1].querySelector('.stat-label').textContent).toBe('Schläge')
    expect(cards[1].querySelector('.stat-value').textContent).toBe('2')
    expect(cards[2].querySelector('.stat-label').textContent).toBe('Trefferquote')
    expect(cards[2].querySelector('.stat-value').textContent).toBe('50 %')
    expect(cards[2].querySelector('.stat-basis').textContent).toBe('1 von 2 Schlägen')
    expect(cards[2].querySelector('.stat-threshold').textContent).toBe('± 5 yd')
  })

  it('uses the singular shot in the basis and keeps the two-line label slot', () => {
    const el = render({
      historyStats: makeHistoryStats({ withinCount: 1, scorableShotCount: 1, withinThresholdPercent: 100 }),
    })
    expect(el.querySelector('.stat-basis').textContent).toBe('1 von 1 Schlag')
    expect(el.querySelectorAll('.history-stats .stat-label')).toHaveLength(3)
  })

  it('names mixed thresholds instead of one number', () => {
    const el = render({
      historyStats: makeHistoryStats({ hasUniformTolerance: false, toleranceLabel: null }),
    })
    expect(el.querySelector('.stat-threshold').textContent).toBe('Schwellen je Session')
  })

  it('shows the open session next to the cards as a scope line', () => {
    const el = render({
      historyStats: makeHistoryStats({ sessionCount: 2, openSessionCount: 1 }),
    })
    expect(el.querySelector('.history-scope').textContent).toBe('2 abgeschlossen · 1 offen')
  })

  it('omits the scope line without an open session', () => {
    const el = render()
    expect(el.querySelector('.history-scope')).toBeNull()
  })

  it('omits the KPI row without a completed session', () => {
    const el = render({
      sessions: [makeSession({ endedAt: null, result: null })],
      historyStats: makeHistoryStats({
        sessionCount: 0,
        shotCount: 0,
        scorableShotCount: 0,
        withinCount: 0,
        withinThresholdPercent: null,
      }),
    })
    expect(el.querySelector('.history-stats')).toBeNull()
    expect(el.querySelector('.session-item')).not.toBeNull()
  })

  it('shows the quiet legacy-data hint only when unscored shots exist', () => {
    const withLegacy = render({ historyStats: makeHistoryStats({ unscoredShotCount: 2 }) })
    const note = withLegacy.querySelector('.history-note')
    expect(note).not.toBeNull()
    expect(note.textContent).toBe('Altdaten ohne Schwelle zählen nur bei den Schlägen.')

    expect(render().querySelector('.history-note')).toBeNull()
  })

  it('shows a dash and an explained basis when nothing is scorable', () => {
    const el = render({
      historyStats: makeHistoryStats({
        scorableShotCount: 0,
        withinCount: 0,
        withinThresholdPercent: null,
        hasUniformTolerance: false,
        toleranceLabel: null,
      }),
    })
    const card = el.querySelectorAll('.stat-card')[2]
    expect(card.querySelector('.stat-value').textContent).toBe('–')
    expect(card.textContent).not.toContain('0 %')
    expect(card.querySelector('.stat-basis').textContent).toBe('keine bewertbaren Schläge')
    expect(card.querySelector('.stat-threshold')).toBeNull()
  })
})

describe('sessionsView empty state', () => {
  it('explains the first session when clubs exist', () => {
    const el = render({ sessions: [], historyStats: makeHistoryStats({ sessionCount: 0 }) })
    const empty = el.querySelector('.empty-session')
    expect(empty).not.toBeNull()
    expect(empty.textContent).toContain('Noch keine Sessions')
    expect(empty.textContent).toContain(
      'Eine Session trainiert die Ziel-Distanzen eines Schlägers. Danach siehst du hier Trefferquote und Verlauf.'
    )
    expect(empty.textContent).toContain('Starte deine erste Session – die App sagt die Distanz an.')
    expect(el.querySelector('#new-session').textContent).toBe('Neue Session')
    expect(el.querySelector('#create-first-club')).toBeNull()
    expect(el.querySelector('#open-config')).not.toBeNull()
  })

  it('leads to the club screen when no club exists', () => {
    const onCreateClub = vi.fn()
    const el = render({
      sessions: [],
      hasClubs: false,
      historyStats: makeHistoryStats({ sessionCount: 0 }),
      onCreateClub,
    })
    expect(el.querySelector('.empty-session').textContent).toContain(
      'Lege zuerst einen Schläger an. Ohne Schläger kann keine Session starten.'
    )
    expect(el.querySelector('#new-session')).toBeNull()

    const action = el.querySelector('#create-first-club')
    expect(action.textContent).toBe('Ersten Schläger anlegen')
    action.click()
    expect(onCreateClub).toHaveBeenCalled()
    // "Einstellungen" stays reachable as the secondary action.
    expect(el.querySelector('#open-config')).not.toBeNull()
  })
})

describe('sessionsView rows and grouping', () => {
  it('renders the result variants of completed rows', () => {
    const el = render({
      sessions: [
        makeSession({ id: 'a', result: { kind: 'scored', label: '8 von 10 in Schwelle' } }),
        makeSession({ id: 'b', result: { kind: 'legacy', label: '3 Schläge · ohne Schwelle' } }),
        makeSession({ id: 'c', result: { kind: 'empty', label: 'keine Schläge' } }),
      ],
      historyStats: makeHistoryStats({ sessionCount: 3 }),
    })
    const labels = Array.from(el.querySelectorAll('.session-item-result')).map((node) =>
      node.textContent.trim()
    )
    expect(labels).toEqual(['8 von 10 in Schwelle', '3 Schläge · ohne Schwelle', 'keine Schläge'])
  })

  it('groups by local day with Neueste active by default', () => {
    const now = new Date(2026, 10, 28, 12, 0)
    const el = render({
      now,
      sessions: [
        makeSession({ id: 'today', startedAt: new Date(2026, 10, 28, 9, 0).toISOString() }),
        makeSession({ id: 'yesterday', startedAt: new Date(2026, 10, 27, 9, 0).toISOString() }),
        makeSession({ id: 'week', startedAt: new Date(2026, 10, 25, 9, 0).toISOString() }),
        makeSession({ id: 'older', startedAt: new Date(2026, 10, 10, 9, 0).toISOString() }),
      ],
      historyStats: makeHistoryStats({ sessionCount: 4 }),
    })

    const titles = Array.from(el.querySelectorAll('.session-group-title')).map((node) =>
      node.textContent.trim()
    )
    expect(titles).toEqual(['Heute', 'Gestern', 'Diese Woche', 'Älter'])
    const pressed = el.querySelector('.history-group-btn[aria-pressed="true"]')
    expect(pressed.textContent).toBe('Neueste')
    // Inside a group the newest session stays first.
    const todayRows = el.querySelectorAll('.session-group .session-item')
    expect(todayRows[0].dataset.sessionId).toBe('today')
  })

  it('regroups by club and keeps the group with the newest session on top', () => {
    const el = render({
      sessions: [
        makeSession({
          id: 'pw-new',
          clubName: 'PW',
          startedAt: '2026-10-31T12:00:00.000Z',
        }),
        makeSession({
          id: 'nine-old',
          clubName: '9i',
          startedAt: '2026-10-30T12:00:00.000Z',
        }),
        makeSession({
          id: 'pw-old',
          clubName: 'PW',
          startedAt: '2026-10-29T12:00:00.000Z',
        }),
      ],
      historyStats: makeHistoryStats({ sessionCount: 3 }),
    })

    const clubButton = el.querySelector('[data-grouping="club"]')
    clubButton.click()

    expect(clubButton.getAttribute('aria-pressed')).toBe('true')
    expect(el.querySelector('[data-grouping="recent"]').getAttribute('aria-pressed')).toBe('false')

    const titles = Array.from(el.querySelectorAll('.session-group-title')).map((node) =>
      node.textContent.trim()
    )
    expect(titles).toEqual(['PW', '9i'])
    const pwRows = Array.from(el.querySelectorAll('.session-group')[0].querySelectorAll('.session-item'))
    expect(pwRows.map((row) => row.dataset.sessionId)).toEqual(['pw-new', 'pw-old'])
  })

  it('does not persist the grouping choice across renders', () => {
    const sessions = [makeSession({ id: 'a', clubName: 'PW' })]
    const first = render({ sessions })
    first.querySelector('[data-grouping="club"]').click()

    const second = render({ sessions })
    expect(second.querySelector('[data-grouping="recent"]').getAttribute('aria-pressed')).toBe('true')
  })

  it('omits the segment control in the empty state', () => {
    const el = render({ sessions: [], historyStats: makeHistoryStats({ sessionCount: 0 }) })
    expect(el.querySelector('.history-grouping')).toBeNull()
  })
})

describe('formatSessionDate', () => {
  it('formats a valid ISO date in German locale', () => {
    expect(formatSessionDate('2026-10-31T10:30:00.000Z')).toMatch(/31\.10\.2026/)
  })

  it('handles missing or invalid input', () => {
    expect(formatSessionDate(null)).toBe('Unbekanntes Datum')
    expect(formatSessionDate('not-a-date')).toBe('Unbekanntes Datum')
  })
})

describe('formatClock', () => {
  it('formats the local start time with two digits', () => {
    expect(formatClock(new Date(2026, 9, 31, 8, 5).toISOString())).toBe('08:05')
    expect(formatClock(new Date(2026, 9, 31, 20, 20).toISOString())).toBe('20:20')
  })

  it('handles missing or invalid input', () => {
    expect(formatClock(null)).toBe('')
    expect(formatClock('not-a-date')).toBe('')
  })
})

describe('groupSessions', () => {
  it('returns only non-empty day groups in fixed order', () => {
    const now = new Date(2026, 10, 28, 12, 0)
    const groups = groupSessions(
      [
        makeSession({ id: 'older', startedAt: new Date(2026, 10, 1, 9, 0).toISOString() }),
        makeSession({ id: 'today', startedAt: new Date(2026, 10, 28, 8, 0).toISOString() }),
      ],
      'recent',
      now
    )
    expect(groups.map((group) => group.title)).toEqual(['Heute', 'Älter'])
    expect(groups[1].sessions.map((session) => session.id)).toEqual(['older'])
  })

  it('groups unknown clubs under the fallback name', () => {
    const groups = groupSessions(
      [makeSession({ clubName: undefined, startedAt: '2026-10-31T10:00:00.000Z' })],
      'club'
    )
    expect(groups.map((group) => group.title)).toEqual(['Unbekannter Schläger'])
  })
})

describe('sessionsView club name (untrusted)', () => {
  it('renders a markup payload as literal text, without markup', () => {
    const payload = '<img src=x onerror="window.__xss=1">'
    const el = render({ sessions: [makeSession({ clubName: payload })] })

    const title = el.querySelector('.session-item-title')
    expect(title.textContent).toBe(payload)
    expect(el.querySelector('.session-item img')).toBeNull()
    expect(el.querySelector('.session-item svg')).toBeNull()
    expect(window.__xss).toBeUndefined()
  })

  it('keeps a quote payload inside the row button and its data attribute', () => {
    const payload = '" onfocus="window.__xss=2'
    const id = 's" data-x="1'
    const el = render({ sessions: [makeSession({ id, clubName: payload })] })

    const button = el.querySelector('.session-item')
    // The accessible name is the button text: it must carry the full name.
    expect(button.textContent).toContain(payload)
    expect(button.dataset.sessionId).toBe(id)
    expect(button.getAttribute('data-x')).toBeNull()
    expect(window.__xss).toBeUndefined()
  })
})

describe('sessionsView in English', () => {
  it('renders headings, day groups and dates in English', async () => {
    await changeLanguage('en')
    const el = render({})

    expect(el.querySelector('h1').textContent).toBe('Your sessions')
    expect(el.querySelector('[data-grouping="recent"]').textContent).toBe('Newest')
    expect(el.querySelector('[data-grouping="club"]').textContent).toBe('By club')
    expect(el.querySelector('.history-stats .stat-label').textContent).toBe('Completed')
    expect(formatSessionDate('2026-10-31T10:30:00.000Z')).toMatch(/Oct 3[01], 2026/)
    expect(formatSessionDate(null)).toBe('Unknown date')
    expect(el.textContent).not.toContain('Deine Sessions')
  })

  it('localizes the clubs group title for a session without a club name', async () => {
    await changeLanguage('en')
    const groups = groupSessions([makeSession({ clubName: null })], 'club')
    expect(groups[0].title).toBe('Unknown club')
  })
})
