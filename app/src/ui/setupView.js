import { displayValue } from '../logic/units.js'

export function renderSetupView({ clubs, settings, onStartSession, onOpenConfig, onOpenSessions }) {
  const el = document.createElement('section')
  el.className = 'view setup-view'

  const unit = settings?.unit ?? 'yd'
  const thresholdMode = settings?.thresholdMode ?? 'absolute'
  const thresholdUnit = settings?.thresholdUnit ?? 'm'
  const threshold = settings?.threshold ?? 5
  // Absolute defaults are shown in the session unit (converted only for
  // display); the exact value is converted when the session starts.
  const initialToleranceValue = thresholdMode === 'percent' ? threshold : displayValue(threshold, thresholdUnit, unit)

  el.innerHTML = `
    <header class="view-header">
      <h1>Neue Session</h1>
      <div class="header-actions">
        <button type="button" class="btn btn-secondary" id="open-sessions">Sessions</button>
        <button type="button" class="btn btn-secondary" id="open-config">Einstellungen</button>
      </div>
    </header>

    <div class="setup-form">
      <label for="club-select">Schläger</label>
      <select id="club-select" ${clubs.length === 0 ? 'disabled' : ''}>
        ${clubs.length === 0 ? '<option>Keine Schläger vorhanden</option>' : ''}
      </select>

      ${clubs.length === 0 ? '<p class="hint">Lege in den Einstellungen mindestens einen Schläger an.</p>' : ''}

      <div class="range-row">
        <div>
          <label for="range-min">Min</label>
          <input id="range-min" type="number" inputmode="numeric" min="1" value="${clubs[0] ? displayValue(clubs[0].minDistance, clubs[0].unit, unit) : ''}">
        </div>
        <div>
          <label for="range-max">Max</label>
          <input id="range-max" type="number" inputmode="numeric" min="1" value="${clubs[0] ? displayValue(clubs[0].maxDistance, clubs[0].unit, unit) : ''}">
        </div>
        <span class="unit-label">${unit}</span>
      </div>

      <fieldset class="mode-select">
        <legend>Modus</legend>
        <label><input type="radio" name="mode" value="carry" checked> Carry</label>
        <label><input type="radio" name="mode" value="total"> Total</label>
      </fieldset>

      <fieldset class="mode-select tolerance-select">
        <legend>Fehlschlag-Schwelle</legend>
        <label for="tolerance-mode">Modus</label>
        <select id="tolerance-mode">
          <option value="absolute" ${thresholdMode === 'absolute' ? 'selected' : ''}>Absolut</option>
          <option value="percent" ${thresholdMode === 'percent' ? 'selected' : ''}>Prozentual vom Ziel</option>
        </select>

        <div class="range-row">
          <div>
            <label for="tolerance-value">Wert</label>
            <input id="tolerance-value" type="number" inputmode="${thresholdMode === 'percent' ? 'decimal' : 'numeric'}" min="${thresholdMode === 'percent' ? '0.1' : '1'}" step="${thresholdMode === 'percent' ? 'any' : '1'}" value="${initialToleranceValue}">
          </div>
          <span class="unit-label" id="tolerance-unit">${thresholdMode === 'percent' ? '%' : unit}</span>
        </div>
      </fieldset>

      <button type="button" class="btn btn-primary btn-large" id="start-session" ${clubs.length === 0 ? 'disabled' : ''}>Session starten</button>
    </div>
  `

  const clubSelect = el.querySelector('#club-select')

  // Club names come from IndexedDB (and via sync from a server): build the
  // options per DOM so a stored name can never leave the text context –
  // no template interpolation of `c.name` (see escape-untrusted-strings).
  for (const c of clubs) {
    const min = displayValue(c.minDistance, c.unit, unit)
    const max = displayValue(c.maxDistance, c.unit, unit)
    const option = document.createElement('option')
    option.value = c.id
    option.dataset.min = min
    option.dataset.max = max
    option.textContent = `${c.name} (${min}–${max} ${unit})`
    clubSelect?.appendChild(option)
  }

  const rangeMinInput = el.querySelector('#range-min')
  const rangeMaxInput = el.querySelector('#range-max')
  const toleranceModeSelect = el.querySelector('#tolerance-mode')
  const toleranceValueInput = el.querySelector('#tolerance-value')
  const toleranceUnitLabel = el.querySelector('#tolerance-unit')

  clubSelect?.addEventListener('change', () => {
    const option = clubSelect.selectedOptions[0]
    rangeMinInput.value = option.dataset.min
    rangeMaxInput.value = option.dataset.max
  })

  toleranceModeSelect?.addEventListener('change', () => {
    const isPercent = toleranceModeSelect.value === 'percent'
    toleranceUnitLabel.textContent = isPercent ? '%' : unit
    toleranceValueInput.inputMode = isPercent ? 'decimal' : 'numeric'
    toleranceValueInput.min = isPercent ? '0.1' : '1'
    toleranceValueInput.step = isPercent ? 'any' : '1'
  })

  el.querySelector('#open-config')?.addEventListener('click', onOpenConfig)
  el.querySelector('#open-sessions')?.addEventListener('click', onOpenSessions)

  el.querySelector('#start-session')?.addEventListener('click', () => {
    const selected = clubSelect.selectedOptions[0]
    const mode = el.querySelector('input[name="mode"]:checked').value
    const rangeMin = Number(rangeMinInput.value)
    const rangeMax = Number(rangeMaxInput.value)

    if (!selected || rangeMin <= 0 || rangeMax <= 0 || rangeMin >= rangeMax) {
      window.alert('Bitte eine gültige Range eingeben (Min < Max, beide > 0).')
      return
    }

    const toleranceMode = toleranceModeSelect.value
    const toleranceRaw = toleranceValueInput.value.trim()
    const toleranceValue = Number(toleranceRaw)

    if (toleranceRaw === '' || !Number.isFinite(toleranceValue) || toleranceValue <= 0) {
      window.alert('Bitte eine gültige Fehlschlag-Schwelle größer als 0 eingeben.')
      return
    }
    if (toleranceMode === 'absolute' && !Number.isInteger(toleranceValue)) {
      window.alert('Die absolute Fehlschlag-Schwelle muss eine ganze Zahl sein.')
      return
    }

    // Unchanged absolute defaults are passed as null so the exact settings
    // value (in its own unit) is converted for the session instead of the
    // rounded value shown in the input.
    const toleranceChanged = toleranceMode !== thresholdMode || toleranceValue !== initialToleranceValue
    const tolerance = toleranceMode === 'absolute' && !toleranceChanged ? null : toleranceValue

    onStartSession({ clubId: selected.value, rangeMin, rangeMax, mode, toleranceMode, tolerance })
  })

  return el
}
