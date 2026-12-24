/**
 * "Sync" settings screen: the explicit-save group with the dirty marker, the
 * connection test, the manual sync trigger and the retention gate.
 */
import { t } from '../i18n/index.js'
import { escapeHtml } from './escapeHtml.js'
import { getStoredSyncValues, syncValuesDiffer } from './configSyncDraft.js'
import { getSyncStatusText, getSyncTestResultText } from './configLabels.js'
import { settingsHeader, wireBack } from './configDomHelpers.js'
import {
  buildAuthViewModel,
  credentialSectionHtml,
  bindCredentialSection,
  refreshCredentialSection,
} from './configSyncAccountView.js'

// A typed URL is probed once the user pauses: one public mode request per URL,
// not per keystroke. The answer decides the credential block (single = secret,
// multi = sign-in) before any save or connection test.
const AUTH_MODE_DISCOVERY_DELAY_MS = 500

function syncValueFieldsHtml({ syncEnabled, serverUrl, storageMode, retentionDays }) {
  return `
      <label class="toggle-row" for="settings-sync-enabled">
        <span>${t('config.sync.enable')}</span>
        <input id="settings-sync-enabled" type="checkbox" role="switch" aria-checked="${syncEnabled ? 'true' : 'false'}" ${syncEnabled ? 'checked' : ''}>
      </label>
      <p class="hint">${t('config.sync.hint')}</p>

      <div class="field">
        <label for="settings-server">${t('config.sync.serverUrl')}</label>
        <input id="settings-server" type="url" value="${escapeHtml(serverUrl)}" placeholder="${t('config.sync.serverUrlPlaceholder')}">
      </div>

      <div class="field">
        <label for="settings-storage-mode">${t('config.sync.storageMode')}</label>
        <select id="settings-storage-mode">
          <option value="local-first" ${storageMode === 'local-first' ? 'selected' : ''}>${t('config.sync.localFirst')}</option>
          <option value="minimal-local" ${storageMode === 'minimal-local' ? 'selected' : ''}>${t('config.sync.minimalLocal')}</option>
        </select>
      </div>

      <div class="field">
        <label for="settings-retention-days">${t('config.sync.retention')}</label>
        <input id="settings-retention-days" type="number" inputmode="numeric" min="0" step="1" value="${retentionDays}">
        <p class="error hidden" id="settings-retention-error">${t('errors.form.retentionInteger')}</p>
      </div>
  `
}

function syncActionsHtml({
  syncEnabled, syncing, testText, syncStatusText, syncTestResult, syncResult,
}) {
  return `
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
  `
}

function syncFormHtml({ values, auth, ...status }) {
  return `
    ${settingsHeader(t('config.sync.title'))}
    <form class="settings-form sync-form" id="settings-form" novalidate>
${syncValueFieldsHtml(values)}
${credentialSectionHtml(auth)}
${syncActionsHtml({ syncEnabled: values.syncEnabled, ...status })}
    </form>
  `
}

function createSyncContext({
  el,
  values,
  syncing,
  authHandlers,
  onUpdateSettings,
  onTestSyncConnection,
  onDiscoverAuthMode,
  onSyncNow,
}) {
  return {
    el,
    syncing,
    authHandlers: authHandlers ?? {},
    onUpdateSettings,
    onTestSyncConnection,
    onDiscoverAuthMode,
    onSyncNow,
    storedSync: values,
    refs: {
      form: el.querySelector('#settings-form'),
      savedEl: el.querySelector('#sync-saved'),
      saveBar: el.querySelector('#sync-save-bar'),
      syncToggle: el.querySelector('#settings-sync-enabled'),
      serverInput: el.querySelector('#settings-server'),
      storageModeSelect: el.querySelector('#settings-storage-mode'),
      retentionInput: el.querySelector('#settings-retention-days'),
      retentionError: el.querySelector('#settings-retention-error'),
      syncNowButton: el.querySelector('#sync-now'),
    },
  }
}

/**
 * The live secret value. In `multi` mode the field is not rendered at all, so
 * the stored value is kept untouched instead of being read from a missing node.
 */
function readSecretValue(el, stored) {
  const input = el.querySelector('#settings-sync-secret')
  return input ? input.value : stored?.syncSecret ?? ''
}

function readSyncFormValues(el, stored) {
  return {
    syncEnabled: el.querySelector('#settings-sync-enabled').checked,
    serverUrl: el.querySelector('#settings-server').value,
    syncSecret: readSecretValue(el, stored),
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
  const dirty = syncValuesDiffer(ctx.storedSync, readSyncFormValues(ctx.el, ctx.storedSync))
  saveBar.classList.toggle('dirty', dirty)
  if (dirty) {
    // Only touch the live region when the text actually changes: re-setting
    // the same string on every keystroke can re-announce while typing.
    if (savedEl.textContent !== t('config.sync.unsaved')) {
      savedEl.textContent = t('config.sync.unsaved')
    }
  } else if (savedEl.textContent === t('config.sync.unsaved')) {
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
  savedEl.textContent = t('common.saved')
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
    // A mode switch may have replaced the credential block: read the live
    // secret at submit time, never a captured node.
    syncSecret: readSecretValue(ctx.el, ctx.storedSync),
    storageMode: ctx.refs.storageModeSelect.value,
    retentionDays,
  })
}

function bindSyncControls(ctx) {
  const { el, refs } = ctx
  refs.form.addEventListener('input', () => refreshSyncDirtyState(ctx))
  refs.form.addEventListener('change', () => refreshSyncDirtyState(ctx))

  // The server's auth mode decides whether a shared secret is the right
  // credential at all, and it is public (`GET /api/auth/mode`). It is therefore
  // discovered as soon as a URL is typed – debounced, without a secret, a save
  // or a connection test. Never on render: only the user's input asks the
  // server.
  let modeDiscoveryTimer = null
  refs.serverInput?.addEventListener('input', () => {
    const serverUrl = refs.serverInput.value.trim()
    if (modeDiscoveryTimer) clearTimeout(modeDiscoveryTimer)
    modeDiscoveryTimer = null
    if (!serverUrl) return
    modeDiscoveryTimer = setTimeout(() => {
      modeDiscoveryTimer = null
      ctx.onDiscoverAuthMode?.({ serverUrl: refs.serverInput.value.trim() })
    }, AUTH_MODE_DISCOVERY_DELAY_MS)
  })

  // Enabling sync is the explicit "I want to connect" gesture: it asks the
  // public mode endpoint once for the URL in play (typed value, else the
  // prefilled/stored one) and reveals the correct credential field without a
  // save or a reload. Switching off never probes – a local-only device stays
  // without any server contact.
  refs.syncToggle?.addEventListener('change', () => {
    if (!refs.syncToggle.checked) return
    const serverUrl = refs.serverInput.value.trim() || ctx.storedSync.serverUrl
    if (!serverUrl) return
    ctx.onDiscoverAuthMode?.({ serverUrl })
  })

  el.markSyncSaved = (nextSettings) => markSyncSaved(ctx, nextSettings)
  // app.js re-runs this after restoring a draft (a restored toggle/URL must
  // mark the form dirty even though the initial render happened before it).
  el.refreshSyncDirtyState = () => refreshSyncDirtyState(ctx)
  refreshSyncDirtyState(ctx)

  refs.form.addEventListener('submit', (event) => submitSyncForm(ctx, event))

  el.querySelector('#test-connection')?.addEventListener('click', () => {
    ctx.onTestSyncConnection?.({
      serverUrl: refs.serverInput.value.trim(),
      syncSecret: readSecretValue(ctx.el, ctx.storedSync),
    })
  })

  refs.syncNowButton?.addEventListener('click', () => ctx.onSyncNow?.())
}

/** Renders the sync screen with its stored values and live status lines. */
export function renderSyncSettingsView({
  settings,
  pendingCount = 0,
  syncTestResult = null,
  syncResult = null,
  syncing = false,
  authMode,
  account = null,
  authUi = null,
  authProbe = null,
  authHandlers = {},
  buildAuthState,
  onUpdateSettings,
  onTestSyncConnection,
  onDiscoverAuthMode,
  onSyncNow,
  onBack,
}) {
  const el = document.createElement('section')
  el.className = 'view config-view sync-view'
  const values = getStoredSyncValues(settings)
  // The settings wiring owns the live account state; a plain render falls back
  // to the props (unit tests and direct callers).
  const authState = () =>
    buildAuthState?.() ??
    buildAuthViewModel({
      // A direct caller may pass the mode as a prop or only in the settings.
      authMode: authMode ?? settings?.authMode,
      account,
      pendingCount,
      authUi,
      authProbe,
      secret: values.syncSecret,
    })
  el.innerHTML = syncFormHtml({
    values,
    auth: authState(),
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
    authHandlers,
    onUpdateSettings,
    onTestSyncConnection,
    onDiscoverAuthMode,
    onSyncNow,
  })
  // The neutral retry re-probes the URL in play (typed first, else the
  // prefilled/stored one) exactly once through the same discovery path.
  ctx.authHandlers = {
    ...ctx.authHandlers,
    onRetryAuthMode: () => {
      const serverUrl = ctx.refs.serverInput?.value.trim() || ctx.storedSync.serverUrl
      if (serverUrl) ctx.onDiscoverAuthMode?.({ serverUrl })
    },
  }
  bindSyncControls(ctx)
  bindCredentialSection(el, ctx.authHandlers)
  // In-place credential update (mode discovery, sign-in state). Never a full
  // render: the server URL the user is typing must survive.
  el.updateAuthSection = () => refreshCredentialSection(el, authState(), ctx.authHandlers)
  wireBack(el, onBack)
  return el
}
