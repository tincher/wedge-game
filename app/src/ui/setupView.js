import { displayValue } from '../logic/units.js'

export function renderSetupView({ clubs, settings, onStartSession, onOpenConfig, onOpenSessions }) {
  const el = document.createElement('section')
  el.className = 'view setup-view'

  const unit = settings?.unit ?? 'yd'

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
        ${clubs.map((c) => `<option value="${c.id}" data-min="${displayValue(c.minDistance, c.unit, unit)}" data-max="${displayValue(c.maxDistance, c.unit, unit)}">${c.name} (${displayValue(c.minDistance, c.unit, unit)}–${displayValue(c.maxDistance, c.unit, unit)} ${unit})</option>`).join('')}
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

      <button type="button" class="btn btn-primary btn-large" id="start-session" ${clubs.length === 0 ? 'disabled' : ''}>Session starten</button>
    </div>
  `

  const clubSelect = el.querySelector('#club-select')
  const rangeMinInput = el.querySelector('#range-min')
  const rangeMaxInput = el.querySelector('#range-max')

  clubSelect?.addEventListener('change', () => {
    const option = clubSelect.selectedOptions[0]
    rangeMinInput.value = option.dataset.min
    rangeMaxInput.value = option.dataset.max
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

    onStartSession({ clubId: selected.value, rangeMin, rangeMax, mode })
  })

  return el
}
