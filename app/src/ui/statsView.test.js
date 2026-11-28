import { describe, it, expect, vi } from 'vitest'
import { renderStatsView } from './statsView.js'

function makeShot(overrides = {}) {
  return {
    id: 'shot-1',
    sessionId: 'session-1',
    clubId: 'club-1',
    clubName: 'SW',
    targetDistance: 75,
    actualDistance: 73,
    unit: 'yd',
    mode: 'carry',
    createdAt: new Date().toISOString(),
    ...overrides,
  }
}

function render(props) {
  return renderStatsView({
    session: {
      id: 'session-1',
      clubName: 'SW',
      toleranceMode: 'absolute',
      tolerance: 5,
      toleranceUnit: 'yd',
      unit: 'yd',
    },
    shots: [makeShot()],
    settings: { unit: 'yd', threshold: 5, thresholdUnit: 'yd' },
    onNewSession: vi.fn(),
    onConfig: vi.fn(),
    onBack: vi.fn(),
    onUpdateShot: vi.fn(),
    onDeleteShot: vi.fn(),
    ...props,
  })
}

describe('statsView', () => {
  it('renders stats and the shots list', () => {
    const el = render()
    expect(el.textContent).toContain('Session-Zusammenfassung')
    expect(el.textContent).toContain('75 yd')
    expect(el.textContent).toContain('73 yd')
  })

  it('renders the club name from the shot, not undefined', () => {
    const el = render()
    const clubCell = el.querySelector('.stats-table tbody td')
    expect(clubCell.textContent).toBe('SW')
    expect(el.textContent).not.toContain('undefined')
  })

  it('shows the session tolerance and evaluates with it, not the settings', () => {
    const el = render({
      session: {
        id: 'session-1',
        clubName: 'SW',
        toleranceMode: 'percent',
        tolerance: 10,
        toleranceUnit: 'yd',
        unit: 'yd',
      },
      // Settings still say 5 yd absolute – the session's 10 % must win.
      settings: { unit: 'yd', threshold: 5, thresholdUnit: 'yd' },
      shots: [
        makeShot({ targetDistance: 80, actualDistance: 74 }),
        makeShot({ id: 'shot-2', targetDistance: 80, actualDistance: 70 }),
      ],
    })

    expect(el.querySelector('.session-tolerance').textContent).toContain('10 %')
    const percentCard = el.querySelectorAll('.stat-card')[1]
    expect(percentCard.textContent).toContain('50 %')
  })

  it('shows an absolute session tolerance converted for display', () => {
    const el = render({
      session: {
        id: 'session-1',
        clubName: 'SW',
        toleranceMode: 'absolute',
        tolerance: 5 / 0.9144,
        toleranceUnit: 'yd',
        unit: 'yd',
      },
    })

    expect(el.querySelector('.session-tolerance').textContent).toContain('±5,5 yd')
  })

  it('renders a session stored in meters in the yards display unit', () => {
    const el = render({
      session: {
        id: 'session-1',
        clubName: 'SW',
        unit: 'm',
        toleranceMode: 'absolute',
        tolerance: 5,
        toleranceUnit: 'm',
      },
      settings: { unit: 'yd' },
      shots: [makeShot({ targetDistance: 60, actualDistance: 70, unit: 'm' })],
    })

    expect(el.querySelector('.shot-target').textContent).toContain('66 yd')
    expect(el.querySelector('.shot-actual').textContent).toContain('77 yd')
    expect(el.querySelector('.shot-target').textContent).not.toContain('60 yd')
    expect(el.querySelector('.shot-actual').textContent).not.toContain('70 yd')
    expect(el.querySelector('.session-tolerance').textContent).toContain(
      'Toleranz: ±5 m · 5,5 yd'
    )
    expect(el.querySelector('.stats-unit').textContent).toBe('Entfernungen in Yards')
  })

  it('names the display unit once below the header', () => {
    const el = render({ settings: { unit: 'm' } })
    expect(el.querySelector('.stats-unit').textContent).toBe('Entfernungen in Metern')
    // The stored yards become meters in the row.
    expect(el.querySelector('.shot-target').textContent).toContain('69 m')
    expect(el.querySelector('.shot-actual').textContent).toContain('67 m')
  })

  it('names the tolerance in percent without a distance unit', () => {
    const el = render({
      session: {
        id: 'session-1',
        clubName: 'SW',
        toleranceMode: 'percent',
        tolerance: 10,
        toleranceUnit: 'yd',
        unit: 'yd',
      },
    })

    expect(el.querySelector('.session-tolerance').textContent).toBe(
      'Toleranz: 10 % der Ziel-Distanz'
    )
  })

  it('falls back to a placeholder when the shot has no club name', () => {
    const el = render({ shots: [makeShot({ clubName: undefined, clubId: 'club-x' })] })
    expect(el.textContent).not.toContain('undefined')
  })

  it('renders the shared header with a back chevron that calls onBack', () => {
    const onBack = vi.fn()
    const el = render({ onBack })

    const header = el.querySelector('.view-header.settings-header')
    expect(header).not.toBeNull()

    const back = el.querySelector('#stats-back')
    expect(back.getAttribute('aria-label')).toBe('Zurück')
    expect(back.getAttribute('title')).toBe('Zurück')
    expect(back.textContent.trim()).toBe('←')

    const heading = header.querySelector('h1')
    expect(heading.textContent).toBe('Session-Zusammenfassung')
    expect(heading.getAttribute('tabindex')).toBe('-1')

    back.click()
    expect(onBack).toHaveBeenCalled()
  })

  it('offers exactly one primary and two secondary footer actions, no "Alle Sessions"', () => {
    const onNewSession = vi.fn()
    const onConfig = vi.fn()
    const el = render({ onNewSession, onConfig })

    const actions = el.querySelector('.stats-actions')
    expect(actions.querySelectorAll('.btn-primary')).toHaveLength(1)
    expect(actions.querySelector('#new-session').textContent).toBe('Neue Session')
    expect(actions.querySelector('#export-session-csv').textContent).toBe('CSV exportieren')
    expect(actions.querySelector('#open-config').textContent).toBe('Einstellungen')
    expect(el.querySelector('#open-sessions')).toBeNull()
    expect(el.textContent).not.toContain('Alle Sessions')

    actions.querySelector('#new-session').click()
    expect(onNewSession).toHaveBeenCalled()
    actions.querySelector('#open-config').click()
    expect(onConfig).toHaveBeenCalled()
  })

  it('offers a CSV export button for the displayed session', () => {
    const onExportCsv = vi.fn()
    const el = render({ onExportCsv })

    const button = el.querySelector('#export-session-csv')
    expect(button).not.toBeNull()
    expect(button.textContent).toBe('CSV exportieren')

    button.click()
    expect(onExportCsv).toHaveBeenCalledWith('session-1')
  })

  it('calls onDeleteShot when delete is clicked', () => {
    const onDeleteShot = vi.fn()
    const el = render({ onDeleteShot })
    el.querySelector('[data-action="delete"]').click()
    expect(onDeleteShot).toHaveBeenCalledWith('shot-1')
  })

  it('switches to edit mode and calls onUpdateShot when saved', () => {
    const onUpdateShot = vi.fn()
    const el = render({ onUpdateShot })

    el.querySelector('[data-action="edit"]').click()
    const input = el.querySelector('.shot-edit-input')
    expect(input).not.toBeNull()

    input.value = '78'
    el.querySelector('[data-action="save"]').click()

    expect(onUpdateShot).toHaveBeenCalledWith('shot-1', { actualDistance: 78 })
  })

  it('reverts to display mode when edit is cancelled', () => {
    const el = render()

    el.querySelector('[data-action="edit"]').click()
    const input = el.querySelector('.shot-edit-input')
    input.value = '99'
    el.querySelector('[data-action="cancel"]').click()

    expect(el.querySelector('.shot-edit-input')).toBeNull()
    expect(el.textContent).toContain('73 yd')
  })
})

describe('statsView untrusted data', () => {
  it('renders a markup club name as literal text in the table, without markup', () => {
    const payload = '<img src=x onerror="window.__xss=1">'
    const el = render({ shots: [makeShot({ clubName: payload })] })

    const clubCell = el.querySelector('.stats-table tbody td')
    expect(clubCell.textContent).toBe(payload)
    expect(el.querySelector('.stats-table img')).toBeNull()
    expect(window.__xss).toBeUndefined()
  })

  it('creates no extra element from a manipulated shot record (value and data-id)', () => {
    const valuePayload = '73"><img src=x onerror="window.__xss=1">'
    const idPayload = 'shot" onfocus="window.__xss=2'
    const el = render({
      shots: [makeShot({ id: idPayload, actualDistance: valuePayload })],
    })

    // The shot row itself must not spawn markup from id or distance values.
    const row = el.querySelector('.shot-row')
    expect(row.dataset.shotId).toBe(idPayload)
    expect(row.querySelector('img')).toBeNull()
    expect(el.querySelectorAll('.shot-row')).toHaveLength(1)
    // A non-numeric stored distance is neutralised instead of printed raw.
    expect(el.querySelector('.shot-actual').textContent).toBe('– yd')
    expect(el.querySelector('.shot-actual').innerHTML).not.toContain('<img')

    // Entering edit mode escapes the pre-filled value: exactly one input,
    // no injected sibling. The value attribute carries the literal; the
    // number input itself sanitises a non-numeric value to '' (browser rule).
    row.querySelector('[data-action="edit"]').click()
    const inputs = el.querySelectorAll('.shot-edit-input')
    expect(inputs).toHaveLength(1)
    expect(inputs[0].getAttribute('value')).toBe(valuePayload)
    expect(el.querySelector('.shot-actual img')).toBeNull()
    expect(window.__xss).toBeUndefined()
  })
})
