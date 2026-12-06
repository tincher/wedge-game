/**
 * Credential step of the sync screen.
 *
 * The server decides the auth mode: `single` keeps the shared-secret field
 * exactly as before, `multi` shows the account flow (email + magic link or
 * passkey) and, once signed in, the account email with sign-out. Until a public
 * probe answered for the URL in play the mode is `unknown`: the area then shows
 * neither credential, only a subtle status line. The section is re-rendered on
 * its own (`refreshCredentialSection`) so a mode discovery or a sign-in never
 * rebuilds the whole settings form – a full render would revert the server URL
 * the user is typing and drop the focus.
 */

import { t } from '../i18n/index.js'
import { escapeHtml } from './escapeHtml.js'
import { isPasskeySupported } from '../auth/authService.js'

/** The view model the section renders; built from settings + account + UI state. */
export function buildAuthViewModel({
  authMode,
  account,
  pendingCount,
  authUi,
  authProbe,
  secret,
} = {}) {
  const known = authMode === 'multi' || authMode === 'single'
  const mode = known ? authMode : 'unknown'
  const signedIn = Boolean(account?.token)
  return {
    mode,
    // Single mode keeps showing the stored shared secret, exactly as before.
    secret: secret ?? '',
    signedIn,
    email: authUi?.email ?? account?.email ?? '',
    accountEmail: account?.email ?? '',
    pendingCount: Number(pendingCount ?? 0),
    status: authUi?.status ?? null,
    error: authUi?.error ?? null,
    signOutConfirm: Boolean(authUi?.signOutConfirm),
    busy: Boolean(authUi?.busy),
    // The probe of the URL in play, when the mode is still unknown: drives the
    // "checking" / "not reachable" status and the manual retry.
    probeStatus: mode === 'unknown' ? (authProbe?.status ?? 'unknown') : null,
    passkeySupported: isPasskeySupported(),
  }
}

function statusText(model) {
  if (model.status === 'linkSent') return t('config.sync.account.linkSent')
  if (model.status === 'passkeyAdded') return t('config.sync.account.passkeyAdded')
  return ''
}

function secretFieldHtml(model) {
  return `
      <label for="settings-sync-secret">${t('config.sync.sharedSecret')}</label>
      <input id="settings-sync-secret" type="password" value="${escapeHtml(model.secret)}" autocomplete="off" placeholder="${t('config.sync.secretPlaceholder')}">`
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
 * other probe triggers.
 */
function unknownHtml(model) {
  const key = PROBE_STATUS_KEYS[model.probeStatus] ?? 'config.sync.auth.unknown'
  const retry =
    model.probeStatus === 'pending'
      ? ''
      : `
      <div class="sync-actions">
        <button type="button" class="btn btn-secondary" id="auth-mode-retry">${t('config.sync.auth.retry')}</button>
      </div>`
  return `
      <p class="hint" id="auth-mode-status" role="status" aria-live="polite">${t(key)}</p>${retry}`
}

function signedOutHtml(model) {
  const disabled = model.busy ? 'disabled' : ''
  const passkeyDisabled = model.busy || !model.passkeySupported ? 'disabled' : ''
  return `
      <p class="sync-account-title">${t('config.sync.account.title')}</p>
      <p class="hint">${t('config.sync.account.signInHint')}</p>
      <label for="settings-auth-email">${t('config.sync.account.emailLabel')}</label>
      <input id="settings-auth-email" type="email" inputmode="email" autocomplete="email" value="${escapeHtml(model.email)}" placeholder="${t('config.sync.account.emailPlaceholder')}">
      <div class="sync-actions">
        <button type="button" class="btn btn-secondary" id="auth-send-link" ${disabled}>${t('config.sync.account.sendLink')}</button>
        <button type="button" class="btn btn-secondary" id="auth-passkey-signin" ${passkeyDisabled}>${t('config.sync.account.passkeySignIn')}</button>
      </div>
      <p class="hint" id="auth-status" role="status" aria-live="polite">${statusText(model)}</p>
      <p class="error" id="auth-error" role="alert">${escapeHtml(model.error ?? '')}</p>`
}

function signOutWarningHtml(model) {
  if (!model.signOutConfirm) return ''
  const pending =
    model.pendingCount > 0
      ? `<p>${t('config.sync.account.signOutPending', { count: model.pendingCount })}</p>`
      : ''
  return `
      <div class="sync-signout-warning" id="auth-signout-warning" role="alert">
        <p class="sync-signout-title">${t('config.sync.account.signOutTitle')}</p>
        ${pending}
        <p>${t('config.sync.account.signOutLocal')}</p>
        <div class="sync-actions">
          <button type="button" class="btn btn-danger" id="auth-signout-confirm" ${model.busy ? 'disabled' : ''}>${t('config.sync.account.signOutConfirm')}</button>
          <button type="button" class="btn btn-secondary" id="auth-signout-cancel">${t('common.cancel')}</button>
        </div>
      </div>`
}

function signedInHtml(model) {
  return `
      <p class="sync-account-title">${t('config.sync.account.title')}</p>
      <p class="sync-account-email" id="auth-account-email">${t('config.sync.account.signedInAs', { email: escapeHtml(model.accountEmail) })}</p>
      <div class="sync-actions">
        <button type="button" class="btn btn-secondary" id="auth-add-passkey" ${model.busy || !model.passkeySupported ? 'disabled' : ''}>${t('config.sync.account.addPasskey')}</button>
        <button type="button" class="btn btn-secondary" id="auth-sign-out" ${model.busy ? 'disabled' : ''}>${t('config.sync.account.signOut')}</button>
      </div>
      ${signOutWarningHtml(model)}
      <p class="hint" id="auth-status" role="status" aria-live="polite">${statusText(model)}</p>
      <p class="error" id="auth-error" role="alert">${escapeHtml(model.error ?? '')}</p>`
}

function credentialSectionInnerHtml(model) {
  if (model.mode === 'unknown') return unknownHtml(model)
  if (model.mode !== 'multi') return secretFieldHtml(model)
  return model.signedIn ? signedInHtml(model) : signedOutHtml(model)
}

/** The credential block markup (the container carries the mode for the UI). */
export function credentialSectionHtml(model) {
  return `
      <div class="sync-credentials" id="sync-credentials" data-auth-mode="${model.mode}">
${credentialSectionInnerHtml(model)}
      </div>`
}

function readEmail(el) {
  return el.querySelector('#settings-auth-email')?.value.trim() ?? ''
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
  el.querySelector('#auth-passkey-signin')?.addEventListener('click', () => {
    handlers.onPasskeySignIn?.(readEmail(el), readServerUrl(el))
  })
  el.querySelector('#auth-add-passkey')?.addEventListener('click', () => {
    handlers.onAddPasskey?.()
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
}

/**
 * Re-renders only the credential block and re-binds its actions. The focus and
 * the caret inside the block are restored, so a background update never
 * interrupts typing an email address.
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

  section.dataset.authMode = model.mode
  section.innerHTML = credentialSectionInnerHtml(model)
  bindCredentialSection(el, handlers)

  if (focusId) {
    const target = el.querySelector(`#${focusId}`)
    if (target && !target.disabled) {
      try {
        target.focus({ preventScroll: true })
      } catch {
        target.focus()
      }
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
