import { describe, it, expect, vi } from 'vitest'
import { hitrateExplanation, renderStatsView } from './statsView.js'
import { HITRATE_EXPLANATION_KEY } from './firstRunHints.js'
import { changeLanguage } from '../i18n/index.js'

function memoryStorage(initial = {}) {
  const values = new Map(Object.entries(initial))
  return {
    getItem: (key) => (values.has(key) ? values.get(key) : null),
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: (key) => values.delete(key),
  }
}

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

function makeSession(overrides = {}) {
  return {
    id: 'session-1',
    clubName: '7er Eisen',
    unit: 'yd',
    toleranceMode: 'absolute',
    tolerance: 5,
    toleranceUnit: 'yd',
    // Local Saturday, 28 November 2026, 09:00; the summary formats locally.
    startedAt: new Date(2026, 10, 28, 9, 0, 0).toISOString(),
    endedAt: new Date(2026, 10, 28, 9, 12, 20).toISOString(),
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

  it('names the hit rate and its converted threshold in yards', () => {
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
      shots: [makeShot({ targetDistance: 60, actualDistance: 65, unit: 'm' })],
      hintStorage: memoryStorage(),
    })

    const card = el.querySelectorAll('.stat-card')[1]
    expect(card.querySelector('.stat-label').textContent).toBe('Trefferquote')
    expect(card.querySelector('.stat-value').textContent).toBe('100 %')
    expect(card.querySelector('.stat-threshold').textContent).toBe('innerhalb 5,5 yd')
  })

  it('shows the threshold once when stored and displayed units match', () => {
    const el = render({ hintStorage: memoryStorage() })
    const card = el.querySelectorAll('.stat-card')[1]

    expect(card.querySelector('.stat-threshold').textContent).toBe('innerhalb 5 yd')
  })

  it('names a percent threshold without a distance unit', () => {
    const el = render({
      session: {
        id: 'session-1',
        clubName: 'SW',
        toleranceMode: 'percent',
        tolerance: 10,
        toleranceUnit: 'yd',
        unit: 'yd',
      },
      hintStorage: memoryStorage(),
    })

    expect(el.querySelectorAll('.stat-card')[1].querySelector('.stat-threshold').textContent).toBe(
      'innerhalb 10 % der Ziel-Distanz'
    )
  })

  it('explains the hit rate on the first visit and marks it locally', () => {
    const storage = memoryStorage()
    const el = render({ hintStorage: storage })
    const card = el.querySelectorAll('.stat-card')[1]
    const explanation = card.querySelector('.stat-explanation')

    expect(card.getAttribute('role')).toBe('group')
    expect(card.getAttribute('aria-labelledby')).toBe('hitrate-label')
    expect(card.getAttribute('aria-describedby')).toBe('hitrate-explanation')
    expect(explanation.textContent).toBe(hitrateExplanation())
    expect(explanation.classList.contains('sr-only')).toBe(false)
    expect(storage.getItem(HITRATE_EXPLANATION_KEY)).toBe('1')
  })

  it('keeps the explanation for screenreaders after the first visit', () => {
    const storage = memoryStorage({ [HITRATE_EXPLANATION_KEY]: '1' })
    const el = render({ hintStorage: storage })
    const card = el.querySelectorAll('.stat-card')[1]
    const explanation = card.querySelector('.stat-explanation')

    expect(card.getAttribute('aria-describedby')).toBe('hitrate-explanation')
    expect(explanation.textContent).toBe(hitrateExplanation())
    expect(explanation.classList.contains('sr-only')).toBe(true)
  })

  it('shows the explanation again after the local marker is cleared', () => {
    const storage = memoryStorage({ [HITRATE_EXPLANATION_KEY]: '1' })
    storage.removeItem(HITRATE_EXPLANATION_KEY)

    const el = render({ hintStorage: storage })

    expect(
      el.querySelectorAll('.stat-card')[1].querySelector('.stat-explanation').classList.contains(
        'sr-only'
      )
    ).toBe(false)
  })

  it('names no invented hit rate for a session without a stored threshold', () => {
    const storage = memoryStorage()
    const el = render({
      session: { id: 'session-1', clubName: 'SW', unit: 'yd' },
      hintStorage: storage,
    })
    const card = el.querySelectorAll('.stat-card')[1]

    expect(card.querySelector('.stat-label').textContent).toBe('Trefferquote')
    expect(card.querySelector('.stat-value').textContent).toBe('–')
    expect(card.querySelector('.stat-threshold').textContent).toBe('ohne Schwelle')
    expect(card.querySelector('.stat-explanation')).toBeNull()
    expect(card.getAttribute('aria-describedby')).toBeNull()
    // Without a threshold there is nothing to explain, so it stays unseen.
    expect(storage.getItem(HITRATE_EXPLANATION_KEY)).toBeNull()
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

  it('calls onDeleteShot when delete is clicked in the editor', () => {
    const onDeleteShot = vi.fn()
    const el = render({ onDeleteShot })

    el.querySelector('[data-action="edit"]').click()
    el.querySelector('.shot-edit-row [data-action="delete"]').click()
    expect(onDeleteShot).toHaveBeenCalledWith('shot-1')
  })

  it('keeps exactly one action in the resting row and no delete there', () => {
    const el = render()
    const actions = el.querySelector('.shot-row .shot-actions')

    expect(actions.querySelectorAll('button')).toHaveLength(1)
    expect(actions.querySelector('[data-action="edit"]').textContent).toBe('Bearbeiten')
    expect(actions.querySelector('[data-action="delete"]')).toBeNull()
    expect(actions.querySelector('[data-action="edit"]').getAttribute('aria-label')).toBe(
      'Schlag 1 bearbeiten'
    )
  })

  it('renders Ziel, Ist, Ergebnis and Aktion instead of a numbering column', () => {
    const el = render()
    const heads = Array.from(el.querySelectorAll('.shots-table thead th')).map((th) =>
      th.textContent.trim()
    )

    expect(heads).toEqual(['Ziel', 'Ist', 'Ergebnis', 'Aktion'])
    expect(el.querySelector('.shots-table tbody tr').children).toHaveLength(4)
  })

  it('gives each shot its verdict with mark, amount, direction and screenreader text', () => {
    const el = render({
      shots: [
        makeShot({ id: 'shot-1', targetDistance: 75, actualDistance: 73 }),
        makeShot({ id: 'shot-2', targetDistance: 75, actualDistance: 83 }),
      ],
    })
    const [hit, miss] = el.querySelectorAll('.shot-verdict')

    expect(hit.querySelector('.verdict-mark').textContent).toBe('✓')
    expect(hit.querySelector('.verdict-mark').classList.contains('is-within')).toBe(true)
    expect(hit.querySelector('.verdict-text').textContent).toBe('2 yd zu kurz')
    expect(hit.querySelector('.sr-only').textContent).toBe('Innerhalb der Schwelle')

    expect(miss.querySelector('.verdict-mark').textContent).toBe('×')
    expect(miss.querySelector('.verdict-mark').classList.contains('is-outside')).toBe(true)
    expect(miss.querySelector('.verdict-text').textContent).toBe('8 yd zu weit')
    expect(miss.querySelector('.sr-only').textContent).toBe('Außerhalb der Schwelle')
  })

  it('shows no verdict for a session without a stored threshold', () => {
    const el = render({
      session: { id: 'session-1', clubName: 'SW', unit: 'yd' },
    })

    expect(el.querySelector('.session-tolerance').textContent).toBe('Toleranz: nicht gespeichert')
    const verdict = el.querySelector('.shot-verdict')
    expect(verdict.querySelector('.verdict-mark').textContent).toBe('–')
    expect(verdict.querySelector('.sr-only').textContent).toBe('Keine Schwelle gespeichert')
  })

  it('converts a saved display value back into the shot unit', () => {
    const onUpdateShot = vi.fn()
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
      shots: [makeShot({ targetDistance: 60, actualDistance: 65, unit: 'm' })],
      onUpdateShot,
    })

    el.querySelector('[data-action="edit"]').click()
    const input = el.querySelector('.shot-edit-input')
    input.value = '77'
    el.querySelector('[data-action="save"]').click()

    expect(onUpdateShot).toHaveBeenCalledTimes(1)
    expect(onUpdateShot.mock.calls[0][1].actualDistance).toBeCloseTo(70.41, 2)
  })

  it('rejects an empty or zero value with a visible alert and writes nothing', () => {
    const onUpdateShot = vi.fn()
    const el = render({ onUpdateShot })

    el.querySelector('[data-action="edit"]').click()
    const input = el.querySelector('.shot-edit-input')
    input.value = ''
    el.querySelector('[data-action="save"]').click()

    const error = el.querySelector('.shot-edit-error')
    expect(error.getAttribute('role')).toBe('alert')
    expect(error.textContent).toBe('Bitte eine Distanz größer als 0 eingeben.')
    expect(input.getAttribute('aria-invalid')).toBe('true')
    expect(el.querySelector('.shot-edit-row')).not.toBeNull()
    expect(onUpdateShot).not.toHaveBeenCalled()

    input.value = '0'
    el.querySelector('[data-action="save"]').click()
    expect(onUpdateShot).not.toHaveBeenCalled()
    expect(error.textContent).toBe('Bitte eine Distanz größer als 0 eingeben.')
  })

  it('accepts a German decimal comma in the editor', () => {
    const onUpdateShot = vi.fn()
    const el = render({ onUpdateShot })

    el.querySelector('[data-action="edit"]').click()
    el.querySelector('.shot-edit-input').value = '73,5'
    el.querySelector('[data-action="save"]').click()

    expect(onUpdateShot).toHaveBeenCalledWith('shot-1', { actualDistance: 73.5 })
  })

  it('offers the undo snackbar and calls onUndoDelete', () => {
    const onUndoDelete = vi.fn()
    const el = render({ undoShot: { position: 4 }, onUndoDelete })

    const snackbar = el.querySelector('.undo-snackbar')
    expect(snackbar.getAttribute('role')).toBe('status')
    expect(snackbar.textContent).toContain('„Schlag 4“ gelöscht.')
    const undo = el.querySelector('#undo-delete-shot')
    expect(undo.textContent).toBe('Rückgängig')

    undo.click()
    expect(onUndoDelete).toHaveBeenCalled()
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

describe('statsView session identity', () => {
  function identityText(el) {
    return el.querySelector('.summary-identity').textContent.replace(/\s+/g, ' ').trim()
  }

  it('names the session with club, local date and rounded duration', () => {
    const el = render({ session: makeSession() })

    expect(identityText(el)).toBe('7er Eisen · Sa, 28. Nov · 12 min')
    // Directly under the title, before the unit and the hit rate.
    const meta = el.querySelector('.summary-identity')
    expect(meta.previousElementSibling.classList.contains('view-header')).toBe(true)
    expect(meta.nextElementSibling.classList.contains('stats-unit')).toBe(true)
  })

  it('uses the local time zone and a full-word label', () => {
    const el = render({ session: makeSession() })

    const meta = el.querySelector('.summary-identity')
    expect(meta.querySelector('.summary-identity-date').textContent).toBe('Sa, 28. Nov')
    expect(meta.getAttribute('aria-label')).toBe(
      '7er Eisen, Samstag, 28. November, 12 Minuten'
    )
  })

  it('rounds to whole minutes and never shows 0 min', () => {
    const short = render({
      session: makeSession({
        endedAt: new Date(2026, 10, 28, 9, 0, 40).toISOString(),
      }),
    })
    expect(identityText(short)).toBe('7er Eisen · Sa, 28. Nov · unter 1 min')

    const longer = render({
      session: makeSession({
        endedAt: new Date(2026, 10, 28, 9, 12, 40).toISOString(),
      }),
    })
    expect(identityText(longer)).toBe('7er Eisen · Sa, 28. Nov · 13 min')
  })

  it('omits the duration for a session without an end', () => {
    const el = render({ session: makeSession({ endedAt: null }) })

    expect(identityText(el)).toBe('7er Eisen · Sa, 28. Nov')
    expect(el.textContent).not.toContain('0 min')
    expect(el.querySelector('.summary-identity-duration')).toBeNull()
  })

  it('omits date and duration for invalid legacy timestamps', () => {
    const el = render({ session: makeSession({ startedAt: 'not-a-date', endedAt: 'not-a-date' }) })

    expect(identityText(el)).toBe('7er Eisen')
    expect(el.textContent).not.toContain('Ungült')
    expect(el.textContent).not.toContain('0 min')
  })

  it('omits the duration when the end lies before the start', () => {
    const el = render({
      session: makeSession({
        startedAt: new Date(2026, 10, 28, 9, 12, 0).toISOString(),
        endedAt: new Date(2026, 10, 28, 9, 0, 0).toISOString(),
      }),
    })

    expect(el.querySelector('.summary-identity-duration')).toBeNull()
  })

  it('falls back to a placeholder for a missing club name', () => {
    const el = render({ session: makeSession({ clubName: '   ' }) })

    expect(identityText(el)).toBe('Unbekannter Schläger · Sa, 28. Nov · 12 min')
    expect(el.textContent).not.toContain('undefined')
  })

  it('describes the heading without a second announcement', () => {
    const el = render({ session: makeSession() })

    const meta = el.querySelector('.summary-identity')
    const heading = el.querySelector('.view-header h1')
    expect(meta.getAttribute('role')).toBe('group')
    expect(meta.getAttribute('aria-label')).toContain('Samstag')
    expect(heading.getAttribute('aria-describedby')).toBe('summary-identity')
    expect(heading.textContent).toBe('Session-Zusammenfassung')
    expect(el.querySelector('[aria-live]')).toBeNull()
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
    expect(el.querySelector('.shot-actual .distance').textContent).toBe('– yd')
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

describe('statsView in English', () => {
  it('renders table, verdicts and the identity date in English', async () => {
    await changeLanguage('en')
    const storage = memoryStorage({ [HITRATE_EXPLANATION_KEY]: '1' })
    const el = render({ session: makeSession(), hintStorage: storage })

    expect(el.querySelector('h1').textContent).toBe('Session summary')
    expect(el.querySelector('.summary-identity-date').textContent).toMatch(/Nov 28/)
    expect(el.querySelector('.stat-label').textContent).toBe('Total shots')
    expect(el.querySelector('.stats-unit').textContent).toBe('Distances in yards')
    expect(el.querySelector('.verdict-text').textContent).toBe('2 yd too short')
    expect(el.querySelector('#new-session').textContent).toBe('New session')
    expect(el.textContent).not.toContain('Schläge gesamt')
  })
})
