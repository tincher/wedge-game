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

function render(props) {
  return renderSessionsView({
    sessions: [makeSession()],
    settings: { unit: 'yd' },
    onOpenSession: vi.fn(),
    onNewSession: vi.fn(),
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
    const el = render({ sessions: [] })
    expect(el.textContent).toContain('Noch keine Sessions vorhanden.')
  })

  it('calls onOpenSession with the clicked session', () => {
    const onOpenSession = vi.fn()
    const session = makeSession()
    const el = render({ sessions: [session], onOpenSession })
    el.querySelector('.session-item').click()
    expect(onOpenSession).toHaveBeenCalledWith(session)
  })

  it('calls onNewSession and onBack', () => {
    const onNewSession = vi.fn()
    const onBack = vi.fn()
    const el = render({ onNewSession, onBack })
    el.querySelector('#new-session').click()
    el.querySelector('#back-to-setup').click()
    expect(onNewSession).toHaveBeenCalled()
    expect(onBack).toHaveBeenCalled()
  })

  it('never renders undefined for a session without club name', () => {
    const el = render({ sessions: [makeSession({ clubName: undefined })] })
    expect(el.textContent).toContain('Unbekannter Schläger')
    expect(el.textContent).not.toContain('undefined')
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
