import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { changeLanguage } from '../i18n/index.js'
import {
  renderConfigView,
  sortClubs,
  getStoredSyncValues,
  syncValuesDiffer,
  hasSyncDraft,
  refreshSwitchStates,
  thresholdHintText,
  focusViewHeading,
  focusClubRow,
} from './configView.js'

const baseSettings = {
  unit: 'yd',
  thresholdMode: 'absolute',
  threshold: 5,
  thresholdUnit: 'yd',
  serverUrl: 'http://wedge.internal',
  // These children tests exercise the known shared-secret flow; the neutral
  // unknown default is covered by appSync.test.js and configSyncAccountView.
  authMode: 'single',
  voiceEnabled: false,
}

function render(overrides = {}) {
  return renderConfigView({
    screen: 'index',
    clubs: [],
    settings: { ...baseSettings },
    voiceStatus: null,
    bagUi: { form: 'closed', editingId: null, confirmDeleteId: null },
    onSaveClub: vi.fn(),
    onDeleteClub: vi.fn(),
    onUndoDelete: vi.fn(),
    onUpdateSettings: vi.fn(),
    onAutosaveSettings: vi.fn(() => Promise.resolve()),
    onToggleVoiceEnabled: vi.fn(() => Promise.resolve()),
    onTestSyncConnection: vi.fn(),
    onSyncNow: vi.fn(),
    onExportAll: vi.fn(),
    onExportServer: vi.fn(),
    onBack: vi.fn(),
    onNavigate: vi.fn(),
    onBagUiChange: vi.fn(),
    onClubDraftChange: vi.fn(),
    ...overrides,
  })
}

function submitForm(el, selector) {
  el.querySelector(selector).dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
}

describe('settings index', () => {
  it('renders group rows with summaries and chevrons, no save button', () => {
    const clubs = [
      { id: 'a', name: 'SW', minDistance: 60, maxDistance: 110, unit: 'yd' },
      { id: 'b', name: 'Dr', minDistance: 200, maxDistance: 240, unit: 'yd' },
    ]
    const el = render({ clubs })

    expect(el.querySelector('h1').textContent).toBe('Einstellungen')
    expect(el.querySelector('#settings-row-clubs')).not.toBeNull()
    expect(el.querySelector('#settings-row-unit')).not.toBeNull()
    expect(el.querySelector('#settings-row-voice')).not.toBeNull()
    expect(el.querySelector('#settings-row-data')).not.toBeNull()
    expect(el.querySelector('#settings-row-sync')).not.toBeNull()
    // No save button on the index.
    expect(el.querySelector('button[type="submit"]')).toBeNull()
    // Footer slot for the build stamp.
    expect(el.querySelector('#settings-footer')).not.toBeNull()
    // Bag summary: count + overall range.
    expect(el.querySelector('#settings-row-clubs').textContent).toContain('2')
    expect(el.querySelector('#settings-row-clubs').textContent).toContain('60–240 yd')
    // Unit + threshold summary.
    expect(el.querySelector('#settings-row-unit').textContent).toContain('Yards')
    expect(el.querySelector('#settings-row-unit').textContent).toContain('5 yd')
    // Voice off.
    expect(el.querySelector('#settings-row-voice').textContent).toContain('Aus')
  })

  it('navigates to a sub-screen when a row is tapped', () => {
    const onNavigate = vi.fn()
    const el = render({ onNavigate })
    el.querySelector('#settings-row-unit').click()
    expect(onNavigate).toHaveBeenCalledWith('unit')
    el.querySelector('#settings-row-clubs').click()
    expect(onNavigate).toHaveBeenCalledWith('clubs')
  })

  it('offers the privacy link in the footer next to the build stamp', () => {
    const onOpenPrivacy = vi.fn()
    const el = render({ onOpenPrivacy })
    const link = el.querySelector('#settings-footer #open-privacy')
    expect(link).not.toBeNull()
    expect(link.textContent).toBe('Datenschutz')
    link.click()
    expect(onOpenPrivacy).toHaveBeenCalledTimes(1)
    // The five group rows stay unchanged.
    expect(el.querySelectorAll('.settings-row')).toHaveLength(5)
  })

  it('offers a GitHub link in the footer next to the privacy notice', () => {
    const el = render()
    const footer = el.querySelector('#settings-footer')
    const privacy = footer.querySelector('#open-privacy')
    const github = footer.querySelector('#open-github')
    expect(privacy).not.toBeNull()
    expect(github).not.toBeNull()
    expect(github.tagName).toBe('A')
    expect(github.getAttribute('href')).toBe('https://github.com/tincher/wedge-game')
    expect(github.getAttribute('target')).toBe('_blank')
    expect(github.getAttribute('rel')).toBe('noopener noreferrer')
    expect(github.textContent).toBe('GitHub')
    expect(github.getAttribute('aria-label')).toBe(
      'Quellcode auf GitHub öffnen (öffnet in neuem Tab)'
    )
    // DOM order: privacy notice first, then the source link.
    expect(privacy.compareDocumentPosition(github) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('shows an empty bag summary and percent threshold', () => {
    const el = render({ settings: { ...baseSettings, thresholdMode: 'percent', threshold: 7.5 } })
    expect(el.querySelector('#settings-row-clubs').textContent).toContain('Noch keine')
    expect(el.querySelector('#settings-row-unit').textContent).toContain('7.5 %')
  })
})

describe('club list escaping', () => {
  it('shows "Driver & 3W" verbatim – escaped exactly once, not twice', () => {
    const clubs = [{ id: 'a', name: 'Driver & 3W', minDistance: 200, maxDistance: 240, unit: 'yd' }]
    const el = render({ screen: 'clubs', clubs })

    const name = el.querySelector('.club-row-name')
    expect(name.textContent).toBe('Driver & 3W')
    expect(name.innerHTML).toBe('Driver &amp; 3W')
    // Double escaping would surface the entity as visible text.
    expect(el.textContent).not.toContain('&amp;')
    expect(el.querySelector('.club-row-delete').getAttribute('aria-label')).toBe('Driver & 3W löschen')
  })

  it('keeps a markup payload inert in name and aria-label', () => {
    const payload = '<img src=x onerror="window.__xss=1">'
    const clubs = [{ id: 'a', name: payload, minDistance: 60, maxDistance: 110, unit: 'yd' }]
    const el = render({ screen: 'clubs', clubs })

    expect(el.querySelector('.club-row-name').textContent).toBe(payload)
    expect(el.querySelector('.club-row-name img')).toBeNull()
    expect(el.querySelector('.club-row-delete').getAttribute('aria-label')).toBe(`${payload} löschen`)
    expect(window.__xss).toBeUndefined()
  })
})

describe('club sorting', () => {
  it('sorts ascending by displayed min distance, not UUID order', () => {
    const clubs = [
      { id: 'z', name: 'Dr', minDistance: 200, maxDistance: 240, unit: 'yd' },
      { id: 'a', name: 'SW', minDistance: 60, maxDistance: 110, unit: 'yd' },
      { id: 'm', name: 'PW', minDistance: 100, maxDistance: 135, unit: 'yd' },
    ]
    const sorted = sortClubs(clubs, 'yd')
    expect(sorted.map((c) => c.name)).toEqual(['SW', 'PW', 'Dr'])
  })

  it('sorts mixed units by their displayed (converted) distance', () => {
    const clubs = [
      { id: 'a', name: 'M', minDistance: 95, maxDistance: 120, unit: 'm' },
      { id: 'b', name: 'Y', minDistance: 100, maxDistance: 135, unit: 'yd' },
    ]
    // 100 yd = 91 m displayed; 95 m stays 95 m -> Y first.
    const sorted = sortClubs(clubs, 'm')
    expect(sorted.map((c) => c.name)).toEqual(['Y', 'M'])
  })
})

describe('unit threshold screen (autosave + validation gate)', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  function renderUnit(overrides = {}) {
    return render({ screen: 'unit', ...overrides })
  }

  it('pre-fills mode and value in the active display unit', () => {
    const el = renderUnit()
    expect(el.querySelector('#settings-threshold-mode').value).toBe('absolute')
    expect(el.querySelector('#settings-threshold').value).toBe('5')
    expect(el.querySelector('#settings-threshold-label').textContent).toBe('Toleranz (Yards)')
    expect(el.querySelector('#settings-threshold-hint').textContent).toContain('Yards')
    expect(el.querySelector('#settings-threshold-hint').textContent).toContain('wie deine Anzeige-Einheit')
    // No separate stored unit and no converted equivalent to disclose.
    expect(el.querySelector('#settings-threshold-converted')).toBeNull()
  })

  it('names metres when metres are the display unit', () => {
    const el = renderUnit({ settings: { ...baseSettings, unit: 'm', thresholdUnit: 'm' } })
    expect(el.querySelector('#settings-threshold-label').textContent).toBe('Toleranz (Meter)')
    expect(el.querySelector('#settings-threshold-hint').textContent).toContain('Metern')
    expect(el.querySelector('#settings-threshold-hint').textContent).toContain('wie deine Anzeige-Einheit')
    expect(el.querySelector('#settings-threshold-converted')).toBeNull()
  })

  it('shows percent and allows decimals in percent mode', () => {
    const onAutosaveSettings = vi.fn(() => Promise.resolve())
    const el = renderUnit({ onAutosaveSettings })

    const mode = el.querySelector('#settings-threshold-mode')
    mode.value = 'percent'
    mode.dispatchEvent(new Event('change'))
    expect(el.querySelector('#settings-threshold-label').textContent).toContain('(%)')

    el.querySelector('#settings-threshold').value = '7.5'
    el.querySelector('#settings-threshold').dispatchEvent(new Event('input'))
    vi.advanceTimersByTime(400)

    expect(onAutosaveSettings).toHaveBeenCalledWith(
      expect.objectContaining({ thresholdMode: 'percent', threshold: 7.5 })
    )
  })

  it('rejects a non-integer absolute threshold and does not save', () => {
    const onAutosaveSettings = vi.fn(() => Promise.resolve())
    const el = renderUnit({ onAutosaveSettings })

    const input = el.querySelector('#settings-threshold')
    input.value = '5.5'
    input.dispatchEvent(new Event('input'))
    vi.advanceTimersByTime(400)

    expect(onAutosaveSettings).not.toHaveBeenCalled()
    const error = el.querySelector('#settings-threshold-error')
    expect(error.classList.contains('hidden')).toBe(false)
    expect(error.textContent).toContain('whole number')
    expect(input.getAttribute('aria-invalid')).toBe('true')
  })

  it('rejects a zero threshold', () => {
    const onAutosaveSettings = vi.fn(() => Promise.resolve())
    const el = renderUnit({ onAutosaveSettings })

    const input = el.querySelector('#settings-threshold')
    input.value = '0'
    input.dispatchEvent(new Event('input'))
    vi.advanceTimersByTime(400)

    expect(onAutosaveSettings).not.toHaveBeenCalled()
    expect(el.querySelector('#settings-threshold-error').classList.contains('hidden')).toBe(false)
  })

  it('rejects an empty threshold', () => {
    const onAutosaveSettings = vi.fn(() => Promise.resolve())
    const el = renderUnit({ onAutosaveSettings })

    const input = el.querySelector('#settings-threshold')
    input.value = ''
    input.dispatchEvent(new Event('input'))
    vi.advanceTimersByTime(400)

    expect(onAutosaveSettings).not.toHaveBeenCalled()
    expect(el.querySelector('#settings-threshold-error').classList.contains('hidden')).toBe(false)
  })

  it('shows the exact English errors from errors.json with the German label and keeps focus', () => {
    const onAutosaveSettings = vi.fn(() => Promise.resolve())
    const el = renderUnit({ onAutosaveSettings })
    document.body.appendChild(el)
    const input = el.querySelector('#settings-threshold')
    const error = el.querySelector('#settings-threshold-error')
    const label = el.querySelector('#settings-threshold-label')

    input.focus()
    for (const value of ['', '0']) {
      input.value = value
      input.dispatchEvent(new Event('input'))
      vi.advanceTimersByTime(400)
      expect(error.classList.contains('hidden')).toBe(false)
      expect(error.textContent).toBe('The tolerance must be greater than 0.')
      expect(input.getAttribute('aria-invalid')).toBe('true')
      expect(document.activeElement).toBe(input)
      expect(label.textContent).toBe('Toleranz (Yards)')
    }

    input.value = '7.5'
    input.dispatchEvent(new Event('input'))
    vi.advanceTimersByTime(400)
    expect(error.classList.contains('hidden')).toBe(false)
    expect(error.textContent).toBe('The absolute tolerance must be a whole number.')
    expect(input.getAttribute('aria-invalid')).toBe('true')
    expect(document.activeElement).toBe(input)
    expect(label.textContent).toBe('Toleranz (Yards)')
    expect(onAutosaveSettings).not.toHaveBeenCalled()
    el.remove()
  })

  it('saves an integer absolute threshold with the mode', () => {
    const onAutosaveSettings = vi.fn(() => Promise.resolve())
    const el = renderUnit({ onAutosaveSettings })

    el.querySelector('#settings-threshold').value = '3'
    el.querySelector('#settings-threshold').dispatchEvent(new Event('input'))
    vi.advanceTimersByTime(400)

    expect(onAutosaveSettings).toHaveBeenCalledWith(
      expect.objectContaining({ thresholdMode: 'absolute', threshold: 3, thresholdUnit: 'yd' })
    )
  })

  it('debounces: a rapid sequence of inputs saves only the last value', () => {
    const onAutosaveSettings = vi.fn(() => Promise.resolve())
    const el = renderUnit({ onAutosaveSettings })
    const input = el.querySelector('#settings-threshold')

    for (const value of ['1', '12', '123']) {
      input.value = value
      input.dispatchEvent(new Event('input'))
      vi.advanceTimersByTime(100)
    }
    expect(onAutosaveSettings).not.toHaveBeenCalled()
    vi.advanceTimersByTime(400)
    expect(onAutosaveSettings).toHaveBeenCalledTimes(1)
    expect(onAutosaveSettings).toHaveBeenCalledWith(expect.objectContaining({ threshold: 123 }))
  })

  it('a unit change keeps the value and moves the threshold unit with it', () => {
    const onAutosaveSettings = vi.fn(() => Promise.resolve())
    const el = renderUnit({ onAutosaveSettings })

    const unit = el.querySelector('#settings-unit')
    unit.value = 'm'
    unit.dispatchEvent(new Event('change'))
    vi.advanceTimersByTime(400)

    expect(onAutosaveSettings).toHaveBeenCalledWith({ unit: 'm', thresholdUnit: 'm' })
    // The typed number is not converted; only its unit label changes.
    expect(el.querySelector('#settings-threshold').value).toBe('5')
    expect(el.querySelector('#settings-threshold-label').textContent).toBe('Toleranz (Meter)')
  })
})

describe('threshold grammar', () => {
  it('names the active display unit for an absolute threshold', () => {
    expect(thresholdHintText({ mode: 'absolute', unit: 'yd' })).toContain(
      'absolut in Yards'
    )
    expect(thresholdHintText({ mode: 'absolute', unit: 'yd' })).toContain(
      'wie deine Anzeige-Einheit'
    )
    expect(thresholdHintText({ mode: 'absolute', unit: 'm' })).toContain(
      'absolut in Metern'
    )
    expect(thresholdHintText({ mode: 'percent', unit: 'yd' })).toContain(
      'Anteil der Ziel-Distanz'
    )
    // Every mode explains the hit term in one sentence.
    for (const mode of ['absolute', 'percent']) {
      expect(thresholdHintText({ mode, unit: 'yd' })).toContain(
        'Ein Schlag zählt als Treffer, wenn seine Abweichung höchstens der Toleranz entspricht.'
      )
    }
  })

  it('names the display unit in the index summary', () => {
    const el = render()
    expect(el.querySelector('#settings-row-unit .settings-row-summary').textContent).toBe(
      'Yards · Toleranz 5 yd · Deutsch'
    )
  })
})

describe('bag screen club form', () => {
  const club = { id: 'club-1', name: 'SW', minDistance: 60, maxDistance: 110, unit: 'yd' }

  function renderBag(overrides = {}) {
    return render({ screen: 'clubs', ...overrides })
  }

  it('labels the add flow "Hinzufügen" and keeps it for a new club', () => {
    const onSaveClub = vi.fn()
    const el = renderBag({ onSaveClub })

    el.querySelector('#empty-add-club').click()
    expect(el.querySelector('#save-club').textContent).toBe('Hinzufügen')

    el.querySelector('#club-name').value = 'SW'
    el.querySelector('#club-min').value = '60'
    el.querySelector('#club-max').value = '110'
    submitForm(el, '#club-form')

    expect(onSaveClub).toHaveBeenCalledWith(expect.objectContaining({ id: undefined, name: 'SW' }))
    expect(el.querySelector('#save-club').textContent).toBe('Hinzufügen')
  })

  it('switches to "Änderungen speichern" while editing an existing club', () => {
    const onSaveClub = vi.fn()
    const el = renderBag({ clubs: [club], onSaveClub })

    el.querySelector('.club-row-main').click()
    expect(el.querySelector('#club-form-title').textContent).toContain('Schläger bearbeiten')
    expect(el.querySelector('#club-name').value).toBe('SW')
    expect(el.querySelector('#save-club').textContent).toBe('Änderungen speichern')

    el.querySelector('#club-max').value = '120'
    submitForm(el, '#club-form')

    expect(onSaveClub).toHaveBeenCalledWith(expect.objectContaining({ id: 'club-1', maxDistance: 120 }))

    // A fresh add flow returns to "Hinzufügen" with an empty id.
    el.querySelector('#add-club').click()
    expect(el.querySelector('#club-id').value).toBe('')
    expect(el.querySelector('#save-club').textContent).toBe('Hinzufügen')
  })

  it('rejects an empty name', () => {
    const onSaveClub = vi.fn()
    const el = renderBag({ onSaveClub })
    el.querySelector('#empty-add-club').click()
    el.querySelector('#club-name').value = '   '
    el.querySelector('#club-min').value = '60'
    el.querySelector('#club-max').value = '110'
    submitForm(el, '#club-form')
    expect(onSaveClub).not.toHaveBeenCalled()
    expect(el.querySelector('#club-error').classList.contains('hidden')).toBe(false)
  })

  it('keeps unchanged club distances and stored unit when editing in meters', () => {
    const yardClub = { id: 'pw-1', name: 'PW', minDistance: 100, maxDistance: 135, unit: 'yd' }
    const onSaveClub = vi.fn()
    const el = renderBag({
      clubs: [yardClub],
      settings: { ...baseSettings, unit: 'm' },
      onSaveClub,
    })

    el.querySelector('.club-row-main').click()
    expect(el.querySelector('#club-min').value).toBe('91')
    expect(el.querySelector('#club-max').value).toBe('123')
    submitForm(el, '#club-form')

    expect(onSaveClub).toHaveBeenCalledWith({
      id: 'pw-1',
      name: 'PW',
      minDistance: 100,
      maxDistance: 135,
      unit: 'yd',
    })
  })

  it('converts a changed displayed distance back to the stored unit', () => {
    const yardClub = { id: 'pw-1', name: 'PW', minDistance: 100, maxDistance: 135, unit: 'yd' }
    const onSaveClub = vi.fn()
    const el = renderBag({
      clubs: [yardClub],
      settings: { ...baseSettings, unit: 'm' },
      onSaveClub,
    })

    el.querySelector('.club-row-main').click()
    el.querySelector('#club-max').value = '124'
    submitForm(el, '#club-form')

    expect(onSaveClub).toHaveBeenCalledWith({
      id: 'pw-1',
      name: 'PW',
      minDistance: 100,
      maxDistance: 136,
      unit: 'yd',
    })
  })

  it('renders an empty state with exactly one add CTA when there are no clubs', () => {
    const el = renderBag()
    expect(el.querySelector('.bag-empty')).not.toBeNull()
    expect(el.querySelector('#empty-add-club')).not.toBeNull()
    // The header duplicates neither the label nor the action in the empty state.
    expect(el.querySelector('#add-club')).toBeNull()
    const addActions = [...el.querySelectorAll('button')].filter(
      (button) => button.textContent.trim() === '+ Hinzufügen'
    )
    expect(addActions).toHaveLength(1)
    expect(addActions[0].id).toBe('empty-add-club')
    expect(addActions[0].classList.contains('btn-primary')).toBe(true)
    expect(el.querySelector('.club-list')).toBeNull()
  })

  it('keeps the header add action secondary once a club exists', () => {
    const el = renderBag({ clubs: [club] })
    expect(el.querySelector('#empty-add-club')).toBeNull()
    const headerAdd = el.querySelector('.settings-header #add-club')
    expect(headerAdd).not.toBeNull()
    expect(headerAdd.textContent.trim()).toBe('+ Hinzufügen')
    expect(headerAdd.classList.contains('btn-secondary')).toBe(true)
    expect(headerAdd.classList.contains('btn-primary')).toBe(false)
    const addActions = [...el.querySelectorAll('button')].filter(
      (button) => button.textContent.trim() === '+ Hinzufügen'
    )
    expect(addActions).toHaveLength(1)
  })

  it('gives every row button an accessible name containing the club name', () => {
    const el = renderBag({ clubs: [club] })
    const main = el.querySelector('.club-row-main')
    const del = el.querySelector('.club-row-delete')
    expect(main.textContent).toContain('SW')
    expect(del.getAttribute('aria-label')).toContain('SW')
  })

  it('asks for delete confirmation naming the club, then calls onDeleteClub', () => {
    const onDeleteClub = vi.fn()
    const el = renderBag({ clubs: [club], onDeleteClub })
    el.querySelector('.club-row-delete').click()
    const confirm = el.querySelector('#delete-confirm')
    expect(confirm.classList.contains('hidden')).toBe(false)
    expect(el.querySelector('#delete-confirm-text').textContent).toContain('SW')
    el.querySelector('#confirm-delete').click()
    expect(onDeleteClub).toHaveBeenCalledWith('club-1')
  })

  it('renders an undo snackbar that calls onUndoDelete', () => {
    const onUndoDelete = vi.fn()
    const el = renderBag({ undoClub: club, onUndoDelete })
    const undo = el.querySelector('#undo-delete')
    expect(undo).not.toBeNull()
    undo.click()
    expect(onUndoDelete).toHaveBeenCalled()
  })

  it('closes the delete confirmation on Escape without deleting', () => {
    const onDeleteClub = vi.fn()
    const el = renderBag({ clubs: [club], onDeleteClub })
    document.body.appendChild(el)

    el.querySelector('.club-row-delete').click()
    expect(el.querySelector('#delete-confirm').classList.contains('hidden')).toBe(false)

    el.querySelector('#cancel-delete').dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })
    )
    expect(el.querySelector('#delete-confirm').classList.contains('hidden')).toBe(true)
    expect(onDeleteClub).not.toHaveBeenCalled()
    // Focus returns to the row's delete button.
    expect(document.activeElement).toBe(el.querySelector('.club-row-delete'))
  })

  it('keeps the delete confirmation and the edit form mutually exclusive', () => {
    const other = { id: 'club-2', name: 'PW', minDistance: 40, maxDistance: 80, unit: 'yd' }
    const el = renderBag({ clubs: [club, other] })

    el.querySelector('.club-row-main').click()
    expect(el.querySelector('#club-form').classList.contains('hidden')).toBe(false)

    // Deleting another club closes the still-open edit panel first.
    el.querySelector('.club-row-delete').click()
    expect(el.querySelector('#club-form').classList.contains('hidden')).toBe(true)
    expect(el.querySelector('#delete-confirm').classList.contains('hidden')).toBe(false)

    // Opening an edit closes the confirmation again.
    el.querySelector('.club-row-main').click()
    expect(el.querySelector('#delete-confirm').classList.contains('hidden')).toBe(true)
    expect(el.querySelector('#club-form').classList.contains('hidden')).toBe(false)
  })

  it('stacks the club form actions but keeps the delete row side by side', () => {
    const el = renderBag({ clubs: [club] })
    el.querySelector('.club-row-main').click()
    expect(el.querySelector('.club-form-actions').classList.contains('stacked')).toBe(true)
    el.querySelector('#cancel-club').click()
    el.querySelector('.club-row-delete').click()
    expect(el.querySelector('#delete-confirm .club-form-actions').classList.contains('stacked')).toBe(false)
  })
})

describe('focus helpers', () => {
  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('focuses the heading as the navigation target', () => {
    const el = render()
    document.body.appendChild(el)
    const heading = el.querySelector('h1')
    expect(heading.getAttribute('tabindex')).toBe('-1')

    expect(focusViewHeading(el)).toBe(true)
    expect(document.activeElement).toBe(heading)
  })

  it('focuses the saved club row and ignores an unknown id', () => {
    const club = { id: 'club-1', name: 'SW', minDistance: 60, maxDistance: 110, unit: 'yd' }
    const el = render({ screen: 'clubs', clubs: [club] })
    document.body.appendChild(el)

    expect(focusClubRow(el, 'club-1')).toBe(true)
    expect(document.activeElement).toBe(el.querySelector('.club-row-main'))
    expect(focusClubRow(el, 'missing')).toBe(false)
  })
})

describe('sync screen', () => {
  function renderSync(overrides = {}) {
    return render({ screen: 'sync', ...overrides })
  }

  it('renders sync off by default with local-first and 30 days', () => {
    const el = renderSync()
    expect(el.querySelector('#settings-sync-enabled').checked).toBe(false)
    expect(el.querySelector('#settings-storage-mode').value).toBe('local-first')
    expect(el.querySelector('#settings-retention-days').value).toBe('30')
    expect(el.querySelector('#settings-server').value).toBe('http://wedge.internal')
    expect(el.querySelector('#sync-status').textContent).toContain('Ausstehend: 0')
    expect(el.querySelector('#sync-status').textContent).toContain('noch keiner')
    expect(el.querySelector('#sync-now').disabled).toBe(true)
  })

  it('renders the plain-language sync copy in German and English', async () => {
    const cases = [
      [
        'de',
        {
          secret: 'Server-Geheimnis (Shared Secret)',
          placeholder: 'Geheimnis aus der Server-Konfiguration',
          minimal: 'Minimal lokal (alte synchronisierte Sessions entfernen)',
          hint: 'Dieser Server nutzt Konten. Melde dich bevorzugt mit einem Passkey an. Ohne Passkey sende dir einen Anmeldecode per E-Mail – ein Server-Geheimnis brauchst du nicht.',
          absent: ['Bearer-Secret', 'Anmeldeart', 'synced'],
        },
      ],
      [
        'en',
        {
          secret: 'Server secret (shared secret)',
          placeholder: 'Secret from the server configuration',
          minimal: 'Minimal local (remove old synchronized sessions)',
          hint: 'This server uses accounts. Sign in with a passkey first. Without a passkey, request a sign-in code by email – no server secret is needed.',
          absent: ['bearer secret', 'sign-in method', 'old synced sessions'],
        },
      ],
    ]
    for (const [language, expected] of cases) {
      await changeLanguage(language)
      const el = renderSync()
      expect(el.querySelector('label[for="settings-sync-secret"]').textContent).toBe(
        expected.secret
      )
      expect(el.querySelector('#settings-sync-secret').getAttribute('placeholder')).toBe(
        expected.placeholder
      )
      const options = [...el.querySelectorAll('#settings-storage-mode option')].map(
        (option) => option.textContent
      )
      expect(options).toContain(expected.minimal)
      const text = el.textContent
      for (const phrase of expected.absent) {
        expect(text, `${language}: ${phrase}`).not.toContain(phrase)
      }

      const multi = renderSync({ settings: { ...baseSettings, authMode: 'multi' } })
      expect(multi.querySelector('#sync-credentials .hint').textContent).toBe(expected.hint)
    }
    await changeLanguage('de')
  })

  it('always renders the sync result and status nodes the in-place updaters patch', () => {
    const el = renderSync()
    expect(el.querySelector('#sync-test-result')).not.toBeNull()
    expect(el.querySelector('#sync-test-result').textContent).toBe('')
    expect(el.querySelector('#sync-status')).not.toBeNull()
    expect(el.querySelector('#sync-status').textContent).toContain('Ausstehend: 0')
  })

  it('saves toggle, URL, secret, storage mode and retention', () => {
    const onUpdateSettings = vi.fn()
    const el = renderSync({ onUpdateSettings })

    el.querySelector('#settings-sync-enabled').checked = true
    el.querySelector('#settings-server').value = 'https://sync.example.test'
    el.querySelector('#settings-sync-secret').value = 'top-secret'
    el.querySelector('#settings-storage-mode').value = 'minimal-local'
    el.querySelector('#settings-retention-days').value = '60'
    submitForm(el, '#settings-form')

    expect(onUpdateSettings).toHaveBeenCalledWith(
      expect.objectContaining({
        syncEnabled: true,
        serverUrl: 'https://sync.example.test',
        syncSecret: 'top-secret',
        storageMode: 'minimal-local',
        retentionDays: 60,
      })
    )
  })

  it('rejects a negative or fractional retention window', () => {
    const onUpdateSettings = vi.fn()
    const el = renderSync({ onUpdateSettings })

    for (const value of ['-1', '2.5', '']) {
      el.querySelector('#settings-retention-days').value = value
      submitForm(el, '#settings-form')
    }

    expect(onUpdateSettings).not.toHaveBeenCalled()
    expect(el.querySelector('#settings-retention-error').classList.contains('hidden')).toBe(false)
  })

  it('passes the current form values to the connection test', () => {
    const onTestSyncConnection = vi.fn()
    const el = renderSync({ onTestSyncConnection })

    el.querySelector('#settings-server').value = 'https://sync.example.test'
    el.querySelector('#settings-sync-secret').value = 'secret'
    el.querySelector('#test-connection').click()

    expect(onTestSyncConnection).toHaveBeenCalledWith({
      serverUrl: 'https://sync.example.test',
      syncSecret: 'secret',
    })
  })

  it('shows pending count, last sync and test result; enables the manual button when on', () => {
    const el = renderSync({
      pendingCount: 3,
      settings: {
        ...baseSettings,
        serverUrl: 'https://sync.example.test',
        syncEnabled: true,
        lastSyncAt: '2026-11-27T10:30:00.000Z',
        lastSyncCount: 4,
      },
      syncTestResult: { ok: true, message: 'Server erreichbar.' },
      onTestSyncConnection: vi.fn(),
      onSyncNow: vi.fn(),
    })

    expect(el.querySelector('#sync-status').textContent).toContain('Ausstehend: 3')
    expect(el.querySelector('#sync-status').textContent).toContain('4 Datensätze')
    expect(el.querySelector('#sync-test-result').textContent).toContain('erreichbar')
    expect(el.querySelector('#settings-sync-enabled').checked).toBe(true)
    expect(el.querySelector('#sync-now').disabled).toBe(false)
  })
})

describe('sync draft state', () => {
  const stored = {
    ...baseSettings,
    syncEnabled: true,
    serverUrl: 'https://sync.example.test',
    syncSecret: 'secret',
  }

  it('derives the stored sync values with the view defaults', () => {
    expect(getStoredSyncValues(undefined)).toEqual({
      syncEnabled: false,
      serverUrl: 'https://tincher.de',
      syncSecret: '',
      storageMode: 'local-first',
      retentionDays: 30,
    })
    expect(getStoredSyncValues(stored)).toMatchObject({
      syncEnabled: true,
      serverUrl: 'https://sync.example.test',
      syncSecret: 'secret',
    })
  })

  it('only counts a real value difference as dirty', () => {
    const values = getStoredSyncValues(stored)
    expect(syncValuesDiffer(stored, values)).toBe(false)
    // A render captures untouched fields too – that is not a change.
    expect(
      hasSyncDraft(stored, {
        'settings-server': { id: 'settings-server', value: 'https://sync.example.test' },
        'settings-sync-enabled': { id: 'settings-sync-enabled', checked: true },
      })
    ).toBe(false)
    expect(
      hasSyncDraft(stored, {
        'settings-sync-enabled': { id: 'settings-sync-enabled', checked: false },
      })
    ).toBe(true)
    // The URL is compared trimmed, matching the submit path.
    expect(
      syncValuesDiffer(stored, { ...values, serverUrl: ' https://sync.example.test ' })
    ).toBe(false)
  })

  it('treats a changed secret, storage mode or retention as dirty', () => {
    const values = getStoredSyncValues(stored)
    expect(syncValuesDiffer(stored, { ...values, syncSecret: 'other' })).toBe(true)
    expect(syncValuesDiffer(stored, { ...values, storageMode: 'minimal-local' })).toBe(true)
    expect(syncValuesDiffer(stored, { ...values, retentionDays: 0 })).toBe(true)
  })

  it('marks the index sync row without changing its stored summary', () => {
    const el = render({
      settings: { ...baseSettings, syncEnabled: false },
      unsavedDrafts: { sync: true },
    })
    const row = el.querySelector('#settings-row-sync')
    expect(row.querySelector('.settings-row-summary').textContent).toBe('Aus')
    expect(row.querySelector('.settings-row-unsaved').textContent).toBe('Ungespeicherte Änderung')
  })

  it('omits the unsaved marker when no draft differs', () => {
    const el = render({ unsavedDrafts: { sync: false } })
    expect(el.querySelector('.settings-row-unsaved')).toBeNull()
  })
})

describe('sync screen draft feedback', () => {
  function renderSync(overrides = {}) {
    return render({ screen: 'sync', ...overrides })
  }

  it('renders an empty polite save line in a sticky bar and live test result', () => {
    const el = renderSync()
    const saved = el.querySelector('#sync-saved')
    expect(saved.getAttribute('role')).toBe('status')
    expect(saved.getAttribute('aria-live')).toBe('polite')
    expect(saved.textContent).toBe('')
    expect(el.querySelector('.sync-save-bar #save-sync')).not.toBeNull()
    const testResult = el.querySelector('#sync-test-result')
    expect(testResult.getAttribute('role')).toBe('status')
    expect(testResult.getAttribute('aria-live')).toBe('polite')
  })

  it('marks an unsaved toggle and confirms a save in place', () => {
    const el = renderSync()
    const toggle = el.querySelector('#settings-sync-enabled')
    toggle.checked = true
    toggle.dispatchEvent(new Event('change', { bubbles: true }))
    expect(el.querySelector('#sync-saved').textContent).toBe('Ungespeicherte Änderungen')
    expect(el.querySelector('#sync-save-bar').classList.contains('dirty')).toBe(true)

    el.markSyncSaved({ ...baseSettings, syncEnabled: true })
    expect(el.querySelector('#sync-saved').textContent).toBe('Gespeichert')
    expect(el.querySelector('#sync-save-bar').classList.contains('dirty')).toBe(false)
    expect(el.querySelector('#sync-now').disabled).toBe(false)
  })

  it('clears the dirty line when the edit returns to the stored value', () => {
    const el = renderSync()
    const url = el.querySelector('#settings-server')
    url.value = 'https://other.example.test'
    url.dispatchEvent(new Event('input', { bubbles: true }))
    expect(el.querySelector('#sync-saved').textContent).toBe('Ungespeicherte Änderungen')

    url.value = 'http://wedge.internal'
    url.dispatchEvent(new Event('input', { bubbles: true }))
    expect(el.querySelector('#sync-saved').textContent).toBe('')
  })
})

describe('data screen CSV export', () => {
  function renderData(overrides = {}) {
    return render({ screen: 'data', ...overrides })
  }

  it('offers an export-all button and confirms a successful export', async () => {
    const onExportAll = vi.fn(() =>
      Promise.resolve({ ok: true, fileName: 'wedge-all-sessions-2026-11-28.csv', rowCount: 4 })
    )
    const el = renderData({ onExportAll })

    const button = el.querySelector('#export-all-csv')
    expect(button).not.toBeNull()
    expect(button.textContent).toBe('Alle exportieren')

    button.click()

    await vi.waitFor(() => {
      if (el.querySelector('#export-all-notice').textContent === '') {
        throw new Error('notice not rendered yet')
      }
    })
    expect(onExportAll).toHaveBeenCalledTimes(1)
    const notice = el.querySelector('#export-all-notice')
    expect(notice.classList.contains('hidden')).toBe(false)
    expect(notice.textContent).toContain('4 Zeilen')
    expect(notice.textContent).toContain('wedge-all-sessions-2026-11-28.csv')
  })

  it('shows a hint instead of a download when no session exists', async () => {
    const onExportAll = vi.fn(() => Promise.resolve({ ok: false, reason: 'no-sessions', rowCount: 0 }))
    const el = renderData({ onExportAll })

    el.querySelector('#export-all-csv').click()

    await vi.waitFor(() => {
      if (el.querySelector('#export-all-notice').textContent === '') {
        throw new Error('notice not rendered yet')
      }
    })
    expect(el.querySelector('#export-all-notice').textContent).toContain('Keine Sessions vorhanden')
  })

  it('shows an error hint when the export fails', async () => {
    const onExportAll = vi.fn(() => Promise.reject(new Error('IndexedDB gesperrt')))
    const el = renderData({ onExportAll })

    el.querySelector('#export-all-csv').click()

    await vi.waitFor(() => {
      if (el.querySelector('#export-all-notice').textContent === '') {
        throw new Error('notice not rendered yet')
      }
    })
    expect(el.querySelector('#export-all-notice').textContent).toContain('Export failed')
  })
})

describe('data screen server CSV export', () => {
  const configured = {
    ...baseSettings,
    serverUrl: 'https://sync.example.test',
    syncEnabled: true,
    syncSecret: 'secret',
  }

  function renderData(overrides = {}) {
    return render({ screen: 'data', ...overrides })
  }

  it('hides the button while sync is not configured', () => {
    const el = renderData()
    expect(el.querySelector('#export-server-csv')).toBeNull()

    const enabledWithoutSecret = renderData({ settings: { ...configured, syncSecret: '' } })
    expect(enabledWithoutSecret.querySelector('#export-server-csv')).toBeNull()

    const disabled = renderData({ settings: { ...configured, syncEnabled: false } })
    expect(disabled.querySelector('#export-server-csv')).toBeNull()
  })

  it('shows the button once sync is configured', () => {
    const el = renderData({ settings: configured })
    const button = el.querySelector('#export-server-csv')
    expect(button).not.toBeNull()
    expect(button.textContent).toBe('Vom Server exportieren')
  })

  it('triggers the server export and confirms the downloaded file', async () => {
    const onExportServer = vi.fn(() =>
      Promise.resolve({ ok: true, fileName: 'wedge-server-all-sessions-2026-11-28.csv' })
    )
    const el = renderData({ settings: configured, onExportServer })

    el.querySelector('#export-server-csv').click()

    await vi.waitFor(() => {
      const notice = el.querySelector('#export-server-notice')
      if (notice.textContent === 'Lade Server-Export …' || notice.textContent === '') {
        throw new Error('notice not rendered yet')
      }
    })
    expect(onExportServer).toHaveBeenCalledTimes(1)
    const notice = el.querySelector('#export-server-notice')
    expect(notice.classList.contains('hidden')).toBe(false)
    expect(notice.classList.contains('error')).toBe(false)
    expect(notice.textContent).toContain('wedge-server-all-sessions-2026-11-28.csv')
    expect(el.querySelector('#export-server-csv').disabled).toBe(false)
  })

  it('shows a readable error and no success notice when the server export fails', async () => {
    const onExportServer = vi.fn(() =>
      Promise.reject(new Error('Export not authorized (401) – check the shared secret.'))
    )
    const el = renderData({ settings: configured, onExportServer })

    el.querySelector('#export-server-csv').click()

    await vi.waitFor(() => {
      if (el.querySelector('#export-server-notice').textContent.startsWith('Lade')) {
        throw new Error('notice not rendered yet')
      }
    })
    const notice = el.querySelector('#export-server-notice')
    expect(notice.classList.contains('error')).toBe(true)
    expect(notice.textContent).toContain('Export failed')
    expect(notice.textContent).toContain('not authorized')
    expect(el.querySelector('#export-server-csv').disabled).toBe(false)
  })
})

describe('form field grouping', () => {
  it('wraps every unit/threshold field in .field with its label, control and hints', () => {
    const el = render({ screen: 'unit' })
    const form = el.querySelector('#unit-threshold-form')
    const fields = [...form.children].filter((child) => child.classList.contains('field'))
    expect(fields).toHaveLength(4)
    expect([...form.children].filter((child) => child.tagName === 'LABEL')).toHaveLength(0)

    for (const field of fields) {
      const label = field.querySelector('label')
      const control = field.querySelector('select, input')
      expect(label).not.toBeNull()
      expect(control).not.toBeNull()
      expect(label.getAttribute('for')).toBe(control.id)
    }

    const languageField = el.querySelector('#settings-language').closest('.field')
    expect(languageField.contains(el.querySelector('.hint'))).toBe(true)
    const thresholdField = el.querySelector('#settings-threshold').closest('.field')
    expect(thresholdField.contains(el.querySelector('#settings-threshold-error'))).toBe(true)
    expect(thresholdField.contains(el.querySelector('#settings-threshold-hint'))).toBe(true)
  })

  it('wraps sync fields and credential fields in .field and keeps toggles as switches', () => {
    const el = render({ screen: 'sync' })
    const form = el.querySelector('#settings-form')
    const syncFields = [
      ...form.querySelectorAll('#sync-step-server .field'),
    ]
    expect(syncFields.map((field) => field.querySelector('select, input').id)).toEqual([
      'settings-server',
      'settings-storage-mode',
      'settings-retention-days',
    ])
    for (const field of syncFields) {
      const label = field.querySelector('label')
      const control = field.querySelector('select, input')
      expect(label.getAttribute('for')).toBe(control.id)
    }
    const retentionField = el.querySelector('#settings-retention-days').closest('.field')
    expect(retentionField.contains(el.querySelector('#settings-retention-error'))).toBe(true)

    const credentialFields = [
      ...el.querySelector('#sync-credentials').querySelectorAll('.field'),
    ]
    expect(credentialFields).toHaveLength(1)
    const secretField = el.querySelector('#settings-sync-secret').closest('.field')
    expect(secretField.contains(el.querySelector('label[for="settings-sync-secret"]'))).toBe(true)

    const syncToggle = el.querySelector('#settings-sync-enabled')
    expect(syncToggle.closest('label.toggle-row')).not.toBeNull()
    expect(syncToggle.getAttribute('role')).toBe('switch')
    expect(syncToggle.getAttribute('aria-checked')).toBe('false')

    const voice = render({ screen: 'voice', settings: { ...baseSettings, voiceEnabled: true } })
    const voiceToggle = voice.querySelector('#settings-voice-enabled')
    expect(voiceToggle.closest('label.toggle-row')).not.toBeNull()
    expect(voiceToggle.getAttribute('role')).toBe('switch')
    expect(voiceToggle.getAttribute('aria-checked')).toBe('true')
  })
})

describe('voice model list controls', () => {
  it('renders only the endonyms without a locale code in the German UI', () => {
    const el = render({ screen: 'voice', settings: { ...baseSettings, voiceModels: [] } })
    const rows = [...el.querySelectorAll('.voice-model-row')]
    expect(rows.map((row) => row.querySelector('.voice-model-name').textContent)).toEqual([
      'Deutsch',
      'English',
    ])
    expect(el.querySelectorAll('.voice-model-code')).toHaveLength(0)
    for (const row of rows) {
      expect(row.querySelector('.voice-model-name').textContent).not.toMatch(
        /\b(DE|EN|de|en)\b/
      )
    }
  })

  it('keeps the endonyms without a locale code in the English UI', async () => {
    await changeLanguage('en')
    const el = render({ screen: 'voice', settings: { ...baseSettings, voiceModels: [] } })
    const rows = [...el.querySelectorAll('.voice-model-row')]
    expect(rows.map((row) => row.querySelector('.voice-model-name').textContent)).toEqual([
      'Deutsch',
      'English',
    ])
    expect(el.querySelectorAll('.voice-model-code')).toHaveLength(0)
    for (const row of rows) {
      expect(row.querySelector('.voice-model-name').textContent).not.toMatch(
        /\b(DE|EN|de|en)\b/
      )
    }
    await changeLanguage('de')
  })

  it('renders both downloads as secondary actions without a green primary', () => {
    const el = render({ screen: 'voice', settings: { ...baseSettings, voiceModels: [] } })
    const downloads = [...el.querySelectorAll('[data-voice-action="download"]')]
    expect(downloads).toHaveLength(2)
    for (const button of downloads) {
      expect(button.textContent).toBe('Herunterladen')
      expect(button.classList.contains('btn-secondary')).toBe(true)
      expect(button.classList.contains('btn-primary')).toBe(false)
    }
    expect(el.querySelectorAll('.btn-primary')).toHaveLength(0)
  })

  it('keeps the delete action secondary and marks loading with progress text', () => {
    const el = render({
      screen: 'voice',
      settings: { ...baseSettings, voiceModels: ['vosk-model-small-de-0.15'] },
      voiceDownloads: { 'vosk-model-small-en-us-0.15': 0.5 },
    })
    const loadedDelete = el.querySelector(
      '[data-voice-model="vosk-model-small-de-0.15"] [data-voice-action="delete"]'
    )
    expect(loadedDelete.classList.contains('btn-secondary')).toBe(true)

    const row = el.querySelector('[data-voice-model="vosk-model-small-en-us-0.15"]')
    const status = row.querySelector('[data-voice-status]')
    expect(status.classList.contains('is-loading')).toBe(true)
    expect(status.textContent).toContain('50')
    const progress = row.querySelector('progress.voice-model-progress')
    expect(progress).not.toBeNull()
    expect(progress.getAttribute('max')).toBe('100')
    expect(progress.value).toBe(50)
  })
})

describe('settings header and switches', () => {
  it('uses a compact back control with an accessible name and a single title', () => {
    const el = render()
    const back = el.querySelector('#config-back')
    expect(back.getAttribute('aria-label')).toBe('Zurück')
    expect(back.textContent.trim()).toBe('←')
    expect(el.querySelector('.settings-header h1').textContent).toBe('Einstellungen')
  })

  it('exposes both toggles as switches with a matching aria-checked', () => {
    const voice = render({ screen: 'voice', settings: { ...baseSettings, voiceEnabled: true } })
    const voiceSwitch = voice.querySelector('#settings-voice-enabled')
    expect(voiceSwitch.getAttribute('role')).toBe('switch')
    expect(voiceSwitch.getAttribute('aria-checked')).toBe('true')

    const sync = render({ screen: 'sync' })
    const syncSwitch = sync.querySelector('#settings-sync-enabled')
    expect(syncSwitch.getAttribute('role')).toBe('switch')
    expect(syncSwitch.getAttribute('aria-checked')).toBe('false')
  })

  it('keeps aria-checked in sync when the voice switch changes', () => {
    const el = render({ screen: 'voice' })
    const toggle = el.querySelector('#settings-voice-enabled')
    toggle.checked = true
    toggle.dispatchEvent(new Event('change', { bubbles: true }))
    expect(toggle.getAttribute('aria-checked')).toBe('true')
  })

  it('syncs aria-checked from a restored checkedness', () => {
    const root = document.createElement('div')
    const toggle = document.createElement('input')
    toggle.type = 'checkbox'
    toggle.setAttribute('role', 'switch')
    toggle.setAttribute('aria-checked', 'false')
    toggle.checked = true
    root.appendChild(toggle)

    refreshSwitchStates(root)
    expect(toggle.getAttribute('aria-checked')).toBe('true')
  })
})

describe('voice screen status', () => {
  it('shows Deaktiviert when voice is off, even if the recognizer reports ready', () => {
    const el = render({ screen: 'voice', settings: { ...baseSettings, voiceEnabled: false }, voiceStatus: { state: 'ready' } })
    expect(el.querySelector('#voice-status').textContent).toBe('Deaktiviert')
  })

  it('shows Bereit when voice is on and the recognizer is ready', () => {
    const el = render({ screen: 'voice', settings: { ...baseSettings, voiceEnabled: true }, voiceStatus: { state: 'ready' } })
    expect(el.querySelector('#voice-status').textContent).toBe('Bereit')
  })

  it('shows the actionable model failure on the voice screen', () => {
    const message =
      'Voice input unavailable: the speech model did not start. Reload the page; if that does not help, update the app. The number pad keeps working.'
    const el = render({
      screen: 'voice',
      settings: { ...baseSettings, voiceEnabled: true },
      voiceStatus: { state: 'error', error: message },
    })
    const status = el.querySelector('#voice-status')
    expect(status.textContent).toBe(`Error: ${message}`)
    expect(status.classList.contains('error')).toBe(true)
  })
})
describe('sync progressive disclosure and guided flow', () => {
  function renderSync(overrides = {}) {
    return render({ screen: 'sync', ...overrides })
  }

  function model(overrides = {}) {
    return {
      mode: 'unknown',
      secret: '',
      signedIn: false,
      email: '',
      accountEmail: '',
      code: '',
      pendingCount: 0,
      status: null,
      error: null,
      offeredPasskey: false,
      signOutConfirm: false,
      busy: false,
      probeStatus: null,
      passkeySupported: false,
      ...overrides,
    }
  }

  afterEach(() => {
    vi.useRealTimers()
    document.body.innerHTML = ''
  })

  it('keeps the default off state compact and toggles the disclosure in place', () => {
    const onUpdateSettings = vi.fn()
    const el = renderSync({ onUpdateSettings })
    document.body.appendChild(el)

    const credentials = el.querySelector('#sync-credentials')
    const credentialsStep = el.querySelector('#sync-step-credentials')
    const actionsStep = el.querySelector('#sync-step-actions')
    const activeStep = el.querySelector('#sync-step-actions')
    const ios = el.querySelector('.ios-warning')
    const bar = el.querySelector('#sync-save-bar')
    const save = el.querySelector('#save-sync')
    const disclosure = el.querySelector('#sync-advanced-toggle')

    expect(credentials.hidden).toBe(true)
    expect(credentialsStep.hidden).toBe(true)
    expect(actionsStep.hidden).toBe(true)
    expect(activeStep.hidden).toBe(true)
    expect(ios.hidden).toBe(true)
    expect(bar.hidden).toBe(true)
    expect(save.hidden).toBe(true)
    expect(el.querySelector('#test-connection').closest('#sync-step-actions').hidden).toBe(true)
    expect(disclosure.getAttribute('aria-expanded')).toBe('false')
    expect(disclosure.getAttribute('aria-controls')).toBe('sync-advanced')
    expect(el.querySelector('#sync-advanced').hidden).toBe(true)
    expect(el.querySelector('#settings-storage-mode').closest('#sync-advanced')).not.toBeNull()
    expect(el.querySelector('#settings-retention-days').closest('#sync-advanced')).not.toBeNull()

    const storedMode = el.querySelector('#settings-storage-mode').value
    const storedRetention = el.querySelector('#settings-retention-days').value
    disclosure.click()
    expect(disclosure.getAttribute('aria-expanded')).toBe('true')
    expect(el.querySelector('#sync-advanced').hidden).toBe(false)
    expect(document.activeElement).toBe(el.querySelector('#settings-storage-mode'))

    el.querySelector('#settings-retention-days').value = '45'
    disclosure.click()
    expect(disclosure.getAttribute('aria-expanded')).toBe('false')
    expect(el.querySelector('#sync-advanced').hidden).toBe(true)
    expect(el.querySelector('#settings-storage-mode').value).toBe(storedMode)
    expect(el.querySelector('#settings-retention-days').value).toBe('45')
    expect(storedRetention).toBe('30')
    expect(onUpdateSettings).not.toHaveBeenCalled()
  })

  it('opens the hidden disclosure before showing and focusing an invalid retention error', () => {
    const onUpdateSettings = vi.fn()
    const el = renderSync({ onUpdateSettings })
    document.body.appendChild(el)

    const disclosure = el.querySelector('#sync-advanced-toggle')
    disclosure.click()
    el.querySelector('#settings-retention-days').value = ''
    disclosure.click()
    expect(el.querySelector('#sync-advanced').hidden).toBe(true)

    submitForm(el, '#settings-form')

    expect(onUpdateSettings).not.toHaveBeenCalled()
    expect(disclosure.getAttribute('aria-expanded')).toBe('true')
    expect(el.querySelector('#sync-advanced').hidden).toBe(false)
    const error = el.querySelector('#settings-retention-error')
    expect(error.classList.contains('hidden')).toBe(false)
    const retention = el.querySelector('#settings-retention-days')
    expect(retention.getAttribute('aria-invalid')).toBe('true')
    expect(document.activeElement).toBe(retention)
  })

  it('probes a typed URL while sync is off without revealing credentials and reveals the answer on toggle', async () => {
    vi.useFakeTimers()
    let liveMode = 'unknown'
    const onDiscoverAuthMode = vi.fn(() => Promise.resolve('multi'))
    const el = renderSync({
      settings: { ...baseSettings, syncEnabled: false, authMode: null },
      buildAuthState: () => model({ mode: liveMode }),
      onDiscoverAuthMode,
    })

    const input = el.querySelector('#settings-server')
    const credentials = el.querySelector('#sync-credentials')
    input.value = 'https://typed.example.test'
    input.focus()
    input.dispatchEvent(new Event('input', { bubbles: true }))

    expect(onDiscoverAuthMode).not.toHaveBeenCalled()
    vi.advanceTimersByTime(500)
    await Promise.resolve()
    expect(onDiscoverAuthMode).toHaveBeenCalledTimes(1)
    expect(onDiscoverAuthMode).toHaveBeenCalledWith({ serverUrl: 'https://typed.example.test' })
    expect(credentials.hidden).toBe(true)

    // The hidden credential block is still updated in place (ready for reveal).
    liveMode = 'multi'
    el.updateAuthSection()
    expect(credentials.dataset.authMode).toBe('multi')
    expect(credentials.hidden).toBe(true)
    expect(el.querySelector('#auth-passkey-signin')).not.toBeNull()

    const toggle = el.querySelector('#settings-sync-enabled')
    toggle.checked = true
    toggle.dispatchEvent(new Event('change', { bubbles: true }))

    expect(el.querySelector('#settings-server')).toBe(input)
    expect(input.value).toBe('https://typed.example.test')
    expect(credentials.hidden).toBe(false)
    expect(credentials.dataset.authMode).toBe('multi')
    expect(el.querySelector('#auth-passkey-signin')).not.toBeNull()
    expect(el.querySelector('#settings-sync-secret')).toBeNull()
    // The answer was already discovered for this URL: no second probe.
    expect(onDiscoverAuthMode).toHaveBeenCalledTimes(1)
  })

  it('shows ordered steps with inline retry and hides unusable later steps', () => {
    const el = renderSync({
      settings: { ...baseSettings, syncEnabled: true, authMode: null },
      buildAuthState: () => model({ mode: 'unknown', probeStatus: 'unavailable' }),
    })

    const serverStep = el.querySelector('#sync-step-server')
    const credentialsStep = el.querySelector('#sync-step-credentials')
    const actionsStep = el.querySelector('#sync-step-actions')
    const credentials = el.querySelector('#sync-credentials')
    const status = el.querySelector('#auth-mode-status')
    const retry = el.querySelector('#auth-mode-retry')

    expect(credentials.hidden).toBe(false)
    expect(credentialsStep.hidden).toBe(false)
    expect(actionsStep.hidden).toBe(true)
    expect(serverStep.getAttribute('aria-current')).toBe('step')
    expect(status).not.toBeNull()
    expect(retry).not.toBeNull()
    expect(retry.closest('.sync-mode-status')).not.toBeNull()
    expect(status.closest('.sync-mode-status')).toBe(retry.closest('.sync-mode-status'))
    expect(retry.closest('.sync-actions')).toBeNull()
    expect(el.querySelector('#sync-actions').hidden).toBe(true)
    expect(el.querySelector('#settings-sync-secret')).toBeNull()
    expect(el.querySelector('#settings-auth-email')).toBeNull()
    // Unknown mode never shows test/sync controls (they are inside the hidden
    // action step).
    expect(actionsStep.contains(el.querySelector('#test-connection'))).toBe(true)
    expect(actionsStep.contains(el.querySelector('#sync-now'))).toBe(true)
    // The step label of the visible server step is shown once sync is on.
    expect(el.querySelector('#sync-step-server .sync-step-label').hidden).toBe(false)
  })

  it('reveals the single-mode secret and final actions while keeping nodes intact', () => {
    const el = renderSync({
      settings: { ...baseSettings, syncEnabled: false, authMode: 'single', syncSecret: 'stored-secret' },
      buildAuthState: () => model({ mode: 'single', secret: 'stored-secret' }),
    })
    const input = el.querySelector('#settings-server')
    const credentials = el.querySelector('#sync-credentials')
    const actionsStep = el.querySelector('#sync-step-actions')
    const toggle = el.querySelector('#settings-sync-enabled')

    expect(credentials.hidden).toBe(true)
    expect(actionsStep.hidden).toBe(true)

    toggle.checked = true
    toggle.dispatchEvent(new Event('change', { bubbles: true }))

    expect(el.querySelector('#settings-server')).toBe(input)
    expect(el.querySelector('#sync-credentials')).toBe(credentials)
    expect(el.querySelector('#sync-step-actions')).toBe(actionsStep)
    expect(credentials.hidden).toBe(false)
    expect(credentials.dataset.authMode).toBe('single')
    expect(el.querySelector('#settings-sync-secret')).not.toBeNull()
    expect(actionsStep.hidden).toBe(false)
    expect(el.querySelector('#test-connection').closest('#sync-step-actions')).toBe(actionsStep)
    // The unsaved toggle alone does not enable the manual sync until saved.
    expect(el.querySelector('#sync-now').disabled).toBe(true)
  })

  it('keeps final actions hidden for a signed-out multi account and shows them after sign-in', () => {
    let live = model({ mode: 'multi', signedIn: false })
    const el = renderSync({
      settings: { ...baseSettings, syncEnabled: true, authMode: 'multi' },
      buildAuthState: () => live,
    })
    const actionsStep = el.querySelector('#sync-step-actions')
    expect(actionsStep.hidden).toBe(true)
    expect(el.querySelector('#auth-passkey-signin').classList.contains('btn-primary')).toBe(true)

    live = model({ mode: 'multi', signedIn: true, accountEmail: 'a@example.com' })
    el.updateAuthSection()

    expect(actionsStep.hidden).toBe(false)
    expect(el.querySelector('#auth-account-email').textContent).toContain('a@example.com')
    expect(el.querySelector('#settings-sync-secret')).toBeNull()
  })

  it('shows the sticky save bar only while dirty and confirms a save in place', () => {
    const el = renderSync({
      settings: { ...baseSettings, syncEnabled: false, authMode: 'single', syncSecret: 's' },
      buildAuthState: () => model({ mode: 'single', secret: 's' }),
    })
    document.body.appendChild(el)

    const bar = el.querySelector('#sync-save-bar')
    const save = el.querySelector('#save-sync')
    const saved = el.querySelector('#sync-saved')
    expect(bar.hidden).toBe(true)
    expect(save.hidden).toBe(true)
    expect(bar.classList.contains('dirty')).toBe(false)

    const toggle = el.querySelector('#settings-sync-enabled')
    toggle.checked = true
    toggle.dispatchEvent(new Event('change', { bubbles: true }))
    expect(bar.hidden).toBe(false)
    expect(bar.classList.contains('dirty')).toBe(true)
    expect(save.hidden).toBe(false)
    expect(save.classList.contains('btn-primary')).toBe(true)
    expect(saved.textContent).toBe('Ungespeicherte Änderungen')
    // While dirty every step action is secondary.
    expect(el.querySelector('#test-connection').classList.contains('btn-secondary')).toBe(true)

    el.markSyncSaved({ ...baseSettings, syncEnabled: true, syncSecret: 's' })
    expect(bar.classList.contains('dirty')).toBe(false)
    expect(save.hidden).toBe(true)
    expect(saved.textContent).toBe('Gespeichert')
    expect(document.activeElement).toBe(saved)
    expect(el.querySelector('#sync-now').disabled).toBe(false)
    expect(el.querySelector('#test-connection').classList.contains('btn-secondary')).toBe(true)

    const url = el.querySelector('#settings-server')
    url.value = 'https://other.example.test'
    url.dispatchEvent(new Event('input', { bubbles: true }))
    expect(bar.classList.contains('dirty')).toBe(true)
    expect(save.hidden).toBe(false)
  })

  it('makes code verification primary and passkey secondary in code entry', () => {
    const el = renderSync({
      settings: { ...baseSettings, syncEnabled: true, authMode: 'multi' },
      buildAuthState: () =>
        model({ mode: 'multi', signedIn: false, status: 'linkSent', email: 'b@example.com' }),
    })
    const verify = el.querySelector('#auth-verify-code')
    const passkey = el.querySelector('#auth-passkey-signin')
    const resend = el.querySelector('#auth-send-link')
    expect(verify.classList.contains('btn-primary')).toBe(true)
    expect(passkey.classList.contains('btn-secondary')).toBe(true)
    expect(resend.classList.contains('btn-secondary')).toBe(true)
    expect(el.querySelectorAll('#sync-credentials .btn-primary')).toHaveLength(1)
  })

  it('makes a passkey offer save the sole primary when present', () => {
    const el = renderSync({
      settings: { ...baseSettings, syncEnabled: true, authMode: 'multi' },
      buildAuthState: () =>
        model({
          mode: 'multi',
          signedIn: true,
          accountEmail: 'a@example.com',
          offeredPasskey: true,
          passkeySupported: true,
        }),
    })
    expect(el.querySelector('#auth-passkey-offer-save').classList.contains('btn-primary')).toBe(true)
    expect(el.querySelector('#auth-add-passkey').classList.contains('btn-secondary')).toBe(true)
    expect(el.querySelector('#auth-sign-out').classList.contains('btn-secondary')).toBe(true)
    expect(el.querySelector('#test-connection').classList.contains('btn-secondary')).toBe(true)
  })
})
