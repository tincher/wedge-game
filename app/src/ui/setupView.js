import { convert, displayValue } from '../logic/units.js'
import { formatNumber } from '../i18n/format.js'
import { t } from '../i18n/index.js'

// The speech grammar only knows 1–250 (see voice-shot-entry): with voice input
// enabled a target outside that range could neither be announced nor
// recognized, so the card caps the range there. Without voice input the manual
// numpad drives the session and 1–999 is the usable range.
const VOICE_RANGE_MAX = 250
const MANUAL_RANGE_MAX = 999

/**
 * Tolerance for display, at most one decimal place. `displayValue` rounds to
 * whole numbers and would show "5 yd" for the stored 5.47 yd default – a
 * silent 9 % offset against what the session really uses.
 *
 * @param {number} value
 * @param {'yd'|'m'|'%'} unit
 * @returns {string} e.g. "5,5 yd", "5 yd", "7,5 %"
 */
export function formatToleranceValue(value, unit) {
  const formatted = formatToleranceNumber(value)
  if (formatted === '') return ''
  return unit === '%' ? `${formatted} %` : `${formatted} ${unit}`
}

/** Number part of {@link formatToleranceValue} (for an input's value). */
export function formatToleranceNumber(value) {
  const number = Number(value)
  if (!Number.isFinite(number)) return ''
  return formatNumber(number, { maximumFractionDigits: 1 })
}

/**
 * The card's tolerance text ("5,5 yd" / "7,5 %"). An empty value means the
 * user switched the mode and has to enter the value again.
 */
export function toleranceDisplayText({ mode, value, unit }) {
  if (value === null || value === undefined || value === '') return ''
  return formatToleranceValue(value, mode === 'percent' ? '%' : unit)
}

/**
 * Settings default converted exactly into the session/display unit. Absolute
 * values are stored in `thresholdUnit` (session-tolerance semantics); only
 * percent values are unit-independent.
 */
export function settingsToleranceBase(settings) {
  const unit = settings?.unit ?? 'yd'
  const mode = settings?.thresholdMode ?? 'absolute'
  const threshold = Number(settings?.threshold ?? 5)
  const thresholdUnit = settings?.thresholdUnit ?? 'm'
  return {
    mode,
    value: mode === 'percent' ? threshold : convert(threshold, thresholdUnit, unit),
  }
}

/** Stored club range in the display unit (whole numbers, like the numpad). */
export function clubRangeInUnit(club, unit) {
  return {
    min: displayValue(club.minDistance, club.unit, unit),
    max: displayValue(club.maxDistance, club.unit, unit),
  }
}

/**
 * Starting values of the pre-shot card, in this order:
 *   1. the last completed session (its club must still exist) – the card names
 *      that origin ("Wie letzte Session"),
 *   2. otherwise the club of the most recent session (ended or not),
 *   3. otherwise the first configured club,
 * each with the club's stored range and mode Carry.
 *
 * `lastSession` is the newest session with `endedAt`; `lastClubId` is the club
 * of the newest session of any state (used for "zuletzt benutzter Schläger").
 * A session or club whose club no longer exists never wins.
 */
export function resolveSetupDefaults({ clubs = [], settings = null, lastSession = null, lastClubId = null } = {}) {
  const unit = settings?.unit ?? 'yd'
  const toleranceBase = settingsToleranceBase(settings)
  const clubById = (id) => clubs.find((club) => club.id === id) ?? null

  if (clubs.length === 0) {
    return {
      empty: true,
      clubId: null,
      rangeMin: null,
      rangeMax: null,
      mode: 'carry',
      toleranceMode: toleranceBase.mode,
      tolerance: toleranceBase.value,
      toleranceBase,
      rangeBase: { min: null, max: null },
      origin: null,
    }
  }

  const sessionClub = lastSession ? clubById(lastSession.clubId) : null
  if (lastSession && sessionClub) {
    // Session values live in the session's own unit; the card shows (and the
    // next session stores) the active display unit.
    const sessionUnit = lastSession.unit ?? unit
    const rangeMin = displayValue(lastSession.rangeMin, sessionUnit, unit)
    const rangeMax = displayValue(lastSession.rangeMax, sessionUnit, unit)
    const toleranceMode = lastSession.toleranceMode ?? toleranceBase.mode
    const tolerance =
      lastSession.tolerance == null
        ? toleranceBase.value
        : toleranceMode === 'percent'
          ? lastSession.tolerance
          : convert(lastSession.tolerance, lastSession.toleranceUnit ?? sessionUnit, unit)
    return {
      empty: false,
      clubId: sessionClub.id,
      rangeMin,
      rangeMax,
      mode: lastSession.mode ?? 'carry',
      toleranceMode,
      tolerance,
      // Baseline of the marker: what the card was seeded with. "zurücksetzen"
      // restores the settings default (see renderSetupView).
      toleranceBase: { mode: toleranceMode, value: tolerance },
      rangeBase: { min: rangeMin, max: rangeMax },
      origin: 'last-session',
    }
  }

  const club = (lastClubId && clubById(lastClubId)) || clubs[0]
  const range = clubRangeInUnit(club, unit)
  return {
    empty: false,
    clubId: club.id,
    rangeMin: range.min,
    rangeMax: range.max,
    mode: 'carry',
    toleranceMode: toleranceBase.mode,
    tolerance: toleranceBase.value,
    toleranceBase,
    rangeBase: range,
    origin: 'club',
  }
}

/**
 * Which values deviate from the card's baseline. The marker ("angepasst ·
 * zurücksetzen") is derived from the model, not from the DOM, so a re-render
 * keeps it.
 */
export function setupDiffersFromDefaults(setup) {
  const rangeBase = setup?.rangeBase
  const range =
    Boolean(rangeBase) &&
    (Number(setup?.rangeMin) !== Number(rangeBase.min) ||
      Number(setup?.rangeMax) !== Number(rangeBase.max))
  const toleranceBase = setup?.toleranceBase
  const tolerance =
    Boolean(toleranceBase) &&
    (setup?.toleranceMode !== toleranceBase.mode ||
      Number(setup?.tolerance) !== Number(toleranceBase.value))
  return { range, tolerance }
}

/**
 * Parses one field value. Accepts the German decimal comma as a decimal
 * separator (`12,5` → 12.5) and never drops it – a comma must not turn 12,5
 * into 125.
 *
 * @returns {{ ok: true, value: number } | { ok: false, reason: 'empty'|'format' }}
 */
export function parseNumberInput(raw) {
  const text = String(raw ?? '').trim()
  if (text === '') return { ok: false, reason: 'empty' }
  if (!/^\d+([.,]\d+)?$/.test(text)) return { ok: false, reason: 'format' }
  const value = Number(text.replace(',', '.'))
  if (!Number.isFinite(value)) return { ok: false, reason: 'format' }
  return { ok: true, value }
}

/**
 * Validation of the card's editable values before a start. The returned
 * message is the German inline text for the first invalid value; `field` names
 * the input that must receive the focus.
 *
 * `toleranceEdited: false` means the tolerance still is the untouched settings
 * default: it is exact (e.g. 5.468 yd) and its display is rounded for the
 * input, so its raw text must not be re-validated as the session value.
 */
export function validateSetupValues({
  rangeMinRaw,
  rangeMaxRaw,
  toleranceMode = 'absolute',
  toleranceRaw,
  toleranceEdited = true,
  maxRange = MANUAL_RANGE_MAX,
  unit = 'yd',
  voiceEnabled = false,
} = {}) {
  const min = parseNumberInput(rangeMinRaw)
  if (!min.ok) {
    return {
      valid: false,
      field: 'range-min',
      message:
        min.reason === 'empty'
          ? t('setup.errors.minMaxEmpty')
          : t('setup.errors.minInteger'),
    }
  }
  if (!Number.isInteger(min.value)) {
    return { valid: false, field: 'range-min', message: t('setup.errors.minInteger') }
  }
  if (min.value <= 0) {
    return { valid: false, field: 'range-min', message: t('setup.errors.minPositive') }
  }

  const max = parseNumberInput(rangeMaxRaw)
  if (!max.ok) {
    return {
      valid: false,
      field: 'range-max',
      message:
        max.reason === 'empty'
          ? t('setup.errors.minMaxEmpty')
          : t('setup.errors.maxInteger'),
    }
  }
  if (!Number.isInteger(max.value)) {
    return { valid: false, field: 'range-max', message: t('setup.errors.maxInteger') }
  }
  if (max.value <= 0) {
    return { valid: false, field: 'range-max', message: t('setup.errors.maxPositive') }
  }
  if (min.value >= max.value) {
    return { valid: false, field: 'range-max', message: t('setup.errors.minBelowMax') }
  }
  if (max.value > maxRange) {
    return {
      valid: false,
      field: 'range-max',
      message: t(
        voiceEnabled ? 'setup.errors.maxAboveRangeVoice' : 'setup.errors.maxAboveRange',
        { max: maxRange, unit }
      ),
    }
  }

  if (!toleranceEdited) return { valid: true, field: null, message: '' }

  const tolerance = parseNumberInput(toleranceRaw)
  if (!tolerance.ok) {
    return {
      valid: false,
      field: 'tolerance',
      message:
        tolerance.reason === 'empty'
          ? t('setup.errors.toleranceEmpty')
          : t('setup.errors.toleranceNumber'),
    }
  }
  if (tolerance.value <= 0) {
    return { valid: false, field: 'tolerance', message: t('setup.errors.tolerancePositive') }
  }
  if (toleranceMode === 'absolute' && !Number.isInteger(tolerance.value)) {
    return { valid: false, field: 'tolerance', message: t('setup.errors.toleranceInteger') }
  }
  return { valid: true, field: null, message: '' }
}

/**
 * The setup screen as a pre-shot card: it confirms the session about to start
 * (club, range as display number, mode, tolerance) instead of configuring it.
 * Exactly one primary action starts it; "Sessions" and "Einstellungen" are
 * secondary footer actions.
 *
 * `setup` is the model owned by `app.js` (so a re-render keeps the selection);
 * every edit calls `onSetupChange(nextSetup)`.
 * Club names come from IndexedDB (and via sync from a server): they are built
 * per DOM and never interpolated into markup (see
 * `openspec/specs/untrusted-content-rendering`).
 */
export function renderSetupView({
  setup = null,
  clubs = [],
  settings = null,
  starting = false,
  onSetupChange,
  onStartSession,
  onCreateClub,
  onOpenConfig,
  onOpenSessions,
} = {}) {
  const el = document.createElement('section')
  el.className = 'view setup-view'

  const unit = settings?.unit ?? 'yd'
  const voiceEnabled = Boolean(settings?.voiceEnabled)
  const maxRange = voiceEnabled ? VOICE_RANGE_MAX : MANUAL_RANGE_MAX
  // Reset target for the tolerance: the settings default. A last-session card
  // may be seeded with a session override; "zurücksetzen" restores the
  // settings value (design decision 3).
  const toleranceDefaults = settingsToleranceBase(settings)
  let model = setup ? { ...setup } : resolveSetupDefaults({ clubs, settings })
  // Errors appear on the first start attempt and are kept up to date while the
  // user corrects the value (design: inline validation instead of window.alert).
  let attempted = false
  // An untouched tolerance is the exact settings value; its input shows a
  // rounded display, so only an edit replaces it.
  let toleranceEdited = false

  const header = () => `
    <header class="view-header setup-header">
      <h1 tabindex="-1">${t('setup.title')}</h1>
    </header>
  `

  const footer = () => `
    <div class="setup-footer">
      <button type="button" class="btn btn-secondary" id="open-sessions">${t('common.sessions')}</button>
      <button type="button" class="btn btn-secondary" id="open-config">${t('config.index.title')}</button>
    </div>
  `

  if (model.empty) {
    el.innerHTML = `
      ${header()}
      <section class="pre-shot pre-shot-empty">
        <p class="setup-empty-title">${t('setup.emptyTitle')}</p>
        <div class="pre-shot-actions">
          <button type="button" class="btn btn-primary btn-large" id="start-session">${t('setup.emptyAction')}</button>
          <p class="hint">${t('setup.emptyHint')}</p>
          ${footer()}
        </div>
      </section>
    `
    el.querySelector('#start-session')?.addEventListener('click', () => onCreateClub?.())
  } else {
    el.innerHTML = `
      ${header()}
      <section class="pre-shot">
        <p class="setup-origin" id="setup-origin" hidden>${t('setup.originLastSession')}</p>

        <div class="setup-club">
          <span class="setup-club-name" id="setup-club-name"></span>
          <button type="button" class="btn btn-secondary setup-change" id="club-disclosure" aria-expanded="${model.clubOpened ? 'true' : 'false'}" aria-controls="club-select-row">${t('setup.changeClub')}</button>
        </div>
        <div class="setup-field-group" id="club-select-row" ${model.clubOpened ? '' : 'hidden'}>
          <label class="field-label" for="club-select">${t('setup.clubLabel')}</label>
          <select id="club-select"></select>
        </div>

        <div class="setup-display">
          <span class="setup-range" id="setup-range-value"></span>
          <span class="setup-range-unit" id="setup-range-unit">${unit}</span>
        </div>
        <p class="setup-facts" id="setup-facts"></p>
        <div class="setup-adjusts">
          <p class="setup-adjust" id="range-adjust" hidden>${t('setup.rangeAdjusted')} · <button type="button" class="setup-reset" id="range-reset">${t('setup.reset')}</button></p>
          <p class="setup-adjust" id="tolerance-adjust" hidden>${t('setup.toleranceAdjusted')} · <button type="button" class="setup-reset" id="tolerance-reset">${t('setup.reset')}</button></p>
        </div>

        <div class="segment-group" role="radiogroup" aria-labelledby="mode-label">
          <span class="segment-label" id="mode-label">${t('setup.modeLabel')}</span>
          <label class="segment">
            <input type="radio" name="mode" value="carry">
            <span class="segment-face">${t('common.mode.carry')}</span>
          </label>
          <label class="segment">
            <input type="radio" name="mode" value="total">
            <span class="segment-face">${t('common.mode.total')}</span>
          </label>
        </div>

        <button type="button" class="setup-disclosure" id="range-disclosure" aria-expanded="${model.rangeOpened ? 'true' : 'false'}" aria-controls="range-fields">${t('setup.rangeDisclosure')}</button>
        <fieldset class="setup-fields" id="range-fields" ${model.rangeOpened ? '' : 'hidden'}>
          <legend>${t('setup.rangeLegend')}</legend>
          <div class="field-row">
            <div>
              <label class="field-label" for="range-min">${t('setup.min')}</label>
              <input id="range-min" type="number" inputmode="numeric" min="1" max="${maxRange}" step="1" aria-describedby="range-unit-hint range-error">
            </div>
            <div>
              <label class="field-label" for="range-max">${t('setup.max')}</label>
              <input id="range-max" type="number" inputmode="numeric" min="1" max="${maxRange}" step="1" aria-describedby="range-unit-hint range-error">
            </div>
          </div>
          <p class="hint" id="range-unit-hint">${t(voiceEnabled ? 'setup.rangeHintVoice' : 'setup.rangeHint', { max: maxRange, unit })}</p>
          <p class="error" id="range-error" role="alert" hidden></p>
        </fieldset>

        <div class="tolerance-row">
          <p class="tolerance-readonly" id="tolerance-readonly">${t('setup.toleranceLabel')} <span id="tolerance-display"></span></p>
          <button type="button" class="btn btn-secondary setup-change" id="tolerance-disclosure" aria-expanded="${model.toleranceOpened ? 'true' : 'false'}" aria-controls="tolerance-fields" aria-label="${t('setup.toleranceChangeAria')}">${t('setup.change')}</button>
        </div>
        <fieldset class="setup-fields" id="tolerance-fields" ${model.toleranceOpened ? '' : 'hidden'}>
          <legend>${t('setup.toleranceLegend')}</legend>
          <label class="field-label" for="tolerance-mode">${t('setup.modeLabel')}</label>
          <select id="tolerance-mode">
            <option value="absolute">${t('setup.absolute')}</option>
            <option value="percent">${t('setup.percentOfTarget')}</option>
          </select>
          <div class="field-row">
            <div>
              <label class="field-label" for="tolerance-value">${t('setup.value')}</label>
              <input id="tolerance-value" type="text" inputmode="decimal" autocomplete="off" aria-describedby="tolerance-unit-hint tolerance-error">
            </div>
            <span class="unit-label" id="tolerance-unit" aria-hidden="true"></span>
          </div>
          <p class="hint" id="tolerance-unit-hint"></p>
          <p class="error" id="tolerance-error" role="alert" hidden></p>
        </fieldset>

        <div class="pre-shot-actions">
          <p class="sr-only" id="start-reason"></p>
          <button type="button" class="btn btn-primary btn-large" id="start-session" aria-describedby="start-reason">${t('setup.start')}</button>
          ${footer()}
        </div>
      </section>
    `
  }

  el.querySelector('#open-config')?.addEventListener('click', () => onOpenConfig?.())
  el.querySelector('#open-sessions')?.addEventListener('click', () => onOpenSessions?.())

  if (model.empty) return el

  const byId = (id) => el.querySelector(`#${id}`)
  const originEl = byId('setup-origin')
  const clubNameEl = byId('setup-club-name')
  const clubDisclosure = byId('club-disclosure')
  const clubRow = byId('club-select-row')
  const clubSelect = byId('club-select')
  const rangeValueEl = byId('setup-range-value')
  const rangeUnitEl = byId('setup-range-unit')
  const factsEl = byId('setup-facts')
  const rangeAdjustEl = byId('range-adjust')
  const toleranceAdjustEl = byId('tolerance-adjust')
  const rangeDisclosure = byId('range-disclosure')
  const rangeFields = byId('range-fields')
  const rangeMinInput = byId('range-min')
  const rangeMaxInput = byId('range-max')
  const rangeError = byId('range-error')
  const toleranceDisclosure = byId('tolerance-disclosure')
  const toleranceFields = byId('tolerance-fields')
  const toleranceModeSelect = byId('tolerance-mode')
  const toleranceValueInput = byId('tolerance-value')
  const toleranceUnitEl = byId('tolerance-unit')
  const toleranceUnitHint = byId('tolerance-unit-hint')
  const toleranceError = byId('tolerance-error')
  const toleranceDisplayEl = byId('tolerance-display')
  const startButton = byId('start-session')
  const startReason = byId('start-reason')
  const modeInputs = Array.from(el.querySelectorAll('input[name="mode"]'))

  // Club names are untrusted (IndexedDB/sync): per DOM, never as markup.
  for (const club of clubs) {
    const range = clubRangeInUnit(club, unit)
    const option = document.createElement('option')
    option.value = club.id
    option.dataset.min = range.min
    option.dataset.max = range.max
    option.textContent = `${club.name} (${range.min}–${range.max} ${unit})`
    clubSelect.appendChild(option)
  }

  const clubName = () => clubs.find((club) => club.id === model.clubId)?.name ?? ''
  const clubRange = () => {
    const club = clubs.find((entry) => entry.id === model.clubId)
    return club ? clubRangeInUnit(club, unit) : { min: model.rangeMin, max: model.rangeMax }
  }
  const isPercent = () => model.toleranceMode === 'percent'

  function currentValidity() {
    return validateSetupValues({
      rangeMinRaw: rangeMinInput.value,
      rangeMaxRaw: rangeMaxInput.value,
      toleranceMode: model.toleranceMode,
      toleranceRaw: toleranceValueInput.value,
      toleranceEdited,
      maxRange,
      unit,
      voiceEnabled,
    })
  }

  function setError(errorEl, message) {
    if (message) {
      errorEl.textContent = message
      errorEl.hidden = false
    } else {
      errorEl.textContent = ''
      errorEl.hidden = true
    }
  }

  function syncErrors(validity) {
    const show = attempted && !validity.valid
    setError(rangeError, show && String(validity.field).startsWith('range') ? validity.message : '')
    setError(toleranceError, show && validity.field === 'tolerance' ? validity.message : '')
    for (const [input, field] of [
      [rangeMinInput, 'range-min'],
      [rangeMaxInput, 'range-max'],
      [toleranceValueInput, 'tolerance'],
    ]) {
      if (show && validity.field === field) input.setAttribute('aria-invalid', 'true')
      else input.removeAttribute('aria-invalid')
    }
  }

  /**
   * Applies the model to every derived node. The card never re-renders as a
   * whole on an edit: the fields keep their values, the selection and the
   * focus, and a later full render (e.g. an online-status change) rebuilds the
   * same state from `app.js`.
   */
  function sync() {
    const diffs = setupDiffersFromDefaults(model)
    originEl.hidden = model.origin !== 'last-session'
    clubNameEl.textContent = clubName()
    if (clubSelect.value !== model.clubId) clubSelect.value = model.clubId
    rangeValueEl.textContent =
      model.rangeMin == null || model.rangeMax == null ? '–' : `${model.rangeMin}–${model.rangeMax}`
    rangeUnitEl.textContent = unit

    const toleranceText = toleranceDisplayText({
      mode: model.toleranceMode,
      value: model.tolerance,
      unit,
    })
    factsEl.textContent = toleranceText
      ? t('setup.facts', {
          mode: model.mode === 'total' ? t('common.mode.total') : t('common.mode.carry'),
          tolerance: `±${toleranceText}`,
        })
      : t('setup.factsNoTolerance', {
          mode: model.mode === 'total' ? t('common.mode.total') : t('common.mode.carry'),
        })
    toleranceDisplayEl.textContent = toleranceText || t('setup.toleranceUnset')

    rangeAdjustEl.hidden = !diffs.range
    toleranceAdjustEl.hidden = !diffs.tolerance

    toleranceModeSelect.value = model.toleranceMode
    toleranceUnitEl.textContent = isPercent() ? '%' : unit
    toleranceUnitHint.textContent = isPercent()
      ? t('setup.toleranceHintPercent')
      : t('setup.toleranceHintUnit', { unit })
    toleranceValueInput.inputMode = isPercent() ? 'decimal' : 'numeric'

    for (const input of modeInputs) input.checked = input.value === model.mode

    const validity = currentValidity()
    startButton.textContent = starting ? t('setup.starting') : t('setup.start')
    startButton.disabled = starting
    if (starting) startButton.setAttribute('aria-busy', 'true')
    else startButton.removeAttribute('aria-busy')
    if (!starting && !validity.valid) startButton.setAttribute('aria-disabled', 'true')
    else startButton.removeAttribute('aria-disabled')
    startReason.textContent = validity.valid ? '' : validity.message
    syncErrors(validity)
    return validity
  }

  function apply(patch) {
    model = { ...model, ...patch }
    onSetupChange?.(model)
  }

  function update(patch) {
    apply(patch)
    return sync()
  }

  function disclosure(key, button, panel, open, focusTarget) {
    const nextOpen = open ?? button.getAttribute('aria-expanded') !== 'true'
    button.setAttribute('aria-expanded', String(nextOpen))
    panel.hidden = !nextOpen
    // The open state is part of the model: a re-render must not close a panel
    // the user just opened (the values are seeded from `app.js` state).
    if (model[key] !== nextOpen) update({ [key]: nextOpen })
    else sync()
    if (nextOpen && focusTarget) focusTarget.focus()
  }

  function fillRangeInputs(range) {
    rangeMinInput.value = range.min == null ? '' : String(range.min)
    rangeMaxInput.value = range.max == null ? '' : String(range.max)
  }

  function fillToleranceInput() {
    toleranceValueInput.value = formatToleranceNumber(model.tolerance)
  }

  fillRangeInputs({ min: model.rangeMin, max: model.rangeMax })
  fillToleranceInput()
  clubSelect.value = model.clubId
  sync()

  clubDisclosure.addEventListener('click', () => {
    disclosure('clubOpened', clubDisclosure, clubRow, undefined, clubSelect)
  })

  clubSelect.addEventListener('change', () => {
    const club = clubs.find((entry) => entry.id === clubSelect.value)
    if (!club) return
    const range = clubRangeInUnit(club, unit)
    fillRangeInputs(range)
    // A different club resets range, mode and tolerance to that club's
    // defaults and drops the "Wie letzte Session" origin.
    toleranceEdited = false
    attempted = false
    update({
      clubId: club.id,
      rangeMin: range.min,
      rangeMax: range.max,
      rangeBase: range,
      mode: 'carry',
      toleranceMode: toleranceDefaults.mode,
      tolerance: toleranceDefaults.value,
      toleranceBase: toleranceDefaults,
      origin: 'club',
    })
    fillToleranceInput()
    disclosure('clubOpened', clubDisclosure, clubRow, false)
    clubDisclosure.focus()
  })

  for (const input of modeInputs) {
    input.addEventListener('change', () => {
      if (input.checked) update({ mode: input.value })
    })
  }

  rangeDisclosure.addEventListener('click', () => {
    disclosure('rangeOpened', rangeDisclosure, rangeFields, undefined, rangeMinInput)
  })

  toleranceDisclosure.addEventListener('click', () => {
    disclosure('toleranceOpened', toleranceDisclosure, toleranceFields, undefined, toleranceValueInput)
  })

  const onRangeInput = () => {
    const min = parseNumberInput(rangeMinInput.value)
    const max = parseNumberInput(rangeMaxInput.value)
    update({
      rangeMin: min.ok ? min.value : null,
      rangeMax: max.ok ? max.value : null,
    })
  }
  rangeMinInput.addEventListener('input', onRangeInput)
  rangeMaxInput.addEventListener('input', onRangeInput)

  toleranceValueInput.addEventListener('input', () => {
    toleranceEdited = true
    const parsed = parseNumberInput(toleranceValueInput.value)
    update({ tolerance: parsed.ok ? parsed.value : null })
  })

  toleranceModeSelect.addEventListener('change', () => {
    // A mode switch never reinterprets the digit: the field is emptied and the
    // user enters the value in the new unit (spec: "ausdrücklich umrechnen
    // oder leeren").
    toleranceValueInput.value = ''
    toleranceEdited = true
    update({ toleranceMode: toleranceModeSelect.value, tolerance: null })
  })

  byId('range-reset').addEventListener('click', () => {
    const range = clubRange()
    fillRangeInputs(range)
    update({ rangeMin: range.min, rangeMax: range.max, rangeBase: range })
    rangeMinInput.focus()
  })

  byId('tolerance-reset').addEventListener('click', () => {
    toleranceEdited = false
    apply({
      toleranceMode: toleranceDefaults.mode,
      tolerance: toleranceDefaults.value,
      toleranceBase: toleranceDefaults,
    })
    fillToleranceInput()
    sync()
  })

  startButton.addEventListener('click', () => {
    if (starting) return
    attempted = true
    const validity = sync()
    if (!validity.valid) {
      // Bring the offending field into view and focus: the error text lives at
      // that row, and the start is blocked until it is corrected.
      if (validity.field === 'tolerance') {
        disclosure('toleranceOpened', toleranceDisclosure, toleranceFields, true)
        toleranceValueInput.focus()
      } else {
        disclosure('rangeOpened', rangeDisclosure, rangeFields, true)
        ;(validity.field === 'range-min' ? rangeMinInput : rangeMaxInput).focus()
      }
      return
    }
    onStartSession?.({
      clubId: model.clubId,
      rangeMin: Number(rangeMinInput.value),
      rangeMax: Number(rangeMaxInput.value),
      mode: model.mode,
      toleranceMode: model.toleranceMode,
      // Already in the session unit and exact: an untouched default keeps the
      // converted settings value instead of the rounded display.
      tolerance: model.tolerance,
    })
  })

  return el
}
