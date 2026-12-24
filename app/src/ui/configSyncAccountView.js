/**
 * Credential step of the sync screen.
 *
 * The server decides the auth mode: `single` keeps the shared-secret field
 * exactly as before, `multi` shows the account flow (passkey-first, email +
 * typed sign-in code as fallback) and, once signed in, the account email with
 * sign-out plus a passkey offer after a code sign-in. Until a public probe
 * answered for the URL in play the mode is `unknown`: the area then shows
 * neither credential, only a subtle status line. The section is re-rendered on
 * its own (`refreshCredentialSection`) so a mode discovery or a sign-in never
 * rebuilds the whole settings form – a full render would revert the server URL
 * the user is typing and drop the focus.
 */

import { t } from '../i18n/index.js'
import { escapeHtml } from './escapeHtml.js'
import { isPasskeySupported } from '../auth/authService.js'

/**
 * The single next primary action of the clean credential flow, or null when
 * the form is dirty (the sticky Save bar owns the only primary then) or the
 * current state does not offer one.
 */
export function primaryActionFor(model, dirty = false) {
  if (!model || dirty || model.signOutConfirm) return null
  if (model.mode !== 'multi') return null
  if (model.signedIn) {
    return model.offeredPasskey && model.passkeySupported ? 'offer' : null
  }
  return model.status === 'linkSent' ? 'verify' : 'passkey'
}

/** The view model the section renders; built from settings + account + UI state. */
export function buildAuthViewModel({
  authMode,
  account,
  pendingCount,
  authUi,
  authProbe,
  secret,
  dirty = false,
} = {}) {
  const known = authMode === 'multi' || authMode === 'single'
  const mode = known ? authMode : 'unknown'
  const signedIn = Boolean(account?.token)
  const model = {
    mode,
    // Single mode keeps showing the stored shared secret, exactly as before.
    secret: secret ?? '',
    signedIn,
    email: authUi?.email ?? account?.email ?? '',
    accountEmail: account?.email ?? '',
    code: authUi?.code ?? '',
    pendingCount: Number(pendingCount ?? 0),
    status: authUi?.status ?? null,
    error: authUi?.error ?? null,
    offeredPasskey: Boolean(authUi?.offeredPasskey),
    signOutConfirm: Boolean(authUi?.signOutConfirm),
    busy: Boolean(authUi?.busy),
    // The probe of the URL in play, when the mode is still unknown: drives the
    // "checking" / "not reachable" status and the manual retry.
    probeStatus: mode === 'unknown' ? (authProbe?.status ?? 'unknown') : null,
    passkeySupported: isPasskeySupported(),
    dirty: Boolean(dirty),
  }
  model.primaryAction = primaryActionFor(model, Boolean(dirty))
  return model
}

function actionClass(model, action) {
  const primary =
    model.primaryAction !== undefined
      ? model.primaryAction
      : primaryActionFor(model, Boolean(model.dirty))
  return primary === action ? 'btn-primary' : 'btn-secondary'
}

function statusText(model) {
  if (model.status === 'linkSent') return t('config.sync.account.linkSent')
  if (model.status === 'passkeyAdded') return t('config.sync.account.passkeyAdded')
  return ''
}

function secretFieldHtml(model) {
  return `
      <div class="field">
        <label for="settings-sync-secret">${t('config.sync.sharedSecret')}</label>
        <input id="settings-sync-secret" type="password" value="${escapeHtml(model.secret)}" autocomplete="off" placeholder="${t('config.sync.secretPlaceholder')}">
      </div>`
}

const PROBE_STATUS_KEYS = {
  pending: 'config.sync.auth.checking',
  unavailable: 'config.sync.auth.unavailable',
  offline: 'config.sync.auth.offline',
}

/**
 * The neutral credential area: no secret field, no account flow, only the state
 * of the public mode probe. A single retry action re-probes exactly once (no
 * polling): reopening, editing the URL, switching sync on and saving are the
 * other probe triggers. Both the status line and the retry action live in the
 * same mode-status block (not in a `.sync-actions` row).
 */
function unknownHtml(model) {
  const key = PROBE_STATUS_KEYS[model.probeStatus] ?? 'config.sync.auth.unknown'
  const retry =
    model.probeStatus === 'pending'
      ? ''
      : `
        <button type="button" class="btn btn-secondary" id="auth-mode-retry">${t('config.sync.auth.retry')}</button>`
  return `
      <div class="sync-mode-status">
        <p class="hint" id="auth-mode-status" role="status" aria-live="polite">${t(key)}</p>${retry}
      </div>`
}

function signedOutHtml(model) {
  const disabled = model.busy ? 'disabled' : ''
  const passkeyDisabled = model.busy || !model.passkeySupported ? 'disabled' : ''
  const emailFields = `
      <div class="field">
        <label for="settings-auth-email">${t('config.sync.account.emailLabel')}</label>
        <input id="settings-auth-email" type="email" inputmode="email" autocomplete="email" value="${escapeHtml(model.email)}" placeholder="${t('config.sync.account.emailPlaceholder')}">
      </div>`
  const statusLines = `
      <p class="hint" id="auth-status" role="status" aria-live="polite">${statusText(model)}</p>
      <p class="error" id="auth-error" role="alert">${escapeHtml(model.error ?? '')}</p>`
  const header = `
      <p class="sync-account-title">${t('config.sync.account.title')}</p>
      <p class="hint">${t('config.sync.account.signInHint')}</p>
      <div class="sync-actions">
        <button type="button" class="btn ${actionClass(model, 'passkey')}" id="auth-passkey-signin" ${passkeyDisabled}>${t('config.sync.account.passkeySignIn')}</button>
      </div>`

  // After a code request the block shows the code entry with a verify action
  // and a resend; the email field stays editable so the address can be changed.
  if (model.status === 'linkSent') {
    return `${header}
${emailFields}
      <div class="field">
        <label for="settings-auth-code">${t('config.sync.account.codeLabel')}</label>
        <input id="settings-auth-code" type="text" inputmode="text" autocomplete="one-time-code" autocapitalize="characters" spellcheck="false" value="${escapeHtml(model.code)}" placeholder="${t('config.sync.account.codePlaceholder')}">
      </div>
      <div class="sync-actions">
        <button type="button" class="btn ${actionClass(model, 'verify')}" id="auth-verify-code" ${disabled}>${t('config.sync.account.verifyCode')}</button>
        <button type="button" class="btn btn-secondary" id="auth-send-link" ${disabled}>${t('config.sync.account.resendCode')}</button>
      </div>${statusLines}`
  }
  return `${header}
${emailFields}
      <div class="sync-actions">
        <button type="button" class="btn btn-secondary" id="auth-send-link" ${disabled}>${t('config.sync.account.sendCode')}</button>
      </div>${statusLines}`
}

function signOutWarningHtml(model) {
  if (!model.signOutConfirm) return ''
  const pending =
    model.pendingCount > 0
      ? `<p>${t('config.sync.account.signOutPending', { count: model.pendingCount })}</p>`
      : ''
  return `
      <div class="sync-signout-warning" id="auth-signout-warning" role="alert" tabindex="-1">
        <p class="sync-signout-title">${t('config.sync.account.signOutTitle')}</p>
        ${pending}
        <p>${t('config.sync.account.signOutLocal')}</p>
        <div class="sync-actions">
          <button type="button" class="btn btn-danger" id="auth-signout-confirm" ${model.busy ? 'disabled' : ''}>${t('config.sync.account.signOutConfirm')}</button>
          <button type="button" class="btn btn-secondary" id="auth-signout-cancel">${t('common.cancel')}</button>
        </div>
      </div>`
}

function passkeyOfferHtml(model) {
  if (!model.offeredPasskey || !model.passkeySupported) return ''
  return `
      <div class="sync-passkey-offer" id="auth-passkey-offer" role="region" aria-label="${t('config.sync.account.passkeyOfferTitle')}">
        <p class="sync-signout-title">${t('config.sync.account.passkeyOfferTitle')}</p>
        <p>${t('config.sync.account.passkeyOfferText')}</p>
        <div class="sync-actions">
          <button type="button" class="btn ${actionClass(model, 'offer')}" id="auth-passkey-offer-save" ${model.busy ? 'disabled' : ''}>${t('config.sync.account.passkeyOfferSave')}</button>
          <button type="button" class="btn btn-secondary" id="auth-passkey-offer-dismiss" ${model.busy ? 'disabled' : ''}>${t('config.sync.account.passkeyOfferDismiss')}</button>
        </div>
      </div>`
}

function signedInHtml(model) {
  const heading = `
      <p class="sync-account-title">${t('config.sync.account.title')}</p>
      <p class="sync-account-email" id="auth-account-email">${t('config.sync.account.signedInAs', { email: escapeHtml(model.accountEmail) })}</p>`
  // The warning is the only content while sign-out awaits confirmation: no
  // competing passkey offer / add-passkey / sign-out row.
  if (model.signOutConfirm) {
    return `${heading}${signOutWarningHtml(model)}`
  }
  return `${heading}${passkeyOfferHtml(model)}
      <div class="sync-actions">
        <button type="button" class="btn btn-secondary" id="auth-add-passkey" ${model.busy || !model.passkeySupported ? 'disabled' : ''}>${t('config.sync.account.addPasskey')}</button>
        <button type="button" class="btn btn-secondary" id="auth-sign-out" ${model.busy ? 'disabled' : ''}>${t('config.sync.account.signOut')}</button>
      </div>
      <p class="hint" id="auth-status" role="status" aria-live="polite">${statusText(model)}</p>
      <p class="error" id="auth-error" role="alert">${escapeHtml(model.error ?? '')}</p>`
}

function credentialSectionInnerHtml(model) {
  if (model.mode === 'unknown') return unknownHtml(model)
  if (model.mode !== 'multi') return secretFieldHtml(model)
  return model.signedIn ? signedInHtml(model) : signedOutHtml(model)
}

/** The credential block markup (the container carries the mode for the UI). */
export function credentialSectionHtml(model, { hidden = false } = {}) {
  return `
      <div class="sync-credentials" id="sync-credentials" data-auth-mode="${model.mode}"${hidden ? ' hidden' : ''}>
${credentialSectionInnerHtml(model)}
      </div>`
}

/**
 * Applies the one-primary rule to the action buttons of the credential and
 * action steps in place (no re-render, focus stays untouched). The sticky save
 * button is styled separately and hidden outside the dirty state.
 */
export function applyActionHierarchy(root, model, dirty = false) {
  if (!root?.querySelectorAll) return
  const primary = primaryActionFor(model, dirty)
  const primaryId =
    primary === 'passkey'
      ? 'auth-passkey-signin'
      : primary === 'verify'
        ? 'auth-verify-code'
        : primary === 'offer'
          ? 'auth-passkey-offer-save'
          : null
  const buttons = root.querySelectorAll('#sync-step-credentials .btn, #sync-step-actions .btn')
  for (const button of buttons) {
    const classes = button.classList
    if (!classes) continue
    if (classes.contains('btn-danger')) continue
    const isPrimary = Boolean(primaryId) && button.id === primaryId
    classes.toggle('btn-primary', isPrimary)
    classes.toggle('btn-secondary', !isPrimary)
  }
}

function readEmail(el) {
  return el.querySelector('#settings-auth-email')?.value.trim() ?? ''
}

function readCode(el) {
  return el.querySelector('#settings-auth-code')?.value.trim() ?? ''
}

/** The server URL as typed in the form (it may not be saved yet). */
function readServerUrl(el) {
  return el.querySelector('#settings-server')?.value.trim() ?? ''
}

/** Binds the actions of the currently rendered credential block. */
export function bindCredentialSection(el, handlers = {}) {
  el.querySelector('#auth-send-link')?.addEventListener('click', () => {
    handlers.onRequestMagicLink?.(readEmail(el), readServerUrl(el))
  })
  el.querySelector('#auth-verify-code')?.addEventListener('click', () => {
    handlers.onVerifyCode?.(readCode(el), readServerUrl(el))
  })
  el.querySelector('#auth-passkey-signin')?.addEventListener('click', () => {
    handlers.onPasskeySignIn?.(readEmail(el), readServerUrl(el))
  })
  el.querySelector('#auth-add-passkey')?.addEventListener('click', () => {
    handlers.onAddPasskey?.()
  })
  el.querySelector('#auth-passkey-offer-save')?.addEventListener('click', () => {
    handlers.onAddPasskey?.()
  })
  el.querySelector('#auth-passkey-offer-dismiss')?.addEventListener('click', () => {
    handlers.onDismissPasskeyOffer?.()
  })
  el.querySelector('#auth-sign-out')?.addEventListener('click', () => {
    handlers.onSignOut?.()
  })
  el.querySelector('#auth-signout-confirm')?.addEventListener('click', () => {
    handlers.onSignOutConfirm?.()
  })
  el.querySelector('#auth-signout-cancel')?.addEventListener('click', () => {
    handlers.onCancelSignOut?.()
  })
  el.querySelector('#auth-mode-retry')?.addEventListener('click', () => {
    handlers.onRetryAuthMode?.()
  })
  el.querySelector('#settings-auth-email')?.addEventListener('input', (event) => {
    handlers.onEmailChange?.(event.target.value)
  })
  el.querySelector('#settings-auth-code')?.addEventListener('input', (event) => {
    handlers.onCodeChange?.(event.target.value)
  })
}

// Last rendered model per view element, for deterministic focus moves after
// code request, sign-out warning and cancel.
const previousModels = new WeakMap()

function snapshotModel(model) {
  return {
    mode: model?.mode ?? 'unknown',
    signedIn: Boolean(model?.signedIn),
    status: model?.status ?? null,
    signOutConfirm: Boolean(model?.signOutConfirm),
  }
}

/** Seeds the transition tracker for a freshly rendered view. */
export function rememberCredentialModel(el, model) {
  if (!el) return
  previousModels.set(el, snapshotModel(model))
}

function focusTarget(root, target) {
  if (!target) return false
  try {
    target.focus({ preventScroll: true })
  } catch {
    target.focus?.()
  }
  return true
}

/**
 * Re-renders only the credential block and re-binds its actions. A background
 * update restores focus and caret inside the block (typing an email stays
 * uninterrupted); explicit state transitions move focus deterministically:
 * a successful code request to the code field, opening the sign-out warning to
 * the warning block, cancelling it back to the sign-out button.
 */
export function refreshCredentialSection(el, model, handlers = {}) {
  const section = el.querySelector?.('#sync-credentials')
  if (!section) return false

  const doc = el.ownerDocument
  const active = doc?.activeElement
  const focusId = active && active.id && section.contains(active) ? active.id : null
  const selection =
    focusId && typeof active.selectionStart === 'number'
      ? [active.selectionStart, active.selectionEnd]
      : null
  const previous = previousModels.get(el) ?? null

  let transitionFocusId = null
  if (previous) {
    if (
      model.mode === 'multi' &&
      !model.signedIn &&
      model.status === 'linkSent' &&
      previous.status !== 'linkSent'
    ) {
      transitionFocusId = 'settings-auth-code'
    } else if (
      model.mode === 'multi' &&
      model.signedIn &&
      model.signOutConfirm &&
      !previous.signOutConfirm
    ) {
      transitionFocusId = 'auth-signout-warning'
    } else if (
      model.mode === 'multi' &&
      model.signedIn &&
      !model.signOutConfirm &&
      previous.signOutConfirm
    ) {
      transitionFocusId = 'auth-sign-out'
    }
  }

  section.dataset.authMode = model.mode
  section.innerHTML = credentialSectionInnerHtml(model)
  bindCredentialSection(el, handlers)
  previousModels.set(el, snapshotModel(model))

  if (transitionFocusId) {
    const target = el.querySelector(`#${transitionFocusId}`)
    if (target) return focusTarget(el, target) || true
  }

  if (focusId) {
    const target = el.querySelector(`#${focusId}`)
    if (target && !target.disabled) {
      focusTarget(el, target)
      if (selection && typeof target.setSelectionRange === 'function') {
        try {
          target.setSelectionRange(selection[0], selection[1])
        } catch {
          // Inputs without selection support keep the focus only.
        }
      }
    }
  }
  return true
}
