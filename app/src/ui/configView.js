import { convert, displayValue } from '../logic/units.js'
import { normalizeServerUrl } from '../sync/syncService.js'
import { getVoiceStateLabel, VOICE_STATES } from '../voice/voiceInput.js'
import { getBuildStamp } from '../buildInfo.js'

/**
 * Text of the voice model status line. Shared with the in-place updater in
 * `app.js`: a running model download reports progress per network chunk and
 * must only touch this line instead of re-rendering (and thereby resetting)
 * the whole settings screen.
 *
 * The switch state wins over the ASR state: with voice input disabled the line
 * always reads "Deaktiviert", never "Bereit" (the recognizer may still report
 * ready from a previous session).
 */
export function getVoiceStatusText(status, settings) {
  if (!settings?.voiceEnabled) {
    return 'Deaktiviert'
  }
  if (!status || status.state === VOICE_STATES.IDLE || status.state === 'uninitialized') {
    return 'Nicht geladen'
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

const UNIT_LABELS = { yd: 'Yards', m: 'Meter' }
// Dative form for hint sentences ("in Metern gespeichert").
const UNIT_LABELS_DATIVE = { yd: 'Yards', m: 'Metern' }
const AUTOSAVE_DEBOUNCE_MS = 400

function unitLabel(unit) {
  return UNIT_LABELS[unit] ?? unit
}

function unitLabelDative(unit) {
  return UNIT_LABELS_DATIVE[unit] ?? unitLabel(unit)
}

function formatDistance(value) {
  return new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 }).format(value)
}

function thresholdSummary(settings) {
  const mode = settings?.thresholdMode ?? 'absolute'
  const threshold = settings?.threshold ?? 5
  const thresholdUnit = settings?.thresholdUnit ?? 'm'
  // The index names the display unit and the tolerance separately, so
  // "Yards · 5 m" no longer reads as a contradiction.
  return mode === 'percent' ? `Toleranz ${threshold} %` : `Toleranz ${threshold} ${thresholdUnit}`
}

/**
 * Hint under the threshold field. The absolute value is stored in
 * `thresholdUnit` (session-tolerance semantics, never changed here); the hint
 * says so explicitly instead of labelling a metre value under a yards screen.
 */
export function thresholdHintText({ mode, thresholdUnit, unit }) {
  if (mode === 'percent') {
    return 'Gilt als Default für neue Sessions. Prozentual als Anteil der Ziel-Distanz.'
  }
  if (thresholdUnit === unit) {
    return `Gilt als Default für neue Sessions. Absolut in ${unitLabelDative(thresholdUnit)} – wie deine Anzeige-Einheit.`
  }
  return `Gilt als Default für neue Sessions. Absolut in ${unitLabelDative(thresholdUnit)} gespeichert; Anzeige-Einheit ist ${unitLabel(unit)}.`
}

/**
 * Rounded equivalent of the absolute threshold in the active display unit.
 * Display-only: nothing is converted or written back, sessions still convert
 * the exact stored value themselves.
 */
export function thresholdConvertedText({ mode, threshold, thresholdUnit, unit }) {
  if (mode === 'percent' || thresholdUnit === unit) return ''
  const value = Number(threshold)
  if (!Number.isFinite(value) || value <= 0) return ''
  return `Entspricht etwa ${formatDistance(convert(value, thresholdUnit, unit))} ${unit}.`
}

/* ------------------------------------------------------------------ */
/* Sync draft state (explicit save, honest feedback)                  */
/* ------------------------------------------------------------------ */

/**
 * Field ids of the sync group. Shared with `SETTING_FIELD_IDS` in `app.js` so
 * the draft store, the dirty derivation and the clear-on-save path name the
 * same fields.
 */
export const SYNC_FIELD_IDS = [
  'settings-sync-enabled',
  'settings-server',
  'settings-sync-secret',
  'settings-storage-mode',
  'settings-retention-days',
]

/** The persisted sync values, normalised to the defaults the view renders. */
export function getStoredSyncValues(settings) {
  return {
    syncEnabled: Boolean(settings?.syncEnabled),
    serverUrl: settings?.serverUrl ?? 'https://tincher.de',
    syncSecret: settings?.syncSecret ?? '',
    storageMode: settings?.storageMode ?? 'local-first',
    retentionDays: Number(settings?.retentionDays ?? 30),
  }
}

/**
 * Whether a form/draft state differs from what is stored.
 *
 * A render captures every field of the settings view - untouched ones too -
 * so "a draft exists" would be a false positive. Only an actual value
 * difference counts. The URL is compared trimmed (matching the submit path)
 * and the retention window numerically.
 */
export function syncValuesDiffer(stored, values) {
  // Normalise the baseline too: callers pass either raw settings or an
  // already-normalised object (the draft path), and a missing field must not
  // compare as NaN/undefined.
  const base = getStoredSyncValues(stored)
  const next = values ?? {}
  return (
    Boolean(next.syncEnabled) !== base.syncEnabled ||
    String(next.serverUrl ?? '').trim() !== String(base.serverUrl ?? '').trim() ||
    String(next.syncSecret ?? '') !== String(base.syncSecret ?? '') ||
    String(next.storageMode ?? '') !== String(base.storageMode ?? '') ||
    Number(next.retentionDays) !== Number(base.retentionDays)
  )
}

/**
 * Whether the in-memory settings draft (`state.configDraft.fields`, keyed by
 * field id) holds an unsaved sync change. Used by the index row so it can keep
 * telling the stored truth and still flag the differing draft.
 */
export function hasSyncDraft(settings, draftFields) {
  const fields = draftFields ?? {}
  if (!SYNC_FIELD_IDS.some((id) => Object.prototype.hasOwnProperty.call(fields, id))) {
    return false
  }
  const stored = getStoredSyncValues(settings)
  const pick = (id, fallback) => {
    const field = fields[id]
    if (!field) return fallback
    return field.checked !== undefined ? field.checked : field.value
  }
  return syncValuesDiffer(stored, {
    syncEnabled: pick('settings-sync-enabled', stored.syncEnabled),
    serverUrl: pick('settings-server', stored.serverUrl),
    syncSecret: pick('settings-sync-secret', stored.syncSecret),
    storageMode: pick('settings-storage-mode', stored.storageMode),
    retentionDays: pick('settings-retention-days', stored.retentionDays),
  })
}


function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

/** Ascending by displayed min distance, then max distance, then name. */
export function sortClubs(clubs, unit) {
  return [...clubs].sort((a, b) => {
    const aMin = displayValue(a.minDistance, a.unit, unit)
    const bMin = displayValue(b.minDistance, b.unit, unit)
    if (aMin !== bMin) return aMin - bMin
    const aMax = displayValue(a.maxDistance, a.unit, unit)
    const bMax = displayValue(b.maxDistance, b.unit, unit)
    if (aMax !== bMax) return aMax - bMax
    return String(a.name).localeCompare(String(b.name), 'de')
  })
}

function settingsHeader(title, rightHtml = '<span class="settings-header-spacer" aria-hidden="true"></span>') {
  // The title is the only in-flow child; back and header action sit absolutely
  // in the side columns. A visible "← Zurück" cannot coexist with the centred
  // title at 390 px (the label needs ~103 px, the side column only ~76 px), so
  // the back control is a 44x44 chevron with an accessible name. The header
  // keeps one height on all screens instead of growing to 75 px on three.
  return `
    <header class="view-header settings-header">
      <button type="button" class="btn btn-secondary settings-back" id="config-back" aria-label="Zurück" title="Zurück">←</button>
      <h1 tabindex="-1">${title}</h1>
      ${rightHtml}
    </header>
  `
}

function wireBack(el, onBack) {
  el.querySelector('#config-back')?.addEventListener('click', onBack)
}

/* ------------------------------------------------------------------ */
/* Index                                                              */
/* ------------------------------------------------------------------ */

function renderIndexView({ clubs, settings, unsavedDrafts = {}, onNavigate, onBack }) {
  const el = document.createElement('section')
  el.className = 'view config-view settings-index-view'
  const unit = settings?.unit ?? 'yd'

  const sorted = sortClubs(clubs, unit)
  const bagSummary = sorted.length === 0
    ? 'Noch keine'
    : `${sorted.length} · ${displayValue(sorted[0].minDistance, sorted[0].unit, unit)}–${displayValue(sorted[sorted.length - 1].maxDistance, sorted[sorted.length - 1].unit, unit)} ${unit}`
  const unitSummary = `${unitLabel(unit)} · ${thresholdSummary(settings)}`
  const voiceSummary = settings?.voiceEnabled ? 'An' : 'Aus'
  // The summary keeps reporting the *stored* state; the draft only adds a
  // marker, so the index never looks saved while IndexedDB still says "Aus".
  const syncSummary = settings?.syncEnabled ? 'An' : 'Aus'

  const rows = [
    { id: 'settings-row-clubs', screen: 'clubs', label: 'Schläger', summary: bagSummary },
    { id: 'settings-row-unit', screen: 'unit', label: 'Einheit und Schwelle', summary: unitSummary },
    { id: 'settings-row-voice', screen: 'voice', label: 'Spracheingabe', summary: voiceSummary },
    { id: 'settings-row-data', screen: 'data', label: 'Daten', summary: 'CSV-Export' },
    {
      id: 'settings-row-sync',
      screen: 'sync',
      label: 'Sync',
      summary: syncSummary,
      unsaved: Boolean(unsavedDrafts.sync),
    },
  ]

  el.innerHTML = `
    ${settingsHeader('Einstellungen')}
    <nav class="settings-index" aria-label="Einstellungen">
      ${rows.map((row) => `
        <button type="button" class="settings-row btn" id="${row.id}" data-screen="${row.screen}">
          <span class="settings-row-label">${row.label}</span>
          <span class="settings-row-summary">${escapeHtml(row.summary)}</span>
          ${row.unsaved ? '<span class="settings-row-unsaved">Ungespeicherte Änderung</span>' : ''}
          <span class="settings-row-chevron" aria-hidden="true">›</span>
        </button>
      `).join('')}
    </nav>
    <p id="settings-footer" class="settings-footer"><span class="build-stamp" id="build-stamp">Build: ${escapeHtml(getBuildStamp())}</span></p>
  `

  el.querySelectorAll('.settings-row').forEach((btn) => {
    btn.addEventListener('click', () => onNavigate?.(btn.dataset.screen))
  })
  wireBack(el, onBack)
  return el
}

/* ------------------------------------------------------------------ */
/* Einheit und Schwelle (autosave + validation gate)                  */
/* ------------------------------------------------------------------ */

function renderUnitThresholdView({ settings, onAutosaveSettings, onBack }) {
  const el = document.createElement('section')
  el.className = 'view config-view unit-view'
  const unit = settings?.unit ?? 'yd'
  const thresholdMode = settings?.thresholdMode ?? 'absolute'
  const threshold = settings?.threshold ?? 5
  const thresholdUnit = settings?.thresholdUnit ?? 'm'
  const isPercent = thresholdMode === 'percent'

  el.innerHTML = `
    ${settingsHeader('Einheit und Schwelle')}
    <form class="settings-form" id="unit-threshold-form" novalidate>
      <label for="settings-unit">Anzeige-Einheit</label>
      <select id="settings-unit">
        <option value="yd" ${unit === 'yd' ? 'selected' : ''}>Yards</option>
        <option value="m" ${unit === 'm' ? 'selected' : ''}>Meter</option>
      </select>

      <label for="settings-threshold-mode">Schwellen-Modus</label>
      <select id="settings-threshold-mode">
        <option value="absolute" ${thresholdMode === 'absolute' ? 'selected' : ''}>Absolut (Distanz)</option>
        <option value="percent" ${isPercent ? 'selected' : ''}>Prozentual vom Ziel</option>
      </select>

      <label for="settings-threshold" id="settings-threshold-label">Fehlschlag-Schwelle (${isPercent ? '%' : unitLabel(thresholdUnit)})</label>
      <input id="settings-threshold" type="number" inputmode="${isPercent ? 'decimal' : 'numeric'}" min="${isPercent ? '0.1' : '1'}" step="${isPercent ? 'any' : '1'}" value="${threshold}" aria-describedby="settings-threshold-error settings-threshold-hint">
      <p class="error hidden" id="settings-threshold-error">Die absolute Schwelle muss eine ganze Zahl größer als 0 sein.</p>
      <p class="hint" id="settings-threshold-hint"></p>
      <p class="hint" id="settings-threshold-converted"></p>
      <p class="saved-feedback" id="unit-saved" role="status" aria-live="polite"></p>
    </form>
  `

  const unitSelect = el.querySelector('#settings-unit')
  const modeSelect = el.querySelector('#settings-threshold-mode')
  const thresholdInput = el.querySelector('#settings-threshold')
  const thresholdLabel = el.querySelector('#settings-threshold-label')
  const thresholdHint = el.querySelector('#settings-threshold-hint')
  const thresholdConverted = el.querySelector('#settings-threshold-converted')
  const thresholdError = el.querySelector('#settings-threshold-error')
  const savedEl = el.querySelector('#unit-saved')

  const setSaved = (text) => { savedEl.textContent = text }

  function refreshThresholdCopy() {
    const percent = modeSelect.value === 'percent'
    const displayUnit = unitSelect.value || unit
    thresholdLabel.textContent = `Fehlschlag-Schwelle (${percent ? '%' : unitLabel(thresholdUnit)})`
    thresholdHint.textContent = thresholdHintText({
      mode: modeSelect.value,
      thresholdUnit,
      unit: displayUnit,
    })
    thresholdConverted.textContent = thresholdConvertedText({
      mode: modeSelect.value,
      threshold: thresholdInput.value,
      thresholdUnit,
      unit: displayUnit,
    })
    thresholdConverted.classList.toggle('hidden', thresholdConverted.textContent === '')
  }

  function validateThreshold() {
    const mode = modeSelect.value
    const raw = thresholdInput.value.trim()
    const value = Number(raw)
    const percent = mode === 'percent'
    if (raw === '' || !Number.isFinite(value) || value <= 0) {
      return { ok: false, error: 'Die Fehlschlag-Schwelle muss größer als 0 sein.' }
    }
    if (!percent && !Number.isInteger(value)) {
      return { ok: false, error: 'Die absolute Schwelle muss eine ganze Zahl sein.' }
    }
    return { ok: true, mode, value }
  }

  function showThresholdError(message) {
    thresholdError.textContent = message
    thresholdError.classList.remove('hidden')
    thresholdInput.setAttribute('aria-invalid', 'true')
    // Keep the focus in the offending field (contract: invalid keeps focus).
    if (el.isConnected && document.activeElement !== thresholdInput) {
      thresholdInput.focus({ preventScroll: true })
    }
  }

  function clearThresholdError() {
    thresholdError.classList.add('hidden')
    thresholdInput.removeAttribute('aria-invalid')
  }

  let thresholdTimer = null
  function attemptThresholdSave() {
    // The save is a state-level operation: it must fire even if the user has
    // navigated away (the detached field still holds the typed value), so a
    // quick "back" never drops a change. Only the DOM feedback needs the view.
    const result = validateThreshold()
    if (!result.ok) {
      showThresholdError(result.error)
      return
    }
    clearThresholdError()
    Promise.resolve(onAutosaveSettings?.({ thresholdMode: result.mode, threshold: result.value }))
      .then(() => { if (el.isConnected) setSaved('Gespeichert') })
      .catch(() => {})
  }
  function scheduleThresholdSave() {
    setSaved('')
    clearTimeout(thresholdTimer)
    thresholdTimer = setTimeout(attemptThresholdSave, AUTOSAVE_DEBOUNCE_MS)
  }

  let unitTimer = null
  unitSelect.addEventListener('change', () => {
    // The hint names the active display unit and its converted equivalent.
    refreshThresholdCopy()
    setSaved('')
    clearTimeout(unitTimer)
    unitTimer = setTimeout(() => {
      // A unit change writes only the display unit; sessions are never
      // re-converted. Fires even after navigating away (state-level save).
      Promise.resolve(onAutosaveSettings?.({ unit: unitSelect.value }))
        .then(() => { if (el.isConnected) setSaved('Gespeichert') })
        .catch(() => {})
    }, AUTOSAVE_DEBOUNCE_MS)
  })

  modeSelect.addEventListener('change', () => {
    const percent = modeSelect.value === 'percent'
    thresholdInput.inputMode = percent ? 'decimal' : 'numeric'
    thresholdInput.min = percent ? '0.1' : '1'
    thresholdInput.step = percent ? 'any' : '1'
    refreshThresholdCopy()
    scheduleThresholdSave()
  })

  thresholdInput.addEventListener('input', () => {
    refreshThresholdCopy()
    scheduleThresholdSave()
  })

  // app.js calls this after restoring a draft so an invalid restored value
  // shows its error again without scheduling a save.
  el.revalidateThreshold = () => {
    const result = validateThreshold()
    if (!result.ok) showThresholdError(result.error)
    else clearThresholdError()
  }

  // Initial copy (label, stored-unit hint, converted equivalent).
  refreshThresholdCopy()

  wireBack(el, onBack)
  return el
}

/* ------------------------------------------------------------------ */
/* Spracheingabe                                                      */
/* ------------------------------------------------------------------ */

function renderVoiceSettingsView({ settings, voiceStatus, onToggleVoiceEnabled, onBack }) {
  const el = document.createElement('section')
  el.className = 'view config-view voice-view'

  el.innerHTML = `
    ${settingsHeader('Spracheingabe')}
    <div class="settings-form" id="voice-form">
      <label class="toggle-row" for="settings-voice-enabled">
        <span>Spracheingabe</span>
        <input id="settings-voice-enabled" type="checkbox" role="switch" aria-checked="${settings?.voiceEnabled ? 'true' : 'false'}" ${settings?.voiceEnabled ? 'checked' : ''}>
      </label>
      <p class="voice-model-label">Modell: <strong>Vosk de (1–250)</strong></p>
      <p class="hint">Das Modell wird einmal heruntergeladen und dann offline genutzt. Audio verlässt das Gerät nicht.</p>
      <p id="voice-status" class="voice-status ${voiceStatus?.state === VOICE_STATES.ERROR ? 'error' : ''}">${getVoiceStatusText(voiceStatus, settings)}</p>
      <p class="saved-feedback" id="voice-saved" role="status" aria-live="polite"></p>
    </div>
  `

  const toggle = el.querySelector('#settings-voice-enabled')
  const savedEl = el.querySelector('#voice-saved')
  // A toggle is a discrete change: save immediately (no debounce) so a session
  // started right afterwards already sees the new voiceEnabled state.
  toggle.addEventListener('change', () => {
    // Keep the ARIA state in sync with the native checkbox state; the visual
    // switch stays the platform checkbox (role=switch makes the intent clear).
    toggle.setAttribute('aria-checked', String(toggle.checked))
    savedEl.textContent = ''
    Promise.resolve(onToggleVoiceEnabled?.(toggle.checked))
      .then(() => { if (el.isConnected) savedEl.textContent = 'Gespeichert' })
      .catch(() => {})
  })

  wireBack(el, onBack)
  return el
}

/* ------------------------------------------------------------------ */
/* Daten (CSV export)                                                 */
/* ------------------------------------------------------------------ */

function renderDataExportView({ settings, onExportAll, onExportServer, onBack }) {
  const el = document.createElement('section')
  el.className = 'view config-view data-view'
  const serverUrl = settings?.serverUrl ?? ''
  const syncConfigured =
    Boolean(settings?.syncEnabled) && Boolean(normalizeServerUrl(serverUrl)) && (settings?.syncSecret ?? '').trim() !== ''

  el.innerHTML = `
    ${settingsHeader('Daten')}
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
  `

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

  wireBack(el, onBack)
  return el
}

/* ------------------------------------------------------------------ */
/* Sync (explicit save)                                               */
/* ------------------------------------------------------------------ */

function renderSyncSettingsView({
  settings, pendingCount = 0, syncTestResult = null, syncResult = null, syncing = false,
  onUpdateSettings, onTestSyncConnection, onSyncNow, onBack,
}) {
  const el = document.createElement('section')
  el.className = 'view config-view sync-view'
  let storedSync = getStoredSyncValues(settings)
  const serverUrl = storedSync.serverUrl
  const syncEnabled = storedSync.syncEnabled
  const syncSecret = storedSync.syncSecret
  const storageMode = storedSync.storageMode
  const retentionDays = storedSync.retentionDays

  const syncStatusText = getSyncStatusText({ pendingCount, settings, syncResult })
  const testText = getSyncTestResultText(syncTestResult)

  el.innerHTML = `
    ${settingsHeader('Sync')}
    <form class="settings-form sync-form" id="settings-form" novalidate>
      <label class="toggle-row" for="settings-sync-enabled">
        <span>Sync aktivieren</span>
        <input id="settings-sync-enabled" type="checkbox" role="switch" aria-checked="${syncEnabled ? 'true' : 'false'}" ${syncEnabled ? 'checked' : ''}>
      </label>
      <p class="hint">Aus (Default): Alle Daten bleiben ausschließlich lokal. Eine leere Server-URL gilt als nicht konfiguriert.</p>

      <label for="settings-server">Server-URL</label>
      <input id="settings-server" type="url" value="${escapeHtml(serverUrl)}" placeholder="https://dein-server.example">

      <label for="settings-sync-secret">Shared Secret</label>
      <input id="settings-sync-secret" type="password" value="${escapeHtml(syncSecret)}" autocomplete="off" placeholder="Bearer-Secret des Servers">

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
        text is fine): the in-place updaters in app.js patch exactly these nodes
        and must never fall back to a full render, which would revert a settings
        draft (e.g. a typed server URL) on the device. Both are live regions so
        a failed connection test is announced.
      -->
      <p id="sync-test-result" class="sync-status ${syncTestResult?.ok === false ? 'error' : syncTestResult?.ok ? 'success' : ''}" role="status" aria-live="polite">${testText}</p>
      <p id="sync-status" class="sync-status ${syncResult?.status === 'error' ? 'error' : ''}">${syncStatusText}</p>

      <p class="ios-warning">Hinweis: iOS kann lokale Daten bei längerem Nicht-Gebrauch der App löschen. Synchronisiere regelmäßig, um Daten zu sichern.</p>

      <!-- Sync is the one explicit-save group. The bar sticks to the bottom of
           the viewport so the action is reachable without scrolling; the live
           line marks an unsaved draft and confirms a successful save. -->
      <div class="sync-save-bar" id="sync-save-bar">
        <p class="saved-feedback" id="sync-saved" role="status" aria-live="polite" tabindex="-1"></p>
        <button type="submit" class="btn btn-primary" id="save-sync">Speichern</button>
      </div>
    </form>
  `

  const form = el.querySelector('#settings-form')
  const savedEl = el.querySelector('#sync-saved')
  const saveBar = el.querySelector('#sync-save-bar')

  function readFormValues() {
    return {
      syncEnabled: el.querySelector('#settings-sync-enabled').checked,
      serverUrl: el.querySelector('#settings-server').value,
      syncSecret: el.querySelector('#settings-sync-secret').value,
      storageMode: el.querySelector('#settings-storage-mode').value,
      retentionDays: el.querySelector('#settings-retention-days').value,
    }
  }

  /**
   * The form is the source of truth for "unsaved": a fresh render captures
   * untouched fields too, so only a value difference against the stored
   * settings counts.
   */
  function refreshSyncDirtyState() {
    const syncToggle = el.querySelector('#settings-sync-enabled')
    syncToggle.setAttribute('aria-checked', String(syncToggle.checked))
    const dirty = syncValuesDiffer(storedSync, readFormValues())
    saveBar.classList.toggle('dirty', dirty)
    if (dirty) {
      // Only touch the live region when the text actually changes: re-setting
      // the same string on every keystroke can re-announce while typing.
      if (savedEl.textContent !== 'Ungespeicherte Änderungen') {
        savedEl.textContent = 'Ungespeicherte Änderungen'
      }
    } else if (savedEl.textContent === 'Ungespeicherte Änderungen') {
      savedEl.textContent = ''
    }
  }

  form.addEventListener('input', refreshSyncDirtyState)
  form.addEventListener('change', refreshSyncDirtyState)

  /**
   * Confirms a successful explicit save in place (app.js calls this after the
   * settings were written). No re-render: the freshly rendered live region
   * would be replaced and the focus lost again.
   */
  el.markSyncSaved = (nextSettings) => {
    storedSync = getStoredSyncValues(nextSettings)
    saveBar.classList.remove('dirty')
    savedEl.textContent = 'Gespeichert'
    const syncNowButton = el.querySelector('#sync-now')
    if (syncNowButton) syncNowButton.disabled = syncing || !storedSync.syncEnabled
    try {
      savedEl.focus({ preventScroll: true })
    } catch {
      savedEl.focus()
    }
  }

  // app.js re-runs this after restoring a draft (a restored toggle/URL must
  // mark the form dirty even though the initial render happened before it).
  el.refreshSyncDirtyState = refreshSyncDirtyState
  refreshSyncDirtyState()

  form.addEventListener('submit', (e) => {
    e.preventDefault()
    const retentionInput = el.querySelector('#settings-retention-days')
    const retentionError = el.querySelector('#settings-retention-error')
    const retentionRaw = retentionInput.value.trim()
    const retentionValue = Number(retentionRaw)
    if (retentionRaw === '' || !Number.isInteger(retentionValue) || retentionValue < 0) {
      retentionError.classList.remove('hidden')
      retentionInput.setAttribute('aria-invalid', 'true')
      retentionInput.focus({ preventScroll: true })
      return
    }
    retentionError.classList.add('hidden')
    retentionInput.removeAttribute('aria-invalid')

    onUpdateSettings?.({
      serverUrl: el.querySelector('#settings-server').value.trim(),
      syncEnabled: el.querySelector('#settings-sync-enabled').checked,
      syncSecret: el.querySelector('#settings-sync-secret').value,
      storageMode: el.querySelector('#settings-storage-mode').value,
      retentionDays: retentionValue,
    })
  })

  el.querySelector('#test-connection')?.addEventListener('click', () => {
    onTestSyncConnection?.({
      serverUrl: el.querySelector('#settings-server').value.trim(),
      syncSecret: el.querySelector('#settings-sync-secret').value,
    })
  })

  el.querySelector('#sync-now')?.addEventListener('click', () => onSyncNow?.())

  wireBack(el, onBack)
  return el
}

/* ------------------------------------------------------------------ */
/* Schläger (bag)                                                     */
/* ------------------------------------------------------------------ */

function renderBagView({
  clubs, settings, bagUi = { form: 'closed', editingId: null, confirmDeleteId: null }, undoClub = null,
  onSaveClub, onDeleteClub, onUndoDelete, onBack, onBagUiChange, onClubDraftChange,
}) {
  const el = document.createElement('section')
  el.className = 'view config-view bag-view'
  const unit = settings?.unit ?? 'yd'
  const sorted = sortClubs(clubs, unit)
  const editingClub = clubs.find((c) => c.id === bagUi.editingId) ?? null
  const confirmClub = clubs.find((c) => c.id === bagUi.confirmDeleteId) ?? null
  const formOpen = bagUi.form === 'add' || bagUi.form === 'edit'
  const isEdit = bagUi.form === 'edit'

  const listHtml = sorted.length === 0
    ? `
      <div class="bag-empty">
        <p class="bag-empty-title">Noch keine Schläger.</p>
        <p class="hint">Lege deinen ersten Schläger mit Name und Distanz-Range an, um eine Session zu starten.</p>
        <button type="button" class="btn btn-primary" id="empty-add-club">+ Hinzufügen</button>
      </div>
    `
    : `
      <ul class="club-list">
        ${sorted.map((c) => `
          <li data-id="${c.id}" class="${bagUi.editingId === c.id && isEdit ? 'editing' : ''}">
            <button type="button" class="club-row-main btn" data-id="${c.id}">
              <span class="club-row-name">${escapeHtml(c.name)}</span>
              <span class="club-row-range">${displayValue(c.minDistance, c.unit, unit)}–${displayValue(c.maxDistance, c.unit, unit)} ${unit}</span>
              <span class="club-row-chevron" aria-hidden="true">›</span>
            </button>
            <button type="button" class="club-row-delete btn btn-secondary" data-id="${c.id}" aria-label="${escapeHtml(c.name)} löschen">Löschen</button>
          </li>
        `).join('')}
      </ul>
    `

  const formTitle = isEdit && editingClub ? `Schläger bearbeiten – ${escapeHtml(editingClub.name)}` : 'Schläger hinzufügen'
  const saveLabel = isEdit ? 'Änderungen speichern' : 'Hinzufügen'

  el.innerHTML = `
    ${settingsHeader('Schläger', '<button type="button" class="btn btn-secondary" id="add-club">+ Hinzufügen</button>')}
    ${listHtml}
    <form class="club-form ${formOpen ? '' : 'hidden'}" id="club-form" novalidate>
      <h2 class="club-form-title" id="club-form-title">${formTitle}</h2>
      <input type="hidden" id="club-id" value="${isEdit && editingClub ? editingClub.id : ''}">
      <label for="club-name">Name</label>
      <input id="club-name" type="text" required placeholder="z. B. SW" autocomplete="off" maxlength="40" enterkeyhint="done" aria-describedby="club-error">

      <div class="range-row">
        <div>
          <label for="club-min">Min-Distanz</label>
          <input id="club-min" type="number" inputmode="numeric" min="1" required>
        </div>
        <div>
          <label for="club-max">Max-Distanz</label>
          <input id="club-max" type="number" inputmode="numeric" min="1" required>
        </div>
        <span class="unit-label">${unit}</span>
      </div>

      <p class="error hidden" id="club-error">Min muss kleiner als Max sein und beide größer als 0.</p>
      <div class="club-form-actions stacked">
        <button type="button" class="btn btn-secondary" id="cancel-club">Abbrechen</button>
        <button type="submit" class="btn btn-primary" id="save-club">${saveLabel}</button>
      </div>
    </form>

    <div class="delete-confirm ${confirmClub ? '' : 'hidden'}" id="delete-confirm" role="alertdialog" aria-labelledby="delete-confirm-title" aria-describedby="delete-confirm-text">
      <h2 id="delete-confirm-title">Schläger löschen?</h2>
      <p id="delete-confirm-text">„${confirmClub ? escapeHtml(confirmClub.name) : ''}“ wirklich löschen? Aufgezeichnete Schläge bleiben erhalten.</p>
      <div class="club-form-actions">
        <button type="button" class="btn btn-secondary" id="cancel-delete">Abbrechen</button>
        <button type="button" class="btn btn-danger" id="confirm-delete">Löschen</button>
      </div>
    </div>

    ${undoClub ? `
      <div class="undo-snackbar" role="status" aria-live="polite">
        <span>„${escapeHtml(undoClub.name)}“ gelöscht.</span>
        <button type="button" class="btn btn-secondary" id="undo-delete">Rückgängig</button>
      </div>
    ` : ''}
  `

  const clubForm = el.querySelector('#club-form')
  const clubIdInput = el.querySelector('#club-id')
  const clubNameInput = el.querySelector('#club-name')
  const clubMinInput = el.querySelector('#club-min')
  const clubMaxInput = el.querySelector('#club-max')
  const clubError = el.querySelector('#club-error')
  const clubFormTitle = el.querySelector('#club-form-title')
  const clubSaveButton = el.querySelector('#save-club')
  const deleteConfirm = el.querySelector('#delete-confirm')
  const deleteConfirmText = el.querySelector('#delete-confirm-text')

  const publishDraft = () => {
    onClubDraftChange?.({
      name: clubNameInput.value,
      min: clubMinInput.value,
      max: clubMaxInput.value,
    })
  }

  function showClubError(message, focusEl) {
    clubError.textContent = message
    clubError.classList.remove('hidden')
    clubNameInput.setAttribute('aria-invalid', String(focusEl === clubNameInput))
    clubMinInput.setAttribute('aria-invalid', String(focusEl === clubMinInput || focusEl === clubMaxInput))
    clubMaxInput.setAttribute('aria-invalid', String(focusEl === clubMaxInput))
    focusEl?.focus({ preventScroll: true })
  }
  function clearClubError() {
    clubError.classList.add('hidden')
    clubNameInput.removeAttribute('aria-invalid')
    clubMinInput.removeAttribute('aria-invalid')
    clubMaxInput.removeAttribute('aria-invalid')
  }

  function highlightRow(id) {
    el.querySelectorAll('.club-list li').forEach((li) => {
      li.classList.toggle('editing', li.dataset.id === id)
    })
  }

  function openAdd() {
    bagUi = { form: 'add', editingId: null, confirmDeleteId: null }
    onBagUiChange?.(bagUi)
    // Delete and edit are mutually exclusive modes: a destructive
    // confirmation must have exactly one subject.
    deleteConfirm.classList.add('hidden')
    clubForm.classList.remove('hidden')
    clubFormTitle.textContent = 'Schläger hinzufügen'
    clubSaveButton.textContent = 'Hinzufügen'
    clubIdInput.value = ''
    clubNameInput.value = ''
    clubMinInput.value = ''
    clubMaxInput.value = ''
    clearClubError()
    highlightRow(null)
    publishDraft()
    clubForm.scrollIntoView?.({ block: 'nearest' })
    clubNameInput.focus({ preventScroll: true })
  }

  function openEdit(id) {
    const club = clubs.find((c) => c.id === id)
    if (!club) return
    bagUi = { form: 'edit', editingId: id, confirmDeleteId: null }
    onBagUiChange?.(bagUi)
    deleteConfirm.classList.add('hidden')
    clubForm.classList.remove('hidden')
    clubFormTitle.textContent = `Schläger bearbeiten – ${club.name}`
    clubSaveButton.textContent = 'Änderungen speichern'
    clubIdInput.value = club.id
    clubNameInput.value = club.name
    clubMinInput.value = displayValue(club.minDistance, club.unit, unit)
    clubMaxInput.value = displayValue(club.maxDistance, club.unit, unit)
    clearClubError()
    highlightRow(id)
    publishDraft()
    const row = el.querySelector(`.club-list li[data-id="${id}"]`)
    row?.scrollIntoView?.({ block: 'nearest' })
    clubForm.scrollIntoView?.({ block: 'nearest' })
    clubNameInput.focus({ preventScroll: true })
  }

  function closeForm() {
    bagUi = { ...bagUi, form: 'closed', editingId: null }
    onBagUiChange?.(bagUi)
    clubForm.classList.add('hidden')
    highlightRow(null)
    clearClubError()
  }

  function askDelete(id) {
    const club = clubs.find((c) => c.id === id)
    if (!club) return
    // Opening the confirmation closes an open edit (and its row highlight), so
    // the user never sees two club names in two interactive modes at once.
    bagUi = { form: 'closed', editingId: null, confirmDeleteId: id }
    onBagUiChange?.(bagUi)
    clubForm.classList.add('hidden')
    highlightRow(null)
    clearClubError()
    deleteConfirmText.textContent = `„${club.name}“ wirklich löschen? Aufgezeichnete Schläge bleiben erhalten.`
    deleteConfirm.classList.remove('hidden')
    deleteConfirm.scrollIntoView?.({ block: 'nearest' })
    el.querySelector('#cancel-delete')?.focus({ preventScroll: true })
  }

  function cancelDelete({ restoreFocus = true } = {}) {
    const cancelledId = bagUi.confirmDeleteId
    bagUi = { ...bagUi, confirmDeleteId: null }
    onBagUiChange?.(bagUi)
    deleteConfirm.classList.add('hidden')
    if (restoreFocus && cancelledId) {
      el.querySelector(`.club-list li[data-id="${cancelledId}"] .club-row-delete`)?.focus({
        preventScroll: true,
      })
    }
  }

  // Escape means Cancel: the dialog closes, nothing is deleted, and the focus
  // returns to the row's delete button (the confirmation gets the focus when
  // it opens, so the keydown lands inside the view).
  el.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || deleteConfirm.classList.contains('hidden')) return
    event.preventDefault()
    cancelDelete()
  })

  el.querySelector('#add-club')?.addEventListener('click', openAdd)
  el.querySelector('#empty-add-club')?.addEventListener('click', openAdd)
  el.querySelector('#cancel-club')?.addEventListener('click', closeForm)
  el.querySelector('#cancel-delete')?.addEventListener('click', () => cancelDelete())
  el.querySelector('#confirm-delete')?.addEventListener('click', () => {
    if (bagUi.confirmDeleteId) onDeleteClub?.(bagUi.confirmDeleteId)
  })
  el.querySelector('#undo-delete')?.addEventListener('click', () => onUndoDelete?.())

  el.querySelectorAll('.club-row-main').forEach((btn) => {
    btn.addEventListener('click', () => openEdit(btn.dataset.id))
  })
  el.querySelectorAll('.club-row-delete').forEach((btn) => {
    btn.addEventListener('click', () => askDelete(btn.dataset.id))
  })

  clubNameInput.addEventListener('input', publishDraft)
  clubMinInput.addEventListener('input', publishDraft)
  clubMaxInput.addEventListener('input', publishDraft)

  clubForm.addEventListener('submit', (e) => {
    e.preventDefault()
    const name = clubNameInput.value.trim()
    const min = Number(clubMinInput.value)
    const max = Number(clubMaxInput.value)

    if (!name) {
      showClubError('Bitte einen Namen eingeben.', clubNameInput)
      return
    }
    if (min <= 0 || max <= 0 || min >= max) {
      showClubError('Min muss kleiner als Max sein und beide größer als 0.', clubMinInput)
      return
    }
    clearClubError()

    const currentEditing = clubs.find((c) => c.id === clubIdInput.value) ?? null
    const storedUnit = currentEditing?.unit ?? unit
    const toStoredDistance = (value, originalDistance) => {
      if (!currentEditing || currentEditing.unit === unit) return value
      // The displayed value is rounded; preserve the original on a no-op edit
      // and reverse changed values through displayValue's exact convert() path.
      if (value === displayValue(originalDistance, currentEditing.unit, unit)) return originalDistance
      return displayValue(value, unit, currentEditing.unit)
    }

    onSaveClub?.({
      id: clubIdInput.value || undefined,
      name,
      minDistance: toStoredDistance(min, currentEditing?.minDistance),
      maxDistance: toStoredDistance(max, currentEditing?.maxDistance),
      unit: storedUnit,
    })
  })

  // On a fresh mount with an open form (e.g. after an async render or returning
  // to the bag), restore the highlight and focus without scrolling.
  if (formOpen) {
    highlightRow(isEdit ? bagUi.editingId : null)
    clubNameInput.focus({ preventScroll: true })
  }

  wireBack(el, onBack)
  return el
}

/* ------------------------------------------------------------------ */
/* Shared DOM helpers                                                 */
/* ------------------------------------------------------------------ */

/**
 * Re-applies `aria-checked` from the native checkedness. `restoreConfigDraft`
 * (and the sessionStorage mirror) only set `.checked`; without this the ARIA
 * state of a restored switch would lie until the next change.
 */
export function refreshSwitchStates(root) {
  const switches = root?.querySelectorAll?.('input[role="switch"]') ?? []
  for (const input of switches) {
    input.setAttribute('aria-checked', String(input.checked))
  }
}

/** Focuses the heading of the freshly rendered view (navigation target). */
export function focusViewHeading(root) {
  const heading = root?.querySelector?.('.view h1') ?? null
  if (!heading) return false
  try {
    heading.focus({ preventScroll: true })
  } catch {
    heading.focus()
  }
  return true
}

/** Focuses the row of a saved/restored club (the visible result of the save). */
export function focusClubRow(root, clubId) {
  if (!clubId) return false
  const row = root?.querySelector?.(`.club-list li[data-id="${clubId}"] .club-row-main`) ?? null
  if (!row) return false
  try {
    row.focus({ preventScroll: true })
  } catch {
    row.focus()
  }
  return true
}

/* ------------------------------------------------------------------ */
/* Dispatcher                                                         */
/* ------------------------------------------------------------------ */

export function renderConfigView(props) {
  const screen = props.screen ?? 'index'
  switch (screen) {
    case 'clubs':
      return renderBagView(props)
    case 'unit':
      return renderUnitThresholdView(props)
    case 'voice':
      return renderVoiceSettingsView(props)
    case 'data':
      return renderDataExportView(props)
    case 'sync':
      return renderSyncSettingsView(props)
    case 'index':
    default:
      return renderIndexView(props)
  }
}