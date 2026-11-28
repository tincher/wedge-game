import { displayValue } from '../logic/units.js'
import { normalizeServerUrl } from '../sync/syncService.js'
import { getVoiceStateLabel, VOICE_STATES } from '../voice/voiceInput.js'

/**
 * Text of the voice model status line. Shared with the in-place updater in
 * `app.js`: a running model download reports progress per network chunk and
 * must only touch this line instead of re-rendering (and thereby resetting)
 * the whole settings form.
 */
export function getVoiceStatusText(status, settings) {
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

/**
 * Text of the connection-test result line. Shared with the in-place updater in
 * `app.js`: a running (or finished) connection test must only touch this line.
 * A full re-render rebuilt the settings form from the stored settings, which
 * discarded the URL the user had just typed (and the focus) whenever the test
 * failed – fixing a typo required re-entering everything.
 */
export function getSyncTestResultText(syncTestResult) {
  return syncTestResult?.message ?? ''
}

function formatSyncDate(isoString) {
  if (!isoString) return null
  const date = new Date(isoString)
  if (Number.isNaN(date.getTime())) return null
  return date.toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' })
}

/**
 * Text of the sync status line (pending count, last sync, last result). Shared
 * with the in-place updater in `app.js` for the same reason as above.
 */
export function getSyncStatusText({ pendingCount = 0, settings, syncResult } = {}) {
  const lastSyncDate = formatSyncDate(settings?.lastSyncAt)
  const lastSyncText = lastSyncDate
    ? `Letzter Sync: ${lastSyncDate} (${settings?.lastSyncCount ?? 0} Datensätze)`
    : 'Letzter Sync: noch keiner'
  const pendingText = `Ausstehend: ${pendingCount} ${pendingCount === 1 ? 'Datensatz' : 'Datensätze'}`
  const syncResultText = syncResult?.message ?? ''
  return `${pendingText} · ${lastSyncText}${syncResultText ? ` · ${syncResultText}` : ''}`
}

export function renderConfigView({
  clubs,
  settings,
  voiceStatus,
  pendingCount = 0,
  syncTestResult = null,
  syncResult = null,
  syncing = false,
  onSaveClub,
  onDeleteClub,
  onUpdateSettings,
  onToggleVoiceEnabled,
  onTestSyncConnection,
  onSyncNow,
  onExportAll,
  onExportServer,
  onBack,
}) {
  const el = document.createElement('section')
  el.className = 'view config-view'

  const unit = settings?.unit ?? 'yd'
  const thresholdMode = settings?.thresholdMode ?? 'absolute'
  const threshold = settings?.threshold ?? 5
  const thresholdUnit = settings?.thresholdUnit ?? 'm'
  const serverUrl = settings?.serverUrl ?? 'https://tincher.de'
  const syncEnabled = Boolean(settings?.syncEnabled)
  const syncSecret = settings?.syncSecret ?? ''
  // "Sync configured" = enabled, a valid explicit URL and a secret. Only then
  // can the server export succeed; an unconfigured app stays fully local.
  const syncConfigured =
    syncEnabled && Boolean(normalizeServerUrl(serverUrl)) && syncSecret.trim() !== ''
  const storageMode = settings?.storageMode ?? 'local-first'
  const retentionDays = settings?.retentionDays ?? 30

  const syncStatusText = getSyncStatusText({ pendingCount, settings, syncResult })
  const testText = getSyncTestResultText(syncTestResult)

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
        <button type="submit" class="btn btn-primary" id="save-club">Hinzufügen</button>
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

        <label for="settings-threshold-mode">Schwellen-Modus</label>
        <select id="settings-threshold-mode">
          <option value="absolute" ${thresholdMode === 'absolute' ? 'selected' : ''}>Absolut (Distanz)</option>
          <option value="percent" ${thresholdMode === 'percent' ? 'selected' : ''}>Prozentual vom Ziel</option>
        </select>

        <label for="settings-threshold" id="settings-threshold-label">Fehlschlag-Schwelle (${thresholdMode === 'percent' ? '%' : thresholdUnit})</label>
        <input id="settings-threshold" type="number" inputmode="${thresholdMode === 'percent' ? 'decimal' : 'numeric'}" min="${thresholdMode === 'percent' ? '0.1' : '1'}" step="${thresholdMode === 'percent' ? 'any' : '1'}" value="${threshold}">
        <p class="error hidden" id="settings-threshold-error">Die absolute Schwelle muss eine ganze Zahl größer als 0 sein.</p>

        <label for="settings-server">Server-URL</label>
        <input id="settings-server" type="url" value="${serverUrl}" placeholder="https://dein-server.example">

        <h3 class="config-subheading">Server-Sync</h3>

        <label class="toggle-row" for="settings-sync-enabled">
          <span>Sync aktivieren</span>
          <input id="settings-sync-enabled" type="checkbox" switch ${syncEnabled ? 'checked' : ''}>
        </label>
        <p class="hint">Aus (Default): Alle Daten bleiben ausschließlich lokal. Eine leere Server-URL gilt als nicht konfiguriert.</p>

        <label for="settings-sync-secret">Shared Secret</label>
        <input id="settings-sync-secret" type="password" value="${syncSecret}" autocomplete="off" placeholder="Bearer-Secret des Servers">

        <label for="settings-storage-mode">Speichermodus</label>
        <select id="settings-storage-mode">
          <option value="local-first" ${storageMode === 'local-first' ? 'selected' : ''}>Lokal zuerst (alles behalten)</option>
          <option value="minimal-local" ${storageMode === 'minimal-local' ? 'selected' : ''}>Minimal lokal (alte synced Sessions entfernen)</option>
        </select>

        <label for="settings-retention-days">Aufbewahrungsfrist (Tage)</label>
        <input id="settings-retention-days" type="number" inputmode="numeric" min="0" step="1" value="${retentionDays}">
        <p class="error hidden" id="settings-retention-error">Die Aufbewahrungsfrist muss eine ganze Zahl ab 0 sein.</p>

        <div class="sync-actions">
          <button type="button" class="btn btn-secondary" id="test-connection">Verbindung testen</button>
          <button type="button" class="btn btn-secondary" id="sync-now" ${syncing || !syncEnabled ? 'disabled' : ''}>
            ${syncing ? 'Synchronisiere …' : 'Jetzt synchronisieren'}
          </button>
        </div>
        <!--
          #sync-test-result and #sync-status are rendered unconditionally (empty
          text is fine): the in-place updaters in app.js patch exactly these
          nodes and must never fall back to a full render, which would revert a
          settings draft (e.g. a typed server URL) on the device.
        -->
        <p id="sync-test-result" class="sync-status ${syncTestResult?.ok === false ? 'error' : syncTestResult?.ok ? 'success' : ''}">${testText}</p>
        <p id="sync-status" class="sync-status ${syncResult?.status === 'error' ? 'error' : ''}">
          ${syncStatusText}
        </p>

        <p class="ios-warning">Hinweis: iOS kann lokale Daten bei längerem Nicht-Gebrauch der App löschen. Synchronisiere regelmäßig, um Daten zu sichern.</p>

        <button type="submit" class="btn btn-primary">Einstellungen speichern</button>
      </form>
    </section>

    <section class="config-section">
      <h2>Datenexport</h2>
      <div class="settings-form">
        <button type="button" class="btn btn-secondary" id="export-all-csv">Alle exportieren</button>
        <p class="hint">Exportiert alle lokal gespeicherten Sessions als eine CSV-Datei – auch offline.</p>
        ${syncConfigured ? `
          <button type="button" class="btn btn-secondary" id="export-server-csv">Vom Server exportieren</button>
          <p class="hint">Lädt den gesamten Server-Bestand als CSV – der Server muss erreichbar sein.</p>
        ` : ''}
        <p id="export-all-notice" class="hint export-notice hidden" role="status" aria-live="polite"></p>
        ${syncConfigured ? '<p id="export-server-notice" class="hint export-notice hidden" role="status" aria-live="polite"></p>' : ''}
      </div>
    </section>

    <section class="config-section">
      <h2>Spracheingabe</h2>
      <div class="settings-form">
        <label class="toggle-row" for="settings-voice-enabled">
          <span>Sprachmodell laden</span>
          <input id="settings-voice-enabled" type="checkbox" switch ${settings?.voiceEnabled ? 'checked' : ''}>
        </label>

        <p class="voice-model-label">Modell: <strong>Vosk de (1–250)</strong></p>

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
  let editingClub = null
  // The same form adds a club and edits an existing one. The label follows
  // the mode ("Schläger anlegen" vs. "Schläger bearbeiten").
  const clubSaveButton = el.querySelector('#save-club')

  el.querySelectorAll('.btn-edit').forEach((btn) => {
    btn.addEventListener('click', () => {
      const club = clubs.find((c) => c.id === btn.dataset.id)
      if (!club) return
      editingClub = club
      clubIdInput.value = club.id
      clubNameInput.value = club.name
      clubMinInput.value = displayValue(club.minDistance, club.unit, unit)
      clubMaxInput.value = displayValue(club.maxDistance, club.unit, unit)
      clubSaveButton.textContent = 'Speichern'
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

    const storedUnit = editingClub?.unit ?? unit
    const toStoredDistance = (value, originalDistance) => {
      if (!editingClub || editingClub.unit === unit) return value
      // The displayed value is rounded; preserve the original on a no-op edit
      // and reverse changed values through displayValue's exact convert() path.
      if (value === displayValue(originalDistance, editingClub.unit, unit)) return originalDistance
      return displayValue(value, unit, editingClub.unit)
    }

    onSaveClub({
      id: clubIdInput.value || undefined,
      name: clubNameInput.value.trim(),
      minDistance: toStoredDistance(min, editingClub?.minDistance),
      maxDistance: toStoredDistance(max, editingClub?.maxDistance),
      unit: storedUnit,
    })

    clubForm.reset()
    clubIdInput.value = ''
    editingClub = null
    clubSaveButton.textContent = 'Hinzufügen'
  })

  el.querySelector('#settings-form')?.addEventListener('submit', (e) => {
    e.preventDefault()
    const modeSelect = el.querySelector('#settings-threshold-mode')
    const thresholdInput = el.querySelector('#settings-threshold')
    const thresholdError = el.querySelector('#settings-threshold-error')

    const mode = modeSelect.value
    const rawValue = thresholdInput.value.trim()
    const value = Number(rawValue)
    const isPercent = mode === 'percent'

    if (rawValue === '' || !Number.isFinite(value) || value <= 0) {
      thresholdError.textContent = 'Die Fehlschlag-Schwelle muss größer als 0 sein.'
      thresholdError.classList.remove('hidden')
      return
    }
    if (!isPercent && !Number.isInteger(value)) {
      thresholdError.textContent = 'Die absolute Schwelle muss eine ganze Zahl sein.'
      thresholdError.classList.remove('hidden')
      return
    }
    thresholdError.classList.add('hidden')

    const retentionInput = el.querySelector('#settings-retention-days')
    const retentionError = el.querySelector('#settings-retention-error')
    const retentionRaw = retentionInput.value.trim()
    const retentionDays = Number(retentionRaw)
    if (retentionRaw === '' || !Number.isInteger(retentionDays) || retentionDays < 0) {
      retentionError.classList.remove('hidden')
      return
    }
    retentionError.classList.add('hidden')

    onUpdateSettings({
      unit: el.querySelector('#settings-unit').value,
      thresholdMode: mode,
      threshold: value,
      serverUrl: el.querySelector('#settings-server').value.trim(),
      syncEnabled: el.querySelector('#settings-sync-enabled').checked,
      syncSecret: el.querySelector('#settings-sync-secret').value,
      storageMode: el.querySelector('#settings-storage-mode').value,
      retentionDays,
    })
  })

  el.querySelector('#test-connection')?.addEventListener('click', () => {
    onTestSyncConnection?.({
      serverUrl: el.querySelector('#settings-server').value.trim(),
      syncSecret: el.querySelector('#settings-sync-secret').value,
    })
  })

  el.querySelector('#sync-now')?.addEventListener('click', () => {
    onSyncNow?.()
  })

  const exportNotice = el.querySelector('#export-all-notice')
  el.querySelector('#export-all-csv')?.addEventListener('click', async () => {
    try {
      const result = await onExportAll?.()
      if (!result) return
      if (result.ok) {
        const rows = result.rowCount === 1 ? '1 Zeile' : `${result.rowCount} Zeilen`
        exportNotice.textContent = `${rows} exportiert (${result.fileName}).`
      } else {
        exportNotice.textContent = 'Keine Sessions vorhanden – es wurde keine Datei erzeugt.'
      }
      exportNotice.classList.remove('hidden')
    } catch (error) {
      exportNotice.textContent = `Export fehlgeschlagen: ${error instanceof Error ? error.message : String(error)}`
      exportNotice.classList.remove('hidden')
    }
  })

  const serverExportButton = el.querySelector('#export-server-csv')
  const serverExportNotice = el.querySelector('#export-server-notice')
  serverExportButton?.addEventListener('click', async () => {
    serverExportButton.disabled = true
    serverExportNotice.textContent = 'Lade Server-Export …'
    serverExportNotice.classList.remove('hidden', 'error')
    try {
      const result = await onExportServer?.()
      serverExportNotice.textContent = result?.ok
        ? `CSV vom Server exportiert (${result.fileName}).`
        : 'Es wurde keine Datei erzeugt.'
    } catch (error) {
      serverExportNotice.textContent = `Export fehlgeschlagen: ${error instanceof Error ? error.message : String(error)}`
      serverExportNotice.classList.add('error')
    } finally {
      serverExportButton.disabled = false
      serverExportNotice.classList.remove('hidden')
    }
  })

  el.querySelector('#settings-threshold-mode')?.addEventListener('change', (e) => {
    const isPercent = e.target.value === 'percent'
    const thresholdLabel = el.querySelector('#settings-threshold-label')
    const thresholdInput = el.querySelector('#settings-threshold')
    const thresholdError = el.querySelector('#settings-threshold-error')
    thresholdLabel.textContent = `Fehlschlag-Schwelle (${isPercent ? '%' : thresholdUnit})`
    thresholdInput.inputMode = isPercent ? 'decimal' : 'numeric'
    thresholdInput.min = isPercent ? '0.1' : '1'
    thresholdInput.step = isPercent ? 'any' : '1'
    thresholdError.classList.add('hidden')
  })

  const voiceToggle = el.querySelector('#settings-voice-enabled')
  voiceToggle?.addEventListener('change', () => {
    onToggleVoiceEnabled?.(voiceToggle.checked)
  })

  el.querySelector('#config-back')?.addEventListener('click', onBack)

  return el
}
