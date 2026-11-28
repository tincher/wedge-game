import { describe, it, expect, vi } from 'vitest'
import { renderSessionsView, formatSessionDate } from './sessionsView.js'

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
    shotCount: 12,
    ...overrides,
  }
}

function makeHistoryStats(overrides = {}) {
  return {
    sessionCount: 1,
    shotCount: 12,
    withinThresholdPercent: 75,
    unscoredShotCount: 0,
    ...overrides,
  }
}

function render(props) {
  return renderSessionsView({
    sessions: [makeSession()],
    settings: { unit: 'yd' },
    historyStats: makeHistoryStats(),
    onOpenSession: vi.fn(),
    onNewSession: vi.fn(),
    onOpenConfig: vi.fn(),
    onBack: vi.fn(),
    ...props,
  })
}

describe('sessionsView', () => {
  it('renders the session list with club, mode, range and shot count', () => {
    const el = render()
    expect(el.textContent).toContain('Deine Sessions')
    expect(el.textContent).toContain('SW')
    expect(el.textContent).toContain('Carry')
    expect(el.textContent).toContain('60–110 yd')
    expect(el.textContent).toContain('12 Schläge')
  })

  it('shows an empty hint when there are no sessions', () => {
    const el = render({ sessions: [], historyStats: makeHistoryStats({ sessionCount: 0 }) })
    expect(el.textContent).toContain('Noch keine Sessions vorhanden.')
  })

  it('calls onOpenSession with the clicked session', () => {
    const onOpenSession = vi.fn()
    const session = makeSession()
    const el = render({ sessions: [session], onOpenSession })
    el.querySelector('.session-item').click()
    expect(onOpenSession).toHaveBeenCalledWith(session)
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

  it('renders the three KPI cards from the computed history stats', () => {
    const el = render({ historyStats: makeHistoryStats() })
    const cards = el.querySelectorAll('.history-stats .stat-card')
    expect(cards).toHaveLength(3)
    expect(cards[0].textContent).toContain('Sessions')
    expect(cards[0].textContent).toContain('1')
    expect(cards[1].textContent).toContain('Schläge')
    expect(cards[1].textContent).toContain('12')
    expect(cards[2].textContent).toContain('Innerhalb Schwelle')
    expect(cards[2].textContent).toContain('75 %')
    // The row sits above the list.
    expect(el.querySelector('.history-stats + .sessions-list')).not.toBeNull()
  })

  it('omits the KPI row without a completed session', () => {
    const el = render({
      sessions: [makeSession({ endedAt: null })],
      historyStats: makeHistoryStats({ sessionCount: 0, shotCount: 0, withinThresholdPercent: null }),
    })
    expect(el.querySelector('.history-stats')).toBeNull()
    expect(el.querySelector('.session-item')).not.toBeNull()
  })

  it('shows the quiet legacy-data hint only when unscored shots exist', () => {
    const withLegacy = render({ historyStats: makeHistoryStats({ unscoredShotCount: 2 }) })
    const note = withLegacy.querySelector('.history-note')
    expect(note).not.toBeNull()
    expect(note.textContent).toBe('Altdaten ohne Schwelle zählen nur bei den Schlägen.')

    const withoutLegacy = render()
    expect(withoutLegacy.querySelector('.history-note')).toBeNull()
  })

  it('shows a dash instead of 0 % when nothing is scorable', () => {
    const el = render({ historyStats: makeHistoryStats({ withinThresholdPercent: null }) })
    expect(el.querySelectorAll('.stat-card')[2].textContent).toContain('–')
    expect(el.querySelectorAll('.stat-card')[2].textContent).not.toContain('0 %')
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
