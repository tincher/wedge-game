import { displayValue } from '../logic/units.js'
import { normalizeServerUrl } from '../sync/syncService.js'
import { getVoiceStateLabel, getVoiceModels, VOICE_STATES } from '../voice/voiceStates.js'
import { getBuildStamp } from '../buildInfo.js'
import { renderViewHeader } from './viewHeader.js'
import { escapeHtml } from './escapeHtml.js'
import { formatDate, compareLocale } from '../i18n/format.js'
import { i18n, t } from '../i18n/index.js'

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
    return t('config.voice.statusDisabled')
  }
  if (!status || status.state === VOICE_STATES.IDLE || status.state === 'uninitialized') {
    return t('config.voice.statusNotLoaded')
  }
  if (status.state === VOICE_STATES.LOADING) {
    const pct = Math.round((status.progress ?? 0) * 100)
    return t('config.voice.statusLoading', { percent: pct })
  }
  if (status.state === VOICE_STATES.ERROR) {
    return t('errors.voice.status', {
      error: status.error ?? t('errors.voice.loadFailed'),
    })
  }
  if (status.state === 'ready') {
    return t('config.voice.statusReady')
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
  return formatDate(isoString) || null
}

/**
 * Text of the sync status line (pending count, last sync, last result). Shared
 * with the in-place updater in `app.js` for the same reason as above.
 */
export function getSyncStatusText({ pendingCount = 0, settings, syncResult } = {}) {
  const lastSyncDate = formatSyncDate(settings?.lastSyncAt)
  const lastSyncText = lastSyncDate
    ? t('config.sync.statusLastSync', {
        date: lastSyncDate,
        count: settings?.lastSyncCount ?? 0,
      })
    : t('config.sync.statusNoSync')
  const pendingText = t('config.sync.statusPending', { count: pendingCount })
  const syncResultText = syncResult?.message ?? ''
  return `${pendingText} · ${lastSyncText}${syncResultText ? ` · ${syncResultText}` : ''}`
}

const AUTOSAVE_DEBOUNCE_MS = 400

function unitLabel(unit) {
  return t(unit === 'm' ? 'common.units.m' : 'common.units.yd')
}

function unitLabelDative(unit) {
  return t(unit === 'm' ? 'common.units.mDative' : 'common.units.ydDative')
}

/** The active language's endonym ("Deutsch" / "English"). */
export function languageName(language = i18n.language) {
  return t(`languages.${language === 'de' ? 'de' : 'en'}`)
}

function thresholdSummary(settings) {
  const mode = settings?.thresholdMode ?? 'absolute'
  const threshold = settings?.threshold ?? 5
  // An absolute threshold is entered in the display unit; `thresholdUnit`
  // follows it (see settingsRepo), so the summary always names that unit.
  const unit = settings?.unit ?? 'yd'
  return mode === 'percent'
    ? t('config.unit.thresholdSummaryPercent', { threshold })
    : t('config.unit.thresholdSummary', { threshold, unit })
}

/**
 * Hint under the threshold field. An absolute value is entered and stored in
 * the active display unit; switching the unit keeps the number and only moves
 * the unit (no conversion on the settings screen).
 */
export function thresholdHintText({ mode, unit }) {
  if (mode === 'percent') {
    return t('config.unit.hintPercent')
  }
  return t('config.unit.hintAbsolute', { unit: unitLabelDative(unit) })
}

/**
 * Text of one model row in the voice settings list.
 * `progress` (0–1) means a download is running and wins over the loaded state.
 */
export function voiceModelStatusText(model, { loaded = false, progress = null } = {}) {
  if (typeof progress === 'number') {
    return t('config.voice.modelLoading', { percent: Math.round(progress * 100) })
  }
  if (loaded) {
    const size = `${Math.round((model?.approxSize ?? 0) / 1_000_000)} MB`
    return t('config.voice.modelLoaded', { size })
  }
  return t('config.voice.modelNotLoaded')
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


/** Ascending by displayed min distance, then max distance, then name. */
export function sortClubs(clubs, unit) {
  return [...clubs].sort((a, b) => {
    const aMin = displayValue(a.minDistance, a.unit, unit)
    const bMin = displayValue(b.minDistance, b.unit, unit)
    if (aMin !== bMin) return aMin - bMin
    const aMax = displayValue(a.maxDistance, a.unit, unit)
    const bMax = displayValue(b.maxDistance, b.unit, unit)
    if (aMax !== bMax) return aMax - bMax
    return compareLocale(a.name, b.name)
  })
}

function settingsHeader(title, rightHtml) {
  // Same markup and classes as before, now shared with Sessions and the
  // summary (see viewHeader.js). The settings geometry tests guard it.
  return renderViewHeader({ title, backId: 'config-back', actionHtml: rightHtml })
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
    ? t('config.index.noClubsYet')
    : `${sorted.length} · ${displayValue(sorted[0].minDistance, sorted[0].unit, unit)}–${displayValue(sorted[sorted.length - 1].maxDistance, sorted[sorted.length - 1].unit, unit)} ${unit}`
  const unitSummary = `${unitLabel(unit)} · ${thresholdSummary(settings)} · ${languageName()}`
  const voiceSummary = settings?.voiceEnabled ? t('config.index.on') : t('config.index.off')
  // The summary keeps reporting the *stored* state; the draft only adds a
  // marker, so the index never looks saved while IndexedDB still says "Aus".
  const syncSummary = settings?.syncEnabled ? t('config.index.on') : t('config.index.off')

  const rows = [
    { id: 'settings-row-clubs', screen: 'clubs', label: t('config.index.clubs'), summary: bagSummary },
    { id: 'settings-row-unit', screen: 'unit', label: t('config.index.unit'), summary: unitSummary },
    { id: 'settings-row-voice', screen: 'voice', label: t('config.index.voice'), summary: voiceSummary },
    { id: 'settings-row-data', screen: 'data', label: t('config.index.data'), summary: t('config.index.dataSummary') },
    {
      id: 'settings-row-sync',
      screen: 'sync',
      label: t('config.index.sync'),
      summary: syncSummary,
      unsaved: Boolean(unsavedDrafts.sync),
    },
  ]

  el.innerHTML = `
    ${settingsHeader(t('config.index.title'))}
    <nav class="settings-index" aria-label="${t('config.index.navAria')}">
      ${rows.map((row) => `
        <button type="button" class="settings-row btn" id="${row.id}" data-screen="${row.screen}">
          <span class="settings-row-label">${row.label}</span>
          <span class="settings-row-summary">${escapeHtml(row.summary)}</span>
          ${row.unsaved ? `<span class="settings-row-unsaved">${t('config.index.unsavedRow')}</span>` : ''}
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

function renderUnitThresholdView({ settings, onAutosaveSettings, onChangeLanguage, onBack }) {
  const el = document.createElement('section')
  el.className = 'view config-view unit-view'
  const unit = settings?.unit ?? 'yd'
  const thresholdMode = settings?.thresholdMode ?? 'absolute'
  const threshold = settings?.threshold ?? 5
  const isPercent = thresholdMode === 'percent'
  const language = settings?.language ?? i18n.language

  el.innerHTML = `
    ${settingsHeader(t('config.unit.title'))}
    <form class="settings-form" id="unit-threshold-form" novalidate>
      <label for="settings-unit">${t('config.unit.displayUnit')}</label>
      <select id="settings-unit">
        <option value="yd" ${unit === 'yd' ? 'selected' : ''}>${unitLabel('yd')}</option>
        <option value="m" ${unit === 'm' ? 'selected' : ''}>${unitLabel('m')}</option>
      </select>

      <label for="settings-language">${t('config.unit.language')}</label>
      <select id="settings-language">
        <option value="de" ${language === 'de' ? 'selected' : ''}>${t('languages.de')}</option>
        <option value="en" ${language === 'en' ? 'selected' : ''}>${t('languages.en')}</option>
      </select>
      <p class="hint">${t('config.unit.languageHint')}</p>

      <label for="settings-threshold-mode">${t('config.unit.thresholdMode')}</label>
      <select id="settings-threshold-mode">
        <option value="absolute" ${thresholdMode === 'absolute' ? 'selected' : ''}>${t('config.unit.absoluteDistance')}</option>
        <option value="percent" ${isPercent ? 'selected' : ''}>${t('config.unit.percentOfTarget')}</option>
      </select>

      <label for="settings-threshold" id="settings-threshold-label">${t('config.unit.thresholdLabel', { unit: isPercent ? '%' : unitLabel(unit) })}</label>
      <input id="settings-threshold" type="number" inputmode="${isPercent ? 'decimal' : 'numeric'}" min="${isPercent ? '0.1' : '1'}" step="${isPercent ? 'any' : '1'}" value="${threshold}" aria-describedby="settings-threshold-error settings-threshold-hint">
      <p class="error hidden" id="settings-threshold-error">${t('errors.form.thresholdAbsolute')}</p>
      <p class="hint" id="settings-threshold-hint"></p>
      <p class="saved-feedback" id="unit-saved" role="status" aria-live="polite"></p>
    </form>
  `

  const unitSelect = el.querySelector('#settings-unit')
  const languageSelect = el.querySelector('#settings-language')
  const modeSelect = el.querySelector('#settings-threshold-mode')
  const thresholdInput = el.querySelector('#settings-threshold')
  const thresholdLabel = el.querySelector('#settings-threshold-label')
  const thresholdHint = el.querySelector('#settings-threshold-hint')
  const thresholdError = el.querySelector('#settings-threshold-error')
  const savedEl = el.querySelector('#unit-saved')

  const setSaved = (text) => { savedEl.textContent = text }

  const displayUnit = () => unitSelect.value || unit

  function refreshThresholdCopy() {
    const percent = modeSelect.value === 'percent'
    thresholdLabel.textContent = t('config.unit.thresholdLabel', {
      unit: percent ? '%' : unitLabel(displayUnit()),
    })
    thresholdHint.textContent = thresholdHintText({
      mode: modeSelect.value,
      unit: displayUnit(),
    })
  }

  function validateThreshold() {
    const mode = modeSelect.value
    const raw = thresholdInput.value.trim()
    const value = Number(raw)
    const percent = mode === 'percent'
    if (raw === '' || !Number.isFinite(value) || value <= 0) {
      return { ok: false, error: t('errors.form.thresholdPositive') }
    }
    if (!percent && !Number.isInteger(value)) {
      return { ok: false, error: t('errors.form.thresholdInteger') }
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
    // The absolute threshold is stored in the active display unit; keep the
    // stored unit in sync even when the mode/value save is the only event.
    Promise.resolve(onAutosaveSettings?.({
      thresholdMode: result.mode,
      threshold: result.value,
      thresholdUnit: displayUnit(),
    }))
      .then(() => { if (el.isConnected) setSaved(t('common.saved')) })
      .catch(() => {})
  }
  function scheduleThresholdSave() {
    setSaved('')
    clearTimeout(thresholdTimer)
    thresholdTimer = setTimeout(attemptThresholdSave, AUTOSAVE_DEBOUNCE_MS)
  }

  let unitTimer = null
  unitSelect.addEventListener('change', () => {
    // The threshold is always entered in the display unit: relabel the field
    // and move the stored threshold unit along, but keep the typed number
    // exactly as it is (a unit switch never converts it). Sessions are never
    // re-converted. Fires even after navigating away (state-level save).
    refreshThresholdCopy()
    setSaved('')
    clearTimeout(unitTimer)
    unitTimer = setTimeout(() => {
      const nextUnit = unitSelect.value
      Promise.resolve(onAutosaveSettings?.({ unit: nextUnit, thresholdUnit: nextUnit }))
        .then(() => { if (el.isConnected) setSaved(t('common.saved')) })
        .catch(() => {})
    }, AUTOSAVE_DEBOUNCE_MS)
  })

  let languageTimer = null
  languageSelect.addEventListener('change', () => {
    // The switch is visible immediately; the persist runs through the same
    // debounce as unit and threshold (no save button on this screen).
    setSaved('')
    clearTimeout(languageTimer)
    languageTimer = setTimeout(() => {
      const nextLanguage = languageSelect.value
      Promise.resolve(onChangeLanguage?.(nextLanguage)).catch(() => {})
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

  // Initial copy (label and display-unit hint).
  refreshThresholdCopy()

  wireBack(el, onBack)
  return el
}

/* ------------------------------------------------------------------ */
/* Spracheingabe                                                      */
/* ------------------------------------------------------------------ */

function renderVoiceSettingsView({
  settings, voiceStatus, voiceDownloads = {}, onToggleVoiceEnabled,
  onDownloadVoiceModel, onDeleteVoiceModel, onBack,
}) {
  const el = document.createElement('section')
  el.className = 'view config-view voice-view'
  const models = getVoiceModels()
  const loadedKeys = Array.isArray(settings?.voiceModels) ? settings.voiceModels : []

  const modelRows = models.map((model) => {
    const loaded = loadedKeys.includes(model.key)
    const progress = voiceDownloads?.[model.key]
    const downloading = typeof progress === 'number'
    const status = voiceModelStatusText(model, { loaded, progress: downloading ? progress : null })
    const action = downloading
      ? `<progress class="voice-model-progress" max="100" value="${Math.round(progress * 100)}"></progress>`
      : loaded
        ? `<button type="button" class="btn btn-secondary" data-voice-action="delete" data-key="${model.key}">${t('common.delete')}</button>`
        : `<button type="button" class="btn btn-primary" data-voice-action="download" data-key="${model.key}">${t('config.voice.download')}</button>`
    return `
      <li class="voice-model-row" data-voice-model="${model.key}">
        <div class="voice-model-info">
          <span class="voice-model-name">${t(`languages.${model.lang}`)} <span class="voice-model-code">${model.lang}</span></span>
          <span class="voice-model-status${downloading ? ' is-loading' : ''}" data-voice-status="${model.key}">${status}</span>
        </div>
        ${action}
      </li>
    `
  }).join('')

  el.innerHTML = `
    ${settingsHeader(t('config.voice.title'))}
    <div class="settings-form" id="voice-form">
      <label class="toggle-row" for="settings-voice-enabled">
        <span>${t('config.voice.enabled')}</span>
        <input id="settings-voice-enabled" type="checkbox" role="switch" aria-checked="${settings?.voiceEnabled ? 'true' : 'false'}" ${settings?.voiceEnabled ? 'checked' : ''}>
      </label>
      <p class="hint">${t('config.voice.hint')}</p>
      <p id="voice-status" class="voice-status ${voiceStatus?.state === VOICE_STATES.ERROR ? 'error' : ''}">${getVoiceStatusText(voiceStatus, settings)}</p>
      <h2 class="voice-models-title">${t('config.voice.models')}</h2>
      <p class="hint">${t('config.voice.modelsHint')}</p>
      <ul class="voice-model-list">
        ${modelRows}
      </ul>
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
      .then(() => { if (el.isConnected) savedEl.textContent = t('common.saved') })
      .catch(() => {})
  })

  el.querySelectorAll('[data-voice-action]').forEach((button) => {
    button.addEventListener('click', () => {
      const key = button.dataset.key
      if (button.dataset.voiceAction === 'download') onDownloadVoiceModel?.(key)
      else onDeleteVoiceModel?.(key)
    })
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
    ${settingsHeader(t('config.data.title'))}
    <div class="settings-form">
      <button type="button" class="btn btn-secondary" id="export-all-csv">${t('config.data.exportAll')}</button>
      <p class="hint">${t('config.data.exportAllHint')}</p>
      ${syncConfigured ? `
        <button type="button" class="btn btn-secondary" id="export-server-csv">${t('config.data.exportServer')}</button>
        <p class="hint">${t('config.data.exportServerHint')}</p>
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
        exportNotice.textContent = t('config.data.exported', {
          count: result.rowCount,
          file: result.fileName,
        })
      } else {
        exportNotice.textContent = t('config.data.noSessions')
      }
      exportNotice.classList.remove('hidden')
    } catch (error) {
      exportNotice.textContent = t('errors.export.failed', {
        message: error instanceof Error ? error.message : String(error),
      })
      exportNotice.classList.remove('hidden')
    }
  })

  const serverExportButton = el.querySelector('#export-server-csv')
  const serverExportNotice = el.querySelector('#export-server-notice')
  serverExportButton?.addEventListener('click', async () => {
    serverExportButton.disabled = true
    serverExportNotice.textContent = t('config.data.serverLoading')
    serverExportNotice.classList.remove('hidden', 'error')
    try {
      const result = await onExportServer?.()
      serverExportNotice.textContent = result?.ok
        ? t('config.data.serverExported', { file: result.fileName })
        : t('config.data.serverNoFile')
    } catch (error) {
      serverExportNotice.textContent = t('errors.export.failed', {
        message: error instanceof Error ? error.message : String(error),
      })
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
    ${settingsHeader(t('config.sync.title'))}
    <form class="settings-form sync-form" id="settings-form" novalidate>
      <label class="toggle-row" for="settings-sync-enabled">
        <span>${t('config.sync.enable')}</span>
        <input id="settings-sync-enabled" type="checkbox" role="switch" aria-checked="${syncEnabled ? 'true' : 'false'}" ${syncEnabled ? 'checked' : ''}>
      </label>
      <p class="hint">${t('config.sync.hint')}</p>

      <label for="settings-server">${t('config.sync.serverUrl')}</label>
      <input id="settings-server" type="url" value="${escapeHtml(serverUrl)}" placeholder="${t('config.sync.serverUrlPlaceholder')}">

      <label for="settings-sync-secret">${t('config.sync.sharedSecret')}</label>
      <input id="settings-sync-secret" type="password" value="${escapeHtml(syncSecret)}" autocomplete="off" placeholder="${t('config.sync.secretPlaceholder')}">

      <label for="settings-storage-mode">${t('config.sync.storageMode')}</label>
      <select id="settings-storage-mode">
        <option value="local-first" ${storageMode === 'local-first' ? 'selected' : ''}>${t('config.sync.localFirst')}</option>
        <option value="minimal-local" ${storageMode === 'minimal-local' ? 'selected' : ''}>${t('config.sync.minimalLocal')}</option>
      </select>

      <label for="settings-retention-days">${t('config.sync.retention')}</label>
      <input id="settings-retention-days" type="number" inputmode="numeric" min="0" step="1" value="${retentionDays}">
      <p class="error hidden" id="settings-retention-error">${t('errors.form.retentionInteger')}</p>

      <div class="sync-actions">
        <button type="button" class="btn btn-secondary" id="test-connection">${t('config.sync.testConnection')}</button>
        <button type="button" class="btn btn-secondary" id="sync-now" ${syncing || !syncEnabled ? 'disabled' : ''}>
          ${syncing ? t('config.sync.syncing') : t('config.sync.syncNow')}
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

      <p class="ios-warning">${t('config.sync.iosWarning')}</p>

      <!-- Sync is the one explicit-save group. The bar sticks to the bottom of
           the viewport so the action is reachable without scrolling; the live
           line marks an unsaved draft and confirms a successful save. -->
      <div class="sync-save-bar" id="sync-save-bar">
        <p class="saved-feedback" id="sync-saved" role="status" aria-live="polite" tabindex="-1"></p>
        <button type="submit" class="btn btn-primary" id="save-sync">${t('common.save')}</button>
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
    const unsavedText = t('config.sync.unsaved')
    if (dirty) {
      // Only touch the live region when the text actually changes: re-setting
      // the same string on every keystroke can re-announce while typing.
      if (savedEl.textContent !== unsavedText) {
        savedEl.textContent = unsavedText
      }
    } else if (savedEl.textContent === unsavedText) {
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
    savedEl.textContent = t('common.saved')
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
        <p class="bag-empty-title">${t('config.bag.emptyTitle')}</p>
        <p class="hint">${t('config.bag.emptyHint')}</p>
        <button type="button" class="btn btn-primary" id="empty-add-club">${t('config.bag.add')}</button>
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
            <button type="button" class="club-row-delete btn btn-secondary" data-id="${c.id}" aria-label="${escapeHtml(t('config.bag.deleteAria', { name: c.name }))}">${t('common.delete')}</button>
          </li>
        `).join('')}
      </ul>
    `

  const formTitle = isEdit && editingClub
    ? t('config.bag.formEdit', { name: editingClub.name })
    : t('config.bag.formAdd')
  const saveLabel = isEdit ? t('config.bag.saveEdit') : t('config.bag.saveAdd')

  el.innerHTML = `
    ${settingsHeader(t('config.bag.title'), `<button type="button" class="btn btn-secondary" id="add-club">${t('config.bag.add')}</button>`)}
    ${listHtml}
    <form class="club-form ${formOpen ? '' : 'hidden'}" id="club-form" novalidate>
      <h2 class="club-form-title" id="club-form-title">${formTitle}</h2>
      <input type="hidden" id="club-id" value="${isEdit && editingClub ? editingClub.id : ''}">
      <label for="club-name">${t('config.bag.name')}</label>
      <input id="club-name" type="text" required placeholder="${t('config.bag.namePlaceholder')}" autocomplete="off" maxlength="40" enterkeyhint="done" aria-describedby="club-error">

      <div class="range-row">
        <div>
          <label for="club-min">${t('config.bag.minDistance')}</label>
          <input id="club-min" type="number" inputmode="numeric" min="1" required>
        </div>
        <div>
          <label for="club-max">${t('config.bag.maxDistance')}</label>
          <input id="club-max" type="number" inputmode="numeric" min="1" required>
        </div>
        <span class="unit-label">${unit}</span>
      </div>

      <p class="error hidden" id="club-error">${t('errors.form.clubRange')}</p>
      <div class="club-form-actions stacked">
        <button type="button" class="btn btn-secondary" id="cancel-club">${t('common.cancel')}</button>
        <button type="submit" class="btn btn-primary" id="save-club">${saveLabel}</button>
      </div>
    </form>

    <div class="delete-confirm ${confirmClub ? '' : 'hidden'}" id="delete-confirm" role="alertdialog" aria-labelledby="delete-confirm-title" aria-describedby="delete-confirm-text">
      <h2 id="delete-confirm-title">${t('config.bag.confirmTitle')}</h2>
      <p id="delete-confirm-text">${confirmClub ? escapeHtml(t('config.bag.confirmText', { name: confirmClub.name })) : ''}</p>
      <div class="club-form-actions">
        <button type="button" class="btn btn-secondary" id="cancel-delete">${t('common.cancel')}</button>
        <button type="button" class="btn btn-danger" id="confirm-delete">${t('common.delete')}</button>
      </div>
    </div>

    ${undoClub ? `
      <div class="undo-snackbar" role="status" aria-live="polite">
        <span>${escapeHtml(t('config.bag.deleted', { name: undoClub.name }))}</span>
        <button type="button" class="btn btn-secondary" id="undo-delete">${t('common.undo')}</button>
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
    clubFormTitle.textContent = t('config.bag.formAdd')
    clubSaveButton.textContent = t('config.bag.saveAdd')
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
    clubFormTitle.textContent = t('config.bag.formEdit', { name: club.name })
    clubSaveButton.textContent = t('config.bag.saveEdit')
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
    deleteConfirmText.textContent = t('config.bag.confirmText', { name: club.name })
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
      showClubError(t('errors.form.clubNameRequired'), clubNameInput)
      return
    }
    if (min <= 0 || max <= 0 || min >= max) {
      showClubError(t('errors.form.clubRange'), clubMinInput)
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
