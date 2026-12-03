import { describe, it, expect, vi, afterEach } from 'vitest'
import {
  clubRangeInUnit,
  formatToleranceValue,
  parseNumberInput,
  renderSetupView,
  resolveSetupDefaults,
  settingsToleranceBase,
  setupDiffersFromDefaults,
  toleranceDisplayText,
  validateSetupValues,
} from './setupView.js'
import { changeLanguage } from '../i18n/index.js'

const club = { id: 'club-1', name: 'SW', minDistance: 60, maxDistance: 110, unit: 'yd' }
const secondClub = { id: 'club-2', name: 'Eisen 7', minDistance: 130, maxDistance: 145, unit: 'yd' }
const settings = { unit: 'yd', thresholdMode: 'absolute', threshold: 5, thresholdUnit: 'm' }

function render(overrides = {}) {
  return renderSetupView({
    clubs: [club],
    settings,
    onStartSession: vi.fn(),
    onOpenConfig: vi.fn(),
    onOpenSessions: vi.fn(),
    onCreateClub: vi.fn(),
    ...overrides,
  })
}

function start(el) {
  el.querySelector('#start-session').click()
}

function openTolerance(el) {
  el.querySelector('#tolerance-disclosure').click()
}

function setRange(el, min, max) {
  el.querySelector('#range-min').value = String(min)
  el.querySelector('#range-max').value = String(max)
  el.querySelector('#range-min').dispatchEvent(new Event('input'))
  el.querySelector('#range-max').dispatchEvent(new Event('input'))
}

afterEach(() => {
  document.body.innerHTML = ''
  vi.restoreAllMocks()
})

describe('resolveSetupDefaults', () => {
  it('uses the last completed session with its club, range, mode and tolerance', () => {
    const setup = resolveSetupDefaults({
      clubs: [club, secondClub],
      settings,
      lastSession: {
        clubId: 'club-2',
        rangeMin: 130,
        rangeMax: 145,
        unit: 'yd',
        mode: 'total',
        toleranceMode: 'absolute',
        tolerance: 5,
        toleranceUnit: 'yd',
        endedAt: '2026-11-27T10:00:00.000Z',
      },
    })

    expect(setup.clubId).toBe('club-2')
    expect(setup.rangeMin).toBe(130)
    expect(setup.rangeMax).toBe(145)
    expect(setup.mode).toBe('total')
    expect(setup.toleranceMode).toBe('absolute')
    expect(setup.tolerance).toBe(5)
    expect(setup.origin).toBe('last-session')
    expect(setupDiffersFromDefaults(setup)).toEqual({ range: false, tolerance: false })
  })

  it('falls back to the club of the most recent session when none is completed', () => {
    const setup = resolveSetupDefaults({
      clubs: [club, secondClub],
      settings,
      lastSession: null,
      lastClubId: 'club-2',
    })

    expect(setup.clubId).toBe('club-2')
    expect(setup.rangeMin).toBe(130)
    expect(setup.rangeMax).toBe(145)
    expect(setup.mode).toBe('carry')
    expect(setup.origin).toBe('club')
  })

  it('falls back to the first club when the last session club was deleted', () => {
    const setup = resolveSetupDefaults({
      clubs: [club, secondClub],
      settings,
      lastSession: { clubId: 'club-deleted', rangeMin: 30, rangeMax: 40, unit: 'yd', endedAt: 'x' },
      lastClubId: 'club-deleted',
    })

    expect(setup.clubId).toBe('club-1')
    expect(setup.rangeMin).toBe(60)
    expect(setup.rangeMax).toBe(110)
    expect(setup.origin).toBe('club')
  })

  it('converts the tolerance default exactly into the display unit', () => {
    const setup = resolveSetupDefaults({ clubs: [club], settings })
    expect(setup.toleranceMode).toBe('absolute')
    expect(setup.tolerance).toBeCloseTo(5 / 0.9144, 10)
    expect(toleranceDisplayText({ mode: setup.toleranceMode, value: setup.tolerance, unit: 'yd' })).toBe(
      '5,5 yd'
    )
  })

  it('keeps a percent default as a percent value', () => {
    const setup = resolveSetupDefaults({
      clubs: [club],
      settings: { ...settings, thresholdMode: 'percent', threshold: 7.5 },
    })
    expect(setup.toleranceMode).toBe('percent')
    expect(setup.tolerance).toBe(7.5)
  })

  it('marks the card empty without clubs', () => {
    const setup = resolveSetupDefaults({ clubs: [], settings })
    expect(setup.empty).toBe(true)
    expect(setup.clubId).toBeNull()
  })
})

describe('setup model helpers', () => {
  it('formats the tolerance with at most one decimal place', () => {
    expect(formatToleranceValue(5 / 0.9144, 'yd')).toBe('5,5 yd')
    expect(formatToleranceValue(5, 'yd')).toBe('5 yd')
    expect(formatToleranceValue(7.5, '%')).toBe('7,5 %')
  })

  it('converts a club range into the display unit', () => {
    const metres = { ...club, minDistance: 55, maxDistance: 100, unit: 'm' }
    expect(clubRangeInUnit(metres, 'yd')).toEqual({ min: 60, max: 109 })
  })

  it('detects an adjusted range and an adjusted tolerance', () => {
    const setup = resolveSetupDefaults({ clubs: [club], settings })
    expect(setupDiffersFromDefaults(setup)).toEqual({ range: false, tolerance: false })

    expect(setupDiffersFromDefaults({ ...setup, rangeMax: 100 })).toEqual({
      range: true,
      tolerance: false,
    })
    expect(setupDiffersFromDefaults({ ...setup, toleranceMode: 'percent', tolerance: 5 })).toEqual({
      range: false,
      tolerance: true,
    })
  })

  it('accepts a decimal comma as separator and never drops it', () => {
    expect(parseNumberInput('12,5')).toEqual({ ok: true, value: 12.5 })
    expect(parseNumberInput('12.5')).toEqual({ ok: true, value: 12.5 })
    expect(parseNumberInput('12,5,5')).toEqual({ ok: false, reason: 'format' })
    expect(parseNumberInput('')).toEqual({ ok: false, reason: 'empty' })
  })

  it('keeps the exact settings default when nothing was edited', () => {
    expect(settingsToleranceBase(settings).value).toBeCloseTo(5 / 0.9144, 10)
  })
})

describe('validateSetupValues', () => {
  const base = { rangeMinRaw: '60', rangeMaxRaw: '110', toleranceMode: 'absolute', toleranceRaw: '5' }

  it('accepts valid values', () => {
    expect(validateSetupValues(base).valid).toBe(true)
    expect(validateSetupValues({ ...base, toleranceMode: 'percent', toleranceRaw: '7,5' }).valid).toBe(true)
  })

  it('rejects an empty range', () => {
    const result = validateSetupValues({ ...base, rangeMinRaw: '' })
    expect(result.valid).toBe(false)
    expect(result.field).toBe('range-min')
  })

  it('rejects zero', () => {
    const result = validateSetupValues({ ...base, rangeMaxRaw: '0' })
    expect(result.valid).toBe(false)
    expect(result.field).toBe('range-max')
    expect(result.message).toContain('greater than 0')
  })

  it('rejects Min >= Max', () => {
    const result = validateSetupValues({ ...base, rangeMinRaw: '200', rangeMaxRaw: '150' })
    expect(result.valid).toBe(false)
    expect(result.field).toBe('range-max')
    expect(result.message).toBe('Min must be less than Max.')
  })

  it('rejects a non-integer range', () => {
    const result = validateSetupValues({ ...base, rangeMinRaw: '60.5' })
    expect(result.valid).toBe(false)
    expect(result.message).toContain('whole number')
  })

  it('rejects a comma in the absolute tolerance instead of reinterpreting it', () => {
    const result = validateSetupValues({ ...base, toleranceRaw: '5,5' })
    expect(result.valid).toBe(false)
    expect(result.field).toBe('tolerance')
    expect(result.message).toContain('whole number')
  })

  it('rejects more than 250 with voice input and names the limit', () => {
    const result = validateSetupValues({ ...base, rangeMaxRaw: '300', maxRange: 250, voiceEnabled: true })
    expect(result.valid).toBe(false)
    expect(result.message).toContain('250')
    expect(result.message).toContain('voice input')
  })

  it('allows up to 999 without voice input', () => {
    expect(validateSetupValues({ ...base, rangeMaxRaw: '300', maxRange: 999 }).valid).toBe(true)
  })

  it('skips the tolerance check for the untouched exact default', () => {
    expect(
      validateSetupValues({ ...base, toleranceRaw: '5,5', toleranceEdited: false }).valid
    ).toBe(true)
  })
})

describe('renderSetupView card', () => {
  it('renders origin, club, range as display number, facts and the action', () => {
    const el = render({
      clubs: [secondClub],
      setup: resolveSetupDefaults({
        clubs: [secondClub],
        settings,
        lastSession: {
          clubId: 'club-2',
          rangeMin: 130,
          rangeMax: 145,
          unit: 'yd',
          mode: 'carry',
          toleranceMode: 'absolute',
          tolerance: 5,
          toleranceUnit: 'yd',
          endedAt: 'x',
        },
      }),
    })

    expect(el.querySelector('#setup-origin').hidden).toBe(false)
    expect(el.querySelector('#setup-origin').textContent).toBe('Wie letzte Session')
    expect(el.querySelector('#setup-club-name').textContent).toBe('Eisen 7')
    expect(el.querySelector('#setup-range-value').textContent).toBe('130–145')
    expect(el.querySelector('#setup-range-unit').textContent).toBe('yd')
    expect(el.querySelector('#setup-facts').textContent).toBe('Carry · Toleranz ±5 yd')
    expect(el.querySelector('#tolerance-display').textContent).toBe('5 yd')
    expect(el.querySelector('#start-session').textContent).toBe('Session starten')
    // Footer navigation, not header actions.
    expect(el.querySelector('#open-sessions').textContent).toBe('Sessions')
    expect(el.querySelector('#open-config').textContent).toBe('Einstellungen')
    expect(el.querySelector('.view-header #open-sessions')).toBeNull()
    expect(el.querySelector('.view-header #open-config')).toBeNull()
  })

  it('hides the origin for the club fallback and voices the mode as a radio group', () => {
    const el = render()
    expect(el.querySelector('#setup-origin').hidden).toBe(true)
    const group = el.querySelector('.segment-group')
    expect(group.getAttribute('role')).toBe('radiogroup')
    expect(group.getAttribute('aria-labelledby')).toBe('mode-label')
    expect(el.querySelector('#mode-label').textContent).toBe('Modus')
    expect(el.querySelectorAll('input[name="mode"]')).toHaveLength(2)
    expect(el.querySelector('input[name="mode"][value="carry"]').checked).toBe(true)

    const total = el.querySelector('input[name="mode"][value="total"]')
    total.checked = true
    total.dispatchEvent(new Event('change'))
    expect(el.querySelector('#setup-facts').textContent).toContain('Total')
  })

  it('starts with the displayed range, mode and exact tolerance', () => {
    const onStartSession = vi.fn()
    const el = render({ onStartSession })

    start(el)

    expect(onStartSession).toHaveBeenCalledWith({
      clubId: 'club-1',
      rangeMin: 60,
      rangeMax: 110,
      mode: 'carry',
      toleranceMode: 'absolute',
      // The exact converted settings value, not the rounded display 5,5.
      tolerance: 5 / 0.9144,
    })
  })

  it('keeps the model in app state on every change', () => {
    const onSetupChange = vi.fn()
    const el = render({ onSetupChange })

    el.querySelector('#range-disclosure').click()
    setRange(el, '70', '120')

    expect(onSetupChange).toHaveBeenCalled()
    expect(onSetupChange.mock.lastCall[0]).toMatchObject({ rangeMin: 70, rangeMax: 120 })
  })

  it('switching the club resets range, mode and tolerance and drops the origin', () => {
    const onSetupChange = vi.fn()
    const el = render({
      clubs: [club, secondClub],
      onSetupChange,
      setup: resolveSetupDefaults({
        clubs: [club, secondClub],
        settings,
        lastSession: {
          clubId: 'club-1',
          rangeMin: 50,
          rangeMax: 100,
          unit: 'yd',
          mode: 'total',
          toleranceMode: 'absolute',
          tolerance: 8,
          toleranceUnit: 'yd',
          endedAt: 'x',
        },
      }),
    })

    el.querySelector('#club-disclosure').click()
    const select = el.querySelector('#club-select')
    select.value = 'club-2'
    select.dispatchEvent(new Event('change'))

    expect(el.querySelector('#setup-origin').hidden).toBe(true)
    expect(el.querySelector('#setup-club-name').textContent).toBe('Eisen 7')
    expect(el.querySelector('#setup-range-value').textContent).toBe('130–145')
    expect(el.querySelector('#setup-facts').textContent).toBe('Carry · Toleranz ±5,5 yd')
    expect(el.querySelector('#range-min').value).toBe('130')
    expect(onSetupChange.mock.lastCall[0]).toMatchObject({
      clubId: 'club-2',
      rangeMin: 130,
      rangeMax: 145,
      mode: 'carry',
      origin: 'club',
    })
  })

  it('marks an adjusted range and resets it to the club range', () => {
    const el = render()
    el.querySelector('#range-disclosure').click()
    setRange(el, 70, 120)

    expect(el.querySelector('#range-adjust').hidden).toBe(false)
    expect(el.querySelector('#range-adjust').textContent).toContain('angepasst')
    expect(el.querySelector('#range-adjust').textContent).toContain('zurücksetzen')

    el.querySelector('#range-reset').click()

    expect(el.querySelector('#range-adjust').hidden).toBe(true)
    expect(el.querySelector('#range-min').value).toBe('60')
    expect(el.querySelector('#range-max').value).toBe('110')
    expect(el.querySelector('#setup-range-value').textContent).toBe('60–110')
  })

  it('keeps the open disclosure in the model so a re-render stays open', () => {
    const onSetupChange = vi.fn()
    const el = render({ onSetupChange })
    el.querySelector('#range-disclosure').click()

    const model = onSetupChange.mock.lastCall[0]
    expect(model.rangeOpened).toBe(true)

    const again = render({ setup: model })
    expect(again.querySelector('#range-fields').hidden).toBe(false)
    expect(again.querySelector('#range-disclosure').getAttribute('aria-expanded')).toBe('true')
  })

  it('shows the exact tolerance read-only and opens the fields on demand', () => {
    const el = render()
    const fields = el.querySelector('#tolerance-fields')
    expect(fields.hidden).toBe(true)
    expect(el.querySelector('#tolerance-display').textContent).toBe('5,5 yd')
    expect(el.querySelector('#tolerance-readonly').textContent).toContain('Toleranz')

    openTolerance(el)

    const button = el.querySelector('#tolerance-disclosure')
    expect(button.getAttribute('aria-expanded')).toBe('true')
    expect(button.getAttribute('aria-controls')).toBe('tolerance-fields')
    expect(fields.hidden).toBe(false)
    expect(el.querySelector('#tolerance-mode').value).toBe('absolute')
    expect(el.querySelector('#tolerance-value').value).toBe('5,5')
    expect(el.querySelector('#tolerance-unit').textContent).toBe('yd')
  })

  it('marks an adjusted tolerance and resets it to the settings default', () => {
    const el = render()
    openTolerance(el)
    const input = el.querySelector('#tolerance-value')
    input.value = '6'
    input.dispatchEvent(new Event('input'))

    expect(el.querySelector('#tolerance-adjust').hidden).toBe(false)
    expect(el.querySelector('#tolerance-display').textContent).toBe('6 yd')

    el.querySelector('#tolerance-reset').click()

    expect(el.querySelector('#tolerance-adjust').hidden).toBe(true)
    expect(el.querySelector('#tolerance-display').textContent).toBe('5,5 yd')
    expect(input.value).toBe('5,5')
  })

  it('a tolerance mode switch clears the value instead of reinterpreting the digit', () => {
    const onStartSession = vi.fn()
    const el = render({ onStartSession })
    openTolerance(el)

    const mode = el.querySelector('#tolerance-mode')
    mode.value = 'percent'
    mode.dispatchEvent(new Event('change'))

    expect(el.querySelector('#tolerance-value').value).toBe('')
    expect(el.querySelector('#tolerance-unit').textContent).toBe('%')
    expect(el.querySelector('#setup-facts').textContent).toContain('Toleranz –')

    // 5 did not silently become 5 %: a start is blocked until a value exists.
    start(el)
    expect(onStartSession).not.toHaveBeenCalled()
    expect(el.querySelector('#tolerance-error').hidden).toBe(false)
  })

  it('validates inline instead of window.alert and focuses the range', () => {
    const onStartSession = vi.fn()
    const alert = vi.spyOn(window, 'alert').mockImplementation(() => {})
    const el = render({ onStartSession })
    document.body.appendChild(el)
    el.querySelector('#range-disclosure').click()
    setRange(el, 200, 150)

    start(el)

    expect(alert).not.toHaveBeenCalled()
    expect(onStartSession).not.toHaveBeenCalled()
    expect(el.querySelector('#range-error').hidden).toBe(false)
    expect(el.querySelector('#range-error').textContent).toBe('Min must be less than Max.')
    expect(el.querySelector('#range-max').getAttribute('aria-invalid')).toBe('true')
    expect(document.activeElement).toBe(el.querySelector('#range-max'))
    expect(el.querySelector('#start-session').getAttribute('aria-disabled')).toBe('true')
    expect(el.querySelector('#start-reason').textContent).toContain('Min must be less')
  })

  it('blocks a range above 250 when voice input is enabled', () => {
    const onStartSession = vi.fn()
    const el = render({ onStartSession, settings: { ...settings, voiceEnabled: true } })
    el.querySelector('#range-disclosure').click()
    setRange(el, 60, 300)

    start(el)

    expect(onStartSession).not.toHaveBeenCalled()
    expect(el.querySelector('#range-error').textContent).toContain('250')
    expect(el.querySelector('#range-unit-hint').textContent).toContain('250')
  })

  it('accepts a decimal comma in the percent tolerance', () => {
    const onStartSession = vi.fn()
    const el = render({ onStartSession })
    openTolerance(el)
    const mode = el.querySelector('#tolerance-mode')
    mode.value = 'percent'
    mode.dispatchEvent(new Event('change'))
    const input = el.querySelector('#tolerance-value')
    input.value = '12,5'
    input.dispatchEvent(new Event('input'))
    start(el)

    expect(onStartSession).toHaveBeenCalledWith(
      expect.objectContaining({ toleranceMode: 'percent', tolerance: 12.5 })
    )
  })

  it('shows the in-flight state on the action', () => {
    const el = render({ starting: true })
    const button = el.querySelector('#start-session')
    expect(button.textContent).toBe('Startet …')
    expect(button.disabled).toBe(true)
    expect(button.getAttribute('aria-busy')).toBe('true')
  })

  it('renders the first-start path without a disabled session action', () => {
    const onCreateClub = vi.fn()
    const onStartSession = vi.fn()
    const el = render({ clubs: [], onCreateClub, onStartSession })

    const button = el.querySelector('#start-session')
    expect(button.textContent).toBe('Ersten Schläger anlegen')
    expect(button.disabled).toBe(false)
    expect(el.querySelector('#club-select')).toBeNull()
    expect(el.querySelector('#range-min')).toBeNull()
    expect(el.querySelector('.segment-group')).toBeNull()
    expect(el.querySelector('#tolerance-readonly')).toBeNull()
    expect(el.textContent).toContain('Ohne Schläger kann keine Session starten.')

    button.click()
    expect(onCreateClub).toHaveBeenCalled()
    expect(onStartSession).not.toHaveBeenCalled()
  })
})

describe('renderSetupView club options (untrusted names)', () => {
  it('renders a markup name as option text, never as markup', () => {
    const payload = '<b>Eisen</b>'
    const el = render({ clubs: [{ ...club, name: payload }] })

    const option = el.querySelector('#club-select option')
    expect(option.textContent).toBe(`${payload} (60–110 yd)`)
    expect(option.querySelector('b')).toBeNull()
    expect(el.querySelectorAll('#club-select option')).toHaveLength(1)
    // The name is also plain text on the card.
    expect(el.querySelector('#setup-club-name').textContent).toBe(payload)
    expect(el.querySelector('#setup-club-name b')).toBeNull()
  })

  it('keeps an </option> payload inside its own option', () => {
    const payload = 'SW</option><img src=x onerror="window.__xss=1">'
    const el = render({ clubs: [{ ...club, name: payload }, { ...club, id: 'club-2', name: 'PW' }] })

    const options = el.querySelectorAll('#club-select option')
    expect(options).toHaveLength(2)
    expect(options[0].textContent).toContain(payload)
    expect(el.querySelector('#club-select img')).toBeNull()
    expect(window.__xss).toBeUndefined()
  })

  it('keeps the id and range datasets intact for a hostile name', () => {
    const onStartSession = vi.fn()
    const el = render({ clubs: [{ ...club, name: '" onfocus="window.__xss=2' }], onStartSession })

    const option = el.querySelector('#club-select option')
    expect(option.value).toBe('club-1')
    expect(option.dataset.min).toBe('60')
    expect(option.dataset.max).toBe('110')

    start(el)
    expect(onStartSession).toHaveBeenCalledWith(expect.objectContaining({ clubId: 'club-1' }))
    expect(window.__xss).toBeUndefined()
  })
})

describe('setupView in English', () => {
  it('renders labels, the start action and decimal distances in English', async () => {
    await changeLanguage('en')
    const el = render({ settings: { ...settings, threshold: 5.5, thresholdUnit: 'yd' } })

    expect(el.querySelector('h1').textContent).toBe('New session')
    expect(el.querySelector('#start-session').textContent).toBe('Start session')
    expect(el.querySelector('#open-sessions').textContent).toBe('Sessions')
    expect(el.querySelector('#open-config').textContent).toBe('Settings')
    expect(el.querySelector('#setup-facts').textContent).toContain('±5.5 yd')
    expect(el.textContent).not.toContain('Neue Session')
  })

  it('renders the range error in English', async () => {
    await changeLanguage('en')
    const result = validateSetupValues({ rangeMinRaw: '0', rangeMaxRaw: '100' })
    expect(result.message).toBe('Min must be greater than 0.')
  })
})

describe('setupView model status', () => {
  const metreClub = { id: 'club-1', name: 'SW', minDistance: 60, maxDistance: 110, unit: 'm' }
  const metreSettings = { ...settings, unit: 'm', thresholdUnit: 'm' }

  function model(overrides = {}) {
    return {
      club_id: 'club-1',
      club_name: 'SW',
      unit: 'm',
      threshold: 10,
      epsilon: 0.1,
      generated_at: '2026-11-30T12:00:00+00:00',
      sample_count: 42,
      weights: [
        { distance: 60, weight: 0.5 },
        { distance: 110, weight: 0.5 },
      ],
      ...overrides,
    }
  }

  function renderModel(overrides = {}) {
    return render({
      clubs: [metreClub],
      settings: metreSettings,
      ...overrides,
    })
  }

  it('names the random fallback while no model is loaded', () => {
    const el = renderModel({ modelFor: () => null })

    expect(el.querySelector('#model-status').textContent).toBe(
      'Kein Modell geladen – Ziele zufällig im Bereich.'
    )
    expect(el.querySelector('#load-model').textContent).toBe('Modell laden')
    expect(el.querySelector('#load-model').disabled).toBe(false)
    expect(el.querySelector('#model-notice').hidden).toBe(true)
    expect(el.querySelector('#model-range-notice').hidden).toBe(true)
  })

  it('shows "Modell aktiv" with generation date and sample size', () => {
    const el = renderModel({ modelFor: () => model() })

    const status = el.querySelector('#model-status')
    expect(status.textContent).toContain('Modell aktiv')
    expect(status.textContent).toMatch(/Stand 30\.11\.2026/)
    expect(status.textContent).toContain('42 Schläge')
    expect(status.querySelector('.setup-model-badge')).not.toBeNull()
  })

  it('renders the singular sample size', () => {
    const el = renderModel({ modelFor: () => model({ sample_count: 1 }) })
    expect(el.querySelector('#model-status').textContent).toContain('1 Schlag')
  })

  it('warns when the model range deviates from the configured range', () => {
    const el = renderModel({
      modelFor: () => model({ weights: [{ distance: 80, weight: 1 }] }),
    })

    const notice = el.querySelector('#model-range-notice')
    expect(notice.hidden).toBe(false)
    expect(notice.textContent).toBe(
      'Modellbereich 80–80 m weicht von der eingestellten Spanne ab.'
    )
  })

  it('shows no range notice when both ranges match', () => {
    const el = renderModel({ modelFor: () => model() })
    expect(el.querySelector('#model-range-notice').hidden).toBe(true)
  })

  it('shows the 404 notice for the selected club', () => {
    const el = renderModel({
      modelFor: () => null,
      modelNotice: { clubId: 'club-1', kind: 'notFound' },
    })

    const notice = el.querySelector('#model-notice')
    expect(notice.hidden).toBe(false)
    expect(notice.textContent).toBe('Noch kein Modell verfügbar')
    expect(notice.classList.contains('error')).toBe(false)
  })

  it('shows a technical failure as the English error text', () => {
    const el = renderModel({
      modelFor: () => null,
      modelNotice: {
        clubId: 'club-1',
        kind: 'error',
        message: 'Server unreachable. The local model stays unchanged.',
      },
    })

    const notice = el.querySelector('#model-notice')
    expect(notice.hidden).toBe(false)
    expect(notice.textContent).toBe(
      'Server unreachable. The local model stays unchanged.'
    )
    expect(notice.classList.contains('error')).toBe(true)
  })

  it('hides a notice of another club', () => {
    const el = renderModel({
      modelFor: () => null,
      modelNotice: { clubId: 'club-2', kind: 'notFound' },
    })
    expect(el.querySelector('#model-notice').hidden).toBe(true)
  })

  it('loads the model of the selected club on the button', () => {
    const onLoadModel = vi.fn()
    const el = renderModel({ modelFor: () => null, onLoadModel })

    el.querySelector('#load-model').click()

    expect(onLoadModel).toHaveBeenCalledWith('club-1')
  })

  it('disables the button while the download of this club runs', () => {
    const onLoadModel = vi.fn()
    const el = renderModel({ modelFor: () => null, modelLoading: 'club-1', onLoadModel })

    const button = el.querySelector('#load-model')
    expect(button.disabled).toBe(true)
    expect(button.getAttribute('aria-busy')).toBe('true')
    expect(button.textContent).toBe('Lädt …')
    button.click()
    expect(onLoadModel).not.toHaveBeenCalled()
  })

  it('follows the club selection to that club model', () => {
    const second = { id: 'club-2', name: 'Eisen 7', minDistance: 130, maxDistance: 145, unit: 'm' }
    const el = render({
      clubs: [metreClub, second],
      settings: metreSettings,
      modelFor: (clubId) => (clubId === 'club-1' ? model() : null),
    })

    expect(el.querySelector('#model-status').textContent).toContain('Modell aktiv')

    const select = el.querySelector('#club-select')
    select.value = 'club-2'
    select.dispatchEvent(new Event('change'))

    expect(el.querySelector('#model-status').textContent).toBe(
      'Kein Modell geladen – Ziele zufällig im Bereich.'
    )
  })
})
