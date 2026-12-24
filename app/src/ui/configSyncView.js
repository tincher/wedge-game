/**
 * "Sync" settings screen: the explicit-save group with the dirty marker, the
 * connection test, the manual sync trigger and the retention gate.
 *
 * Progressive disclosure keeps the default (sync off) compact: toggle, hint,
 * status line, server URL and a closed "Advanced" disclosure. With sync on the
 * form becomes ordered steps (server, credential, actions); later steps stay
 * hidden until usable. All state changes are applied in place so typed URL /
 * secret, node identity, focus and the settings draft survive.
 */
import { t } from '../i18n/index.js'
import { escapeHtml } from './escapeHtml.js'
import { getStoredSyncValues, syncValuesDiffer } from './configSyncDraft.js'
import { getSyncStatusText, getSyncTestResultText } from './configLabels.js'
import { settingsHeader, wireBack } from './configDomHelpers.js'
import { normalizeServerUrl } from '../sync/httpClient.js'
import {
  buildAuthViewModel,
  credentialSectionHtml,
  bindCredentialSection,
  refreshCredentialSection,
  rememberCredentialModel,
  applyActionHierarchy,
} from './configSyncAccountView.js'

// A typed URL is probed once the user pauses: one public mode request per URL,
// not per keystroke. The answer decides the credential block (single = secret,
// multi = sign-in) before any save or connection test.
const AUTH_MODE_DISCOVERY_DELAY_MS = 500

/**
 * Whether the final test/sync step is usable for the current credential state:
 * known mode and, in `multi`, a signed-in account. While the sign-out warning
 * is open the competing actions stay out of sight.
 */
function isActionsUsable(syncEnabled, auth) {
  if (!syncEnabled || !auth) return false
  if (auth.signOutConfirm) return false
  if (auth.mode === 'single') return true
  if (auth.mode === 'multi') return Boolean(auth.signedIn)
  return false
}

function currentSyncStep({ syncEnabled, auth, secret }) {
  if (!syncEnabled || !auth || auth.mode === 'unknown') return 'server'
  if (auth.signOutConfirm) return 'credentials'
  if (auth.mode === 'multi') return auth.signedIn ? 'actions' : 'credentials'
  if (auth.mode === 'single') return String(secret ?? '').trim() ? 'actions' : 'credentials'
  return 'server'
}

function stepMarkup({ id, label, current, hidden, content }) {
  return `
      <section class="sync-step" id="${id}"${current ? ' aria-current="step"' : ''}${hidden ? ' hidden' : ''}>
        <p class="sync-step-label"${labelHiddenAttr(id, hidden)}>${label}</p>
${content}
      </section>`
}

function labelHiddenAttr(id, hidden) {
  // The compact off state shows no step heading; the guided flow labels every
  // visible step. Credential/action labels inherit their wrapper's hidden.
  return id === 'sync-step-server' && hidden ? ' hidden' : ''
}

function syncFormHtml({ values, auth, syncing, ...status }) {
  const syncEnabled = Boolean(values.syncEnabled)
  const actionsUsable = isActionsUsable(syncEnabled, auth)
  const current = currentSyncStep({
    syncEnabled,
    auth,
    secret: values.syncSecret,
  })
  const testText = getSyncTestResultText(status.syncTestResult)
  const syncStatusText = getSyncStatusText({
    pendingCount: status.pendingCount,
    settings: status.settings,
    syncResult: status.syncResult,
  })
  const syncStatusClass = `sync-status ${status.syncResult?.status === 'error' ? 'error' : ''}`
  const testStatusClass = `sync-status ${status.syncTestResult?.ok === false ? 'error' : status.syncTestResult?.ok ? 'success' : ''}`

  const serverStep = `
    <div class="field">
      <label for="settings-server">${t('config.sync.serverUrl')}</label>
      <input id="settings-server" type="url" value="${escapeHtml(values.serverUrl)}" placeholder="${t('config.sync.serverUrlPlaceholder')}">
    </div>
    <p id="sync-status" class="${syncStatusClass}">${syncStatusText}</p>
    <button type="button" class="setup-disclosure sync-disclosure" id="sync-advanced-toggle" aria-expanded="false" aria-controls="sync-advanced">${t('config.sync.advanced')}</button>
    <div class="sync-advanced" id="sync-advanced" hidden>
      <div class="field">
        <label for="settings-storage-mode">${t('config.sync.storageMode')}</label>
        <select id="settings-storage-mode">
          <option value="local-first" ${values.storageMode === 'local-first' ? 'selected' : ''}>${t('config.sync.localFirst')}</option>
          <option value="minimal-local" ${values.storageMode === 'minimal-local' ? 'selected' : ''}>${t('config.sync.minimalLocal')}</option>
        </select>
      </div>
      <div class="field">
        <label for="settings-retention-days">${t('config.sync.retention')}</label>
        <input id="settings-retention-days" type="number" inputmode="numeric" min="0" step="1" value="${values.retentionDays}">
        <p class="error hidden" id="settings-retention-error">${t('errors.form.retentionInteger')}</p>
      </div>
    </div>
    <p id="sync-test-result" class="${testStatusClass}" role="status" aria-live="polite"${syncEnabled ? '' : ' hidden'}>${testText}</p>
  `

  const credentialsStep = `
${credentialSectionHtml(auth, { hidden: !syncEnabled })}
  `

  const actionsStep = `
    <div class="sync-actions" id="sync-actions"${actionsUsable ? '' : ' hidden'}>
      <button type="button" class="btn btn-secondary" id="test-connection">${t('config.sync.testConnection')}</button>
      <button type="button" class="btn btn-secondary" id="sync-now" ${syncing || !syncEnabled ? 'disabled' : ''}>
        ${syncing ? t('config.sync.syncing') : t('config.sync.syncNow')}
      </button>
    </div>
  `

  // The label sits beside the toggle row at the top of the server step.
  const serverStepContent = `
      <label class="toggle-row" for="settings-sync-enabled">
        <span>${t('config.sync.enable')}</span>
        <input id="settings-sync-enabled" type="checkbox" role="switch" aria-checked="${syncEnabled ? 'true' : 'false'}" ${syncEnabled ? 'checked' : ''}>
      </label>
      <p class="hint">${t('config.sync.hint')}</p>
${serverStep}`

  return `
    ${settingsHeader(t('config.sync.title'))}
    <form class="settings-form sync-form" id="settings-form" novalidate>
      <div class="sync-steps">
${stepMarkup({
  id: 'sync-step-server',
  label: t('config.sync.steps.server'),
  current: current === 'server',
  hidden: false,
  content: serverStepContent,
})}
${stepMarkup({
  id: 'sync-step-credentials',
  label: t('config.sync.steps.credentials'),
  current: current === 'credentials',
  hidden: !syncEnabled,
  content: credentialsStep,
})}
${stepMarkup({
  id: 'sync-step-actions',
  label: t('config.sync.steps.actions'),
  current: current === 'actions',
  hidden: !actionsUsable,
  content: actionsStep,
})}
      </div>

      <p class="ios-warning"${syncEnabled ? '' : ' hidden'}>${t('config.sync.iosWarning')}</p>

      <!-- Sync is the one explicit-save group. The clean bar stays in flow and
           shows only the live status line; while dirty it turns into the sticky
           bottom bar with the sole primary "Speichern" action. -->
      <div class="sync-save-bar" id="sync-save-bar"${syncEnabled ? '' : ' hidden'}>
        <p class="saved-feedback" id="sync-saved" role="status" aria-live="polite" tabindex="-1"></p>
        <button type="submit" class="btn btn-primary" id="save-sync" hidden>${t('common.save')}</button>
      </div>
    </form>
  `
}

function createSyncContext({
  el,
  values,
  syncing,
  authModel,
  authHandlers,
  onUpdateSettings,
  onTestSyncConnection,
  onDiscoverAuthMode,
  onSyncNow,
}) {
  return {
    el,
    syncing,
    authModel,
    isDirty: false,
    discovered: null,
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
      saveButton: el.querySelector('#save-sync'),
      syncToggle: el.querySelector('#settings-sync-enabled'),
      serverInput: el.querySelector('#settings-server'),
      storageModeSelect: el.querySelector('#settings-storage-mode'),
      retentionInput: el.querySelector('#settings-retention-days'),
      retentionError: el.querySelector('#settings-retention-error'),
      advancedToggle: el.querySelector('#sync-advanced-toggle'),
      advancedPanel: el.querySelector('#sync-advanced'),
      serverStep: el.querySelector('#sync-step-server'),
      serverStepLabel: el.querySelector('#sync-step-server .sync-step-label'),
      credentialsStep: el.querySelector('#sync-step-credentials'),
      credentials: el.querySelector('#sync-credentials'),
      actionsStep: el.querySelector('#sync-step-actions'),
      actionsRow: el.querySelector('#sync-actions'),
      iosWarning: el.querySelector('.ios-warning'),
      testConnectionButton: el.querySelector('#test-connection'),
      syncNowButton: el.querySelector('#sync-now'),
      testResult: el.querySelector('#sync-test-result'),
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

function isSyncFormDirty(ctx) {
  return syncValuesDiffer(ctx.storedSync, readSyncFormValues(ctx.el, ctx.storedSync))
}

function focusElement(target) {
  if (!target) return false
  try {
    target.focus({ preventScroll: true })
  } catch {
    target.focus?.()
  }
  return true
}

/**
 * Applies the step visibility and current-step marker in place from the form
 * toggle and the live credential state.
 */
function applySyncStepVisibility(ctx) {
  const { refs } = ctx
  const syncEnabled = Boolean(refs.syncToggle?.checked)
  const auth = ctx.authModel
  const actionsUsable = isActionsUsable(syncEnabled, auth)

  if (refs.serverStepLabel) refs.serverStepLabel.hidden = !syncEnabled
  if (refs.credentialsStep) refs.credentialsStep.hidden = !syncEnabled
  if (refs.credentials) refs.credentials.hidden = !syncEnabled
  if (refs.actionsStep) refs.actionsStep.hidden = !actionsUsable
  if (refs.actionsRow) refs.actionsRow.hidden = !actionsUsable
  if (refs.iosWarning) refs.iosWarning.hidden = !syncEnabled
  if (refs.testResult) refs.testResult.hidden = !syncEnabled

  const current = currentSyncStep({
    syncEnabled,
    auth,
    secret: readSecretValue(ctx.el, ctx.storedSync),
  })
  const steps = [
    ['server', refs.serverStep],
    ['credentials', refs.credentialsStep],
    ['actions', refs.actionsStep],
  ]
  for (const [name, step] of steps) {
    if (!step) continue
    if (name === current) {
      step.setAttribute('aria-current', 'step')
    } else {
      step.removeAttribute('aria-current')
    }
  }
}

function applySaveBar(ctx, dirty) {
  const { saveBar, saveButton, savedEl, syncToggle, syncNowButton } = ctx.refs
  const signOutConfirm = Boolean(ctx.authModel?.signOutConfirm)
  const syncEnabled = Boolean(syncToggle?.checked)
  const hasSavedText = savedEl.textContent !== ''
  const showBar = !signOutConfirm && (dirty || syncEnabled || hasSavedText)
  saveBar.hidden = !showBar
  saveBar.classList.toggle('dirty', Boolean(dirty) && !signOutConfirm)
  saveButton.hidden = !dirty || signOutConfirm
  if (syncNowButton) {
    syncNowButton.disabled = ctx.syncing || !ctx.storedSync.syncEnabled
  }
}

/**
 * The form is the source of truth for "unsaved": a fresh render captures
 * untouched fields too, so only a value difference against the stored
 * settings counts.
 */
function refreshSyncDirtyState(ctx) {
  const { savedEl, syncToggle } = ctx.refs
  syncToggle.setAttribute('aria-checked', String(syncToggle.checked))
  const dirty = isSyncFormDirty(ctx)
  ctx.isDirty = dirty
  if (dirty) {
    // Only touch the live region when the text actually changes: re-setting
    // the same string on every keystroke can re-announce while typing.
    if (savedEl.textContent !== t('config.sync.unsaved')) {
      savedEl.textContent = t('config.sync.unsaved')
    }
  } else if (savedEl.textContent === t('config.sync.unsaved')) {
    savedEl.textContent = ''
  }
  applySyncStepVisibility(ctx)
  applySaveBar(ctx, dirty)
  applyActionHierarchy(ctx.el, ctx.authModel, dirty)
}

/**
 * Confirms a successful explicit save in place (app.js calls this after the
 * settings were written). No re-render: the freshly rendered live region
 * would be replaced and the focus lost again.
 */
function markSyncSaved(ctx, nextSettings) {
  const { savedEl, saveBar, saveButton, syncNowButton } = ctx.refs
  ctx.storedSync = getStoredSyncValues(nextSettings)
  ctx.isDirty = false
  saveBar.classList.remove('dirty')
  saveButton.hidden = true
  savedEl.textContent = t('common.saved')
  if (syncNowButton) syncNowButton.disabled = ctx.syncing || !ctx.storedSync.syncEnabled
  applySyncStepVisibility(ctx)
  applySaveBar(ctx, false)
  applyActionHierarchy(ctx.el, ctx.authModel, false)
  focusElement(savedEl)
}

function openSyncAdvanced(ctx, { focus = true } = {}) {
  const { advancedToggle, advancedPanel, storageModeSelect } = ctx.refs
  advancedToggle?.setAttribute('aria-expanded', 'true')
  if (advancedPanel) advancedPanel.hidden = false
  if (focus) focusElement(storageModeSelect)
}

function closeSyncAdvanced(ctx) {
  const { advancedToggle, advancedPanel } = ctx.refs
  advancedToggle?.setAttribute('aria-expanded', 'false')
  if (advancedPanel) advancedPanel.hidden = true
}

/** Validates the retention window and returns its numeric value when valid. */
function readValidRetention(ctx) {
  const { retentionInput, retentionError } = ctx.refs
  const retentionRaw = retentionInput.value.trim()
  const retentionValue = Number(retentionRaw)
  if (retentionRaw === '' || !Number.isInteger(retentionValue) || retentionValue < 0) {
    // An error inside the closed disclosure must not stay hidden: open the
    // panel first, then mark and focus the invalid input.
    if (ctx.refs.advancedPanel?.hidden !== false) {
      openSyncAdvanced(ctx, { focus: false })
    }
    retentionError.classList.remove('hidden')
    retentionInput.setAttribute('aria-invalid', 'true')
    focusElement(retentionInput)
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

/**
 * Probes the public auth mode and remembers the answer for the URL in play, so
 * switching sync on afterwards reveals the already-discovered flow without a
 * second request.
 */
function probeAuthMode(ctx, serverUrl) {
  const pending = ctx.onDiscoverAuthMode?.({ serverUrl })
  if (pending && typeof pending.then === 'function') {
    pending.then(
      (mode) => {
        const normalized = normalizeServerUrl(serverUrl)
        if (mode && normalized) ctx.discovered = { serverUrl: normalized, mode }
      },
      () => {}
    )
  }
  return pending
}

function bindSyncControls(ctx) {
  const { el, refs } = ctx
  refs.form.addEventListener('input', () => refreshSyncDirtyState(ctx))
  refs.form.addEventListener('change', () => refreshSyncDirtyState(ctx))

  // The server's auth mode decides whether a shared secret is the right
  // credential at all, and it is public (`GET /api/auth/mode`). It is therefore
  // discovered as soon as a URL is typed – debounced, without a secret, a save
  // or a connection test. Never on render: only the user's input asks the
  // server. While sync is off the credential block stays hidden.
  let modeDiscoveryTimer = null
  refs.serverInput?.addEventListener('input', () => {
    const serverUrl = refs.serverInput.value.trim()
    if (modeDiscoveryTimer) clearTimeout(modeDiscoveryTimer)
    modeDiscoveryTimer = null
    if (!serverUrl) return
    modeDiscoveryTimer = setTimeout(() => {
      modeDiscoveryTimer = null
      const url = refs.serverInput.value.trim()
      if (!url) return
      probeAuthMode(ctx, url)
    }, AUTH_MODE_DISCOVERY_DELAY_MS)
  })

  // Enabling sync is the explicit "I want to connect" gesture: it asks the
  // public mode endpoint once for the URL in play (typed value, else the
  // prefilled/stored one) and reveals the correct credential field without a
  // save or a reload. An answer already discovered for that URL (typed-while-
  // off probe) is revealed without a second request; switching off never
  // probes – a local-only device stays without any server contact.
  refs.syncToggle?.addEventListener('change', () => {
    if (!refs.syncToggle.checked) return
    if (modeDiscoveryTimer) {
      clearTimeout(modeDiscoveryTimer)
      modeDiscoveryTimer = null
    }
    const serverUrl = refs.serverInput.value.trim() || ctx.storedSync.serverUrl
    if (!serverUrl) return
    const normalized = normalizeServerUrl(serverUrl)
    if (normalized && ctx.discovered?.serverUrl === normalized && ctx.discovered.mode) {
      return
    }
    probeAuthMode(ctx, serverUrl)
  })

  refs.advancedToggle?.addEventListener('click', () => {
    const expanded = refs.advancedToggle.getAttribute('aria-expanded') === 'true'
    if (expanded) closeSyncAdvanced(ctx)
    else openSyncAdvanced(ctx)
  })

  el.markSyncSaved = (nextSettings) => markSyncSaved(ctx, nextSettings)
  // app.js re-runs this after restoring a draft (a restored toggle/URL must
  // mark the form dirty even though the initial render happened before it).
  el.refreshSyncDirtyState = () => refreshSyncDirtyState(ctx)
  refreshSyncDirtyState(ctx)

  refs.form.addEventListener('submit', (event) => submitSyncForm(ctx, event))

  refs.testConnectionButton?.addEventListener('click', () => {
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
  const authState = (options = {}) =>
    buildAuthState?.({ dirty: Boolean(options.dirty) }) ??
    buildAuthViewModel({
      // A direct caller may pass the mode as a prop or only in the settings.
      authMode: authMode ?? settings?.authMode,
      account,
      pendingCount,
      authUi,
      authProbe,
      secret: values.syncSecret,
      dirty: Boolean(options.dirty),
    })
  const initialAuth = authState()
  el.innerHTML = syncFormHtml({
    values,
    auth: initialAuth,
    syncing,
    pendingCount,
    settings,
    syncTestResult,
    syncResult,
  })

  const ctx = createSyncContext({
    el,
    values,
    syncing,
    authModel: initialAuth,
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
      if (serverUrl) probeAuthMode(ctx, serverUrl)
    },
  }
  rememberCredentialModel(el, initialAuth)
  bindSyncControls(ctx)
  bindCredentialSection(el, ctx.authHandlers)
  // In-place credential update (mode discovery, sign-in state). Never a full
  // render: the server URL the user is typing must survive.
  el.updateAuthSection = () => {
    const dirty = isSyncFormDirty(ctx)
    const model = authState({ dirty })
    // A background mode update must not revert a secret the user is typing:
    // the stored value seeds a fresh single-mode field only.
    const liveSecretInput = el.querySelector('#settings-sync-secret')
    if (liveSecretInput && model.mode === 'single') {
      model.secret = liveSecretInput.value
    }
    ctx.authModel = model
    refreshCredentialSection(el, model, ctx.authHandlers)
    refreshSyncDirtyState(ctx)
  }
  wireBack(el, onBack)
  return el
}
