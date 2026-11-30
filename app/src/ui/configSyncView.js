/**
 * "Sync" settings screen: the explicit-save group with the dirty marker, the
 * connection test, the manual sync trigger and the retention gate.
 */
import { escapeHtml } from './escapeHtml.js'
import { getStoredSyncValues, syncValuesDiffer } from './configSyncDraft.js'
import { getSyncStatusText, getSyncTestResultText } from './configLabels.js'
import { settingsHeader, wireBack } from './configDomHelpers.js'

function syncValueFieldsHtml({ syncEnabled, serverUrl, syncSecret, storageMode, retentionDays }) {
  return `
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
  `
}

function syncActionsHtml({
  syncEnabled, syncing, testText, syncStatusText, syncTestResult, syncResult,
}) {
  return `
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
  `
}

function syncFormHtml({ values, ...status }) {
  return `
    ${settingsHeader('Sync')}
    <form class="settings-form sync-form" id="settings-form" novalidate>
${syncValueFieldsHtml(values)}
${syncActionsHtml({ syncEnabled: values.syncEnabled, ...status })}
    </form>
  `
}

function createSyncContext({ el, values, syncing, onUpdateSettings, onTestSyncConnection, onSyncNow }) {
  return {
    el,
    syncing,
    onUpdateSettings,
    onTestSyncConnection,
    onSyncNow,
    storedSync: values,
    refs: {
      form: el.querySelector('#settings-form'),
      savedEl: el.querySelector('#sync-saved'),
      saveBar: el.querySelector('#sync-save-bar'),
      syncToggle: el.querySelector('#settings-sync-enabled'),
      serverInput: el.querySelector('#settings-server'),
      secretInput: el.querySelector('#settings-sync-secret'),
      storageModeSelect: el.querySelector('#settings-storage-mode'),
      retentionInput: el.querySelector('#settings-retention-days'),
      retentionError: el.querySelector('#settings-retention-error'),
      syncNowButton: el.querySelector('#sync-now'),
    },
  }
}

function readSyncFormValues(el) {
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
function refreshSyncDirtyState(ctx) {
  const { saveBar, savedEl, syncToggle } = ctx.refs
  syncToggle.setAttribute('aria-checked', String(syncToggle.checked))
  const dirty = syncValuesDiffer(ctx.storedSync, readSyncFormValues(ctx.el))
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

/**
 * Confirms a successful explicit save in place (app.js calls this after the
 * settings were written). No re-render: the freshly rendered live region
 * would be replaced and the focus lost again.
 */
function markSyncSaved(ctx, nextSettings) {
  const { savedEl, saveBar, syncNowButton } = ctx.refs
  ctx.storedSync = getStoredSyncValues(nextSettings)
  saveBar.classList.remove('dirty')
  savedEl.textContent = 'Gespeichert'
  if (syncNowButton) syncNowButton.disabled = ctx.syncing || !ctx.storedSync.syncEnabled
  try {
    savedEl.focus({ preventScroll: true })
  } catch {
    savedEl.focus()
  }
}

/** Validates the retention window and returns its numeric value when valid. */
function readValidRetention(ctx) {
  const { retentionInput, retentionError } = ctx.refs
  const retentionRaw = retentionInput.value.trim()
  const retentionValue = Number(retentionRaw)
  if (retentionRaw === '' || !Number.isInteger(retentionValue) || retentionValue < 0) {
    retentionError.classList.remove('hidden')
    retentionInput.setAttribute('aria-invalid', 'true')
    retentionInput.focus({ preventScroll: true })
    return null
  }
  retentionError.classList.add('hidden')
  retentionInput.removeAttribute('aria-invalid')
  return retentionValue
}

function submitSyncForm(ctx, event) {
  event.preventDefault()
  const retentionDays = readValidRetention(ctx)
  if (retentionDays === null) return
  ctx.onUpdateSettings?.({
    serverUrl: ctx.refs.serverInput.value.trim(),
    syncEnabled: ctx.refs.syncToggle.checked,
    syncSecret: ctx.refs.secretInput.value,
    storageMode: ctx.refs.storageModeSelect.value,
    retentionDays,
  })
}

function bindSyncControls(ctx) {
  const { el, refs } = ctx
  refs.form.addEventListener('input', () => refreshSyncDirtyState(ctx))
  refs.form.addEventListener('change', () => refreshSyncDirtyState(ctx))

  el.markSyncSaved = (nextSettings) => markSyncSaved(ctx, nextSettings)
  // app.js re-runs this after restoring a draft (a restored toggle/URL must
  // mark the form dirty even though the initial render happened before it).
  el.refreshSyncDirtyState = () => refreshSyncDirtyState(ctx)
  refreshSyncDirtyState(ctx)

  refs.form.addEventListener('submit', (event) => submitSyncForm(ctx, event))

  el.querySelector('#test-connection')?.addEventListener('click', () => {
    ctx.onTestSyncConnection?.({
      serverUrl: refs.serverInput.value.trim(),
      syncSecret: refs.secretInput.value,
    })
  })

  refs.syncNowButton?.addEventListener('click', () => ctx.onSyncNow?.())
}

/** Renders the sync screen with its stored values and live status lines. */
export function renderSyncSettingsView({
  settings, pendingCount = 0, syncTestResult = null, syncResult = null, syncing = false,
  onUpdateSettings, onTestSyncConnection, onSyncNow, onBack,
}) {
  const el = document.createElement('section')
  el.className = 'view config-view sync-view'
  const values = getStoredSyncValues(settings)
  el.innerHTML = syncFormHtml({
    values,
    syncing,
    testText: getSyncTestResultText(syncTestResult),
    syncStatusText: getSyncStatusText({ pendingCount, settings, syncResult }),
    syncTestResult,
    syncResult,
  })

  const ctx = createSyncContext({
    el,
    values,
    syncing,
    onUpdateSettings,
    onTestSyncConnection,
    onSyncNow,
  })
  bindSyncControls(ctx)
  wireBack(el, onBack)
  return el
}
