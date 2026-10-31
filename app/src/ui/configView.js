import { displayValue } from '../logic/units.js'
import { getVoiceStateLabel, VOICE_STATES, ASR_MODELS } from '../voice/voiceInput.js'

export function renderConfigView({
  clubs,
  settings,
  voiceStatus,
  onSaveClub,
  onDeleteClub,
  onUpdateSettings,
  onToggleVoiceEnabled,
  onVoiceModelChange,
  onBack,
}) {
  const el = document.createElement('section')
  el.className = 'view config-view'

  const unit = settings?.unit ?? 'yd'
  const threshold = settings?.threshold ?? 5
  const thresholdUnit = settings?.thresholdUnit ?? 'm'
  const serverUrl = settings?.serverUrl ?? 'http://wedge.internal'

  el.innerHTML = `
    <header class="view-header">
      <button type="button" class="btn btn-secondary" id="config-back">← Zurück</button>
      <h1>Einstellungen</h1>
      <span></span>
    </header>

    <section class="config-section">
      <h2>Schläger</h2>
      <ul class="club-list">
        ${clubs.map((c) => `
          <li data-id="${c.id}">
            <span>${c.name} — ${displayValue(c.minDistance, c.unit, unit)}–${displayValue(c.maxDistance, c.unit, unit)} ${unit}</span>
            <div class="club-actions">
              <button type="button" class="btn btn-small btn-edit" data-id="${c.id}">Bearbeiten</button>
              <button type="button" class="btn btn-small btn-danger" data-id="${c.id}">Löschen</button>
            </div>
          </li>
        `).join('')}
      </ul>

      <form class="club-form" id="club-form">
        <input type="hidden" id="club-id">
        <label for="club-name">Name</label>
        <input id="club-name" type="text" required placeholder="z. B. SW">

        <div class="range-row">
          <div>
            <label for="club-min">Min</label>
            <input id="club-min" type="number" inputmode="numeric" min="1" required>
          </div>
          <div>
            <label for="club-max">Max</label>
            <input id="club-max" type="number" inputmode="numeric" min="1" required>
          </div>
          <span class="unit-label">${unit}</span>
        </div>

        <p class="error hidden" id="club-error">Min muss kleiner als Max sein und beide größer als 0.</p>
        <button type="submit" class="btn btn-primary" id="save-club">Speichern</button>
      </form>
    </section>

    <section class="config-section">
      <h2>App-Einstellungen</h2>
      <form class="settings-form" id="settings-form">
        <label for="settings-unit">Anzeige-Einheit</label>
        <select id="settings-unit">
          <option value="yd" ${unit === 'yd' ? 'selected' : ''}>Yards</option>
          <option value="m" ${unit === 'm' ? 'selected' : ''}>Meter</option>
        </select>

        <label for="settings-threshold">Fehlschlag-Schwelle (${thresholdUnit})</label>
        <input id="settings-threshold" type="number" inputmode="numeric" min="1" value="${threshold}">

        <label for="settings-server">Server-URL</label>
        <input id="settings-server" type="url" value="${serverUrl}">

        <p class="ios-warning">Hinweis: iOS kann lokale Daten bei längerem Nicht-Gebrauch der App löschen. Synchronisiere regelmäßig, um Daten zu sichern.</p>

        <button type="submit" class="btn btn-primary">Einstellungen speichern</button>
      </form>
    </section>

    <section class="config-section">
      <h2>Spracheingabe</h2>
      <div class="settings-form">
        <label class="toggle-row" for="settings-voice-enabled">
          <span>Sprachmodell laden</span>
          <input id="settings-voice-enabled" type="checkbox" switch ${settings?.voiceEnabled ? 'checked' : ''}>
        </label>

        <label for="settings-voice-model">Modell</label>
        <select id="settings-voice-model" ${(voiceStatus?.state === VOICE_STATES.LOADING && !window.__E2E_VOICE_MOCK__) ? 'disabled' : ''}>
          ${Object.keys(ASR_MODELS).map((key) => `
            <option value="${key}" ${settings?.voiceModel === key ? 'selected' : ''}>
              ${key === 'tiny' ? 'tiny (~39 MB)' : 'base (~75 MB)'}
            </option>
          `).join('')}
        </select>

        <p class="hint">Das Modell wird einmal heruntergeladen und dann offline genutzt. Audio verlässt das Gerät nicht.</p>
        <p id="voice-status" class="voice-status ${voiceStatus?.state === VOICE_STATES.ERROR ? 'error' : ''}">
          ${getVoiceStatusText(voiceStatus, settings)}
        </p>
      </div>
    </section>
  `

  const clubForm = el.querySelector('#club-form')
  const clubIdInput = el.querySelector('#club-id')
  const clubNameInput = el.querySelector('#club-name')
  const clubMinInput = el.querySelector('#club-min')
  const clubMaxInput = el.querySelector('#club-max')
  const clubError = el.querySelector('#club-error')

  el.querySelectorAll('.btn-edit').forEach((btn) => {
    btn.addEventListener('click', () => {
      const club = clubs.find((c) => c.id === btn.dataset.id)
      if (!club) return
      clubIdInput.value = club.id
      clubNameInput.value = club.name
      clubMinInput.value = displayValue(club.minDistance, club.unit, unit)
      clubMaxInput.value = displayValue(club.maxDistance, club.unit, unit)
    })
  })

  el.querySelectorAll('.btn-danger').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (window.confirm('Schläger wirklich löschen? Aufgezeichnete Schläge bleiben erhalten.')) {
        onDeleteClub(btn.dataset.id)
      }
    })
  })

  clubForm?.addEventListener('submit', (e) => {
    e.preventDefault()
    const min = Number(clubMinInput.value)
    const max = Number(clubMaxInput.value)

    if (min <= 0 || max <= 0 || min >= max) {
      clubError.classList.remove('hidden')
      return
    }
    clubError.classList.add('hidden')

    onSaveClub({
      id: clubIdInput.value || undefined,
      name: clubNameInput.value.trim(),
      minDistance: min,
      maxDistance: max,
    })

    clubForm.reset()
    clubIdInput.value = ''
  })

  function getVoiceStatusText(status, settings) {
    if (!status || status.state === VOICE_STATES.IDLE || status.state === 'uninitialized') {
      return settings?.voiceEnabled ? 'Nicht geladen' : 'Deaktiviert'
    }
    if (status.state === VOICE_STATES.LOADING) {
      const pct = Math.round((status.progress ?? 0) * 100)
      return `Wird geladen … ${pct}%`
    }
    if (status.state === VOICE_STATES.ERROR) {
      return `Fehler: ${status.error ?? 'Laden fehlgeschlagen'}`
    }
    if (status.state === 'ready') {
      return 'Bereit'
    }
    return getVoiceStateLabel(status.state)
  }

  el.querySelector('#settings-form')?.addEventListener('submit', (e) => {
    e.preventDefault()
    onUpdateSettings({
      unit: el.querySelector('#settings-unit').value,
      threshold: Number(el.querySelector('#settings-threshold').value),
      serverUrl: el.querySelector('#settings-server').value,
    })
  })

  const voiceToggle = el.querySelector('#settings-voice-enabled')
  voiceToggle?.addEventListener('change', () => {
    onToggleVoiceEnabled?.(voiceToggle.checked)
  })

  const voiceModelSelect = el.querySelector('#settings-voice-model')
  voiceModelSelect?.addEventListener('change', () => {
    onVoiceModelChange?.(voiceModelSelect.value)
  })

  el.querySelector('#config-back')?.addEventListener('click', onBack)

  return el
}
