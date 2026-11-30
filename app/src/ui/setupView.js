import {
  MANUAL_RANGE_MAX,
  VOICE_RANGE_MAX,
  clubRangeInUnit,
  formatToleranceNumber,
  parseNumberInput,
  resolveSetupDefaults,
  settingsToleranceBase,
  setupDiffersFromDefaults,
  toleranceDisplayText,
  validateSetupValues,
} from './setupModel.js'

export {
  clubRangeInUnit,
  formatToleranceNumber,
  formatToleranceValue,
  parseNumberInput,
  resolveSetupDefaults,
  settingsToleranceBase,
  setupDiffersFromDefaults,
  toleranceDisplayText,
  validateSetupValues,
} from './setupModel.js'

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
      <h1 tabindex="-1">Neue Session</h1>
    </header>
  `

  const footer = () => `
    <div class="setup-footer">
      <button type="button" class="btn btn-secondary" id="open-sessions">Sessions</button>
      <button type="button" class="btn btn-secondary" id="open-config">Einstellungen</button>
    </div>
  `

  if (model.empty) {
    el.innerHTML = `
      ${header()}
      <section class="pre-shot pre-shot-empty">
        <p class="setup-empty-title">Noch kein Schläger</p>
        <div class="pre-shot-actions">
          <button type="button" class="btn btn-primary btn-large" id="start-session">Ersten Schläger anlegen</button>
          <p class="hint">Ohne Schläger kann keine Session starten.</p>
          ${footer()}
        </div>
      </section>
    `
    el.querySelector('#start-session')?.addEventListener('click', () => onCreateClub?.())
  } else {
    el.innerHTML = `
      ${header()}
      <section class="pre-shot">
        <p class="setup-origin" id="setup-origin" hidden>Wie letzte Session</p>

        <div class="setup-club">
          <span class="setup-club-name" id="setup-club-name"></span>
          <button type="button" class="btn btn-secondary setup-change" id="club-disclosure" aria-expanded="${model.clubOpened ? 'true' : 'false'}" aria-controls="club-select-row">Schläger ändern</button>
        </div>
        <div class="setup-field-group" id="club-select-row" ${model.clubOpened ? '' : 'hidden'}>
          <label class="field-label" for="club-select">Schläger</label>
          <select id="club-select"></select>
        </div>

        <div class="setup-display">
          <span class="setup-range" id="setup-range-value"></span>
          <span class="setup-range-unit" id="setup-range-unit">${unit}</span>
        </div>
        <p class="setup-facts" id="setup-facts"></p>
        <div class="setup-adjusts">
          <p class="setup-adjust" id="range-adjust" hidden>Range angepasst · <button type="button" class="setup-reset" id="range-reset">zurücksetzen</button></p>
          <p class="setup-adjust" id="tolerance-adjust" hidden>Toleranz angepasst · <button type="button" class="setup-reset" id="tolerance-reset">zurücksetzen</button></p>
        </div>

        <div class="segment-group" role="radiogroup" aria-labelledby="mode-label">
          <span class="segment-label" id="mode-label">Modus</span>
          <label class="segment">
            <input type="radio" name="mode" value="carry">
            <span class="segment-face">Carry</span>
          </label>
          <label class="segment">
            <input type="radio" name="mode" value="total">
            <span class="segment-face">Total</span>
          </label>
        </div>

        <button type="button" class="setup-disclosure" id="range-disclosure" aria-expanded="${model.rangeOpened ? 'true' : 'false'}" aria-controls="range-fields">Range anpassen</button>
        <fieldset class="setup-fields" id="range-fields" ${model.rangeOpened ? '' : 'hidden'}>
          <legend>Range</legend>
          <div class="field-row">
            <div>
              <label class="field-label" for="range-min">Min</label>
              <input id="range-min" type="number" inputmode="numeric" min="1" max="${maxRange}" step="1" aria-describedby="range-unit-hint range-error">
            </div>
            <div>
              <label class="field-label" for="range-max">Max</label>
              <input id="range-max" type="number" inputmode="numeric" min="1" max="${maxRange}" step="1" aria-describedby="range-unit-hint range-error">
            </div>
          </div>
          <p class="hint" id="range-unit-hint">Werte von 1 bis ${maxRange} ${unit}${
            voiceEnabled ? ' (Grenze der Spracheingabe)' : ''
          }.</p>
          <p class="error" id="range-error" role="alert" hidden></p>
        </fieldset>

        <div class="tolerance-row">
          <p class="tolerance-readonly" id="tolerance-readonly">Toleranz <span id="tolerance-display"></span></p>
          <button type="button" class="btn btn-secondary setup-change" id="tolerance-disclosure" aria-expanded="${model.toleranceOpened ? 'true' : 'false'}" aria-controls="tolerance-fields" aria-label="Toleranz ändern">ändern</button>
        </div>
        <fieldset class="setup-fields" id="tolerance-fields" ${model.toleranceOpened ? '' : 'hidden'}>
          <legend>Toleranz</legend>
          <label class="field-label" for="tolerance-mode">Modus</label>
          <select id="tolerance-mode">
            <option value="absolute">Absolut</option>
            <option value="percent">Prozentual vom Ziel</option>
          </select>
          <div class="field-row">
            <div>
              <label class="field-label" for="tolerance-value">Wert</label>
              <input id="tolerance-value" type="text" inputmode="decimal" autocomplete="off" aria-describedby="tolerance-unit-hint tolerance-error">
            </div>
            <span class="unit-label" id="tolerance-unit" aria-hidden="true"></span>
          </div>
          <p class="hint" id="tolerance-unit-hint"></p>
          <p class="error" id="tolerance-error" role="alert" hidden></p>
        </fieldset>

        <div class="pre-shot-actions">
          <p class="sr-only" id="start-reason"></p>
          <button type="button" class="btn btn-primary btn-large" id="start-session" aria-describedby="start-reason">Session starten</button>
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
    factsEl.textContent = `${model.mode === 'total' ? 'Total' : 'Carry'} · Toleranz ${
      toleranceText ? `±${toleranceText}` : '–'
    }`
    toleranceDisplayEl.textContent = toleranceText || 'nicht gesetzt'

    rangeAdjustEl.hidden = !diffs.range
    toleranceAdjustEl.hidden = !diffs.tolerance

    toleranceModeSelect.value = model.toleranceMode
    toleranceUnitEl.textContent = isPercent() ? '%' : unit
    toleranceUnitHint.textContent = isPercent()
      ? 'Anteil der Ziel-Distanz in Prozent.'
      : `Werte in ${unit}.`
    toleranceValueInput.inputMode = isPercent() ? 'decimal' : 'numeric'

    for (const input of modeInputs) input.checked = input.value === model.mode

    const validity = currentValidity()
    startButton.textContent = starting ? 'Startet …' : 'Session starten'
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
