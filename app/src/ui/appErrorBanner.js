/**
 * The alert banner for data/load errors and sync failures.
 *
 * Banners are patched in place: a render with the same message keeps the
 * existing node (no second `role="alert"`), a new occurrence inserts one.
 * Severity follows the kind: a pure sync failure keeps the data locally and is
 * a calm hint (neutral surface, amber accent); data/load errors keep the danger
 * surface. The message itself is English in every UI language; only the actions
 * are localized.
 *
 * @param {{
 *   state: {
 *     error: string | null,
 *     syncError: string | null,
 *     errorSeq: number,
 *     dismissedError: number | null,
 *     settings: { syncEnabled?: boolean } | null,
 *     errorAction: { labelKey: string, route?: object } | null,
 *   },
 *   onRetrySync: () => void,
 *   navigate: (route: object) => void,
 *   onSyncErrorDismissed?: () => void,
 * }} options
 *   `onRetrySync` runs the retry action of a sync banner (forced sync);
 *   `navigate` runs the optional action of a danger banner (e.g. the missing
 *   speech model shortcut to the voice model list);
 *   `onSyncErrorDismissed` restores focus to the sync trigger after a sync
 *   banner is dismissed.
 */
import { t } from '../i18n/index.js'

export function createErrorBanner({ state, onRetrySync, navigate, onSyncErrorDismissed }) {
  // The currently mounted error banner and the message occurrence it shows.
  let bannerRefs = null

  function buildSyncBanner(root, message, seq) {
    const text = document.createElement('p')
    text.className = 'error-banner-message'
    text.textContent = message

    const actions = document.createElement('div')
    actions.className = 'error-banner-actions'

    if (state.settings?.syncEnabled) {
      const retry = document.createElement('button')
      retry.type = 'button'
      retry.id = 'error-banner-retry'
      retry.className = 'btn btn-secondary error-banner-action'
      retry.textContent = t('sync.retry')
      retry.addEventListener('click', onRetrySync)
      actions.appendChild(retry)
    }

    const dismiss = document.createElement('button')
    dismiss.type = 'button'
    dismiss.id = 'error-banner-dismiss'
    dismiss.className = 'btn btn-secondary error-banner-action'
    dismiss.textContent = t('common.close')
    dismiss.setAttribute('aria-label', t('sync.dismiss'))
    dismiss.addEventListener('click', () => handleDismissError(seq))
    actions.appendChild(dismiss)

    root.appendChild(text)
    root.appendChild(actions)
    return root
  }

  /**
   * Danger banner with one optional way out: the English message plus a
   * localized action (missing speech model → voice model list).
   */
  function buildDangerBanner(root, message) {
    if (!state.errorAction) {
      root.textContent = message
      return root
    }

    const text = document.createElement('p')
    text.className = 'error-banner-message'
    text.textContent = message

    const actions = document.createElement('div')
    actions.className = 'error-banner-actions'
    const action = document.createElement('button')
    action.type = 'button'
    action.id = 'error-banner-voice-settings'
    action.className = 'btn btn-secondary error-banner-action'
    action.textContent = t(state.errorAction.labelKey)
    action.addEventListener('click', () => {
      const route = state.errorAction?.route
      if (route) navigate?.(route)
    })
    actions.appendChild(action)

    root.appendChild(text)
    root.appendChild(actions)
    return root
  }

  /** Returns the banner node for the current error occurrence, or null. */
  function renderErrorBanner() {
    const message = state.error ?? state.syncError
    if (!message) {
      bannerRefs = null
      return null
    }
    const kind = state.error ? 'danger' : 'sync'
    const seq = state.errorSeq
    if (state.dismissedError === seq) return null
    if (bannerRefs && bannerRefs.seq === seq) return bannerRefs.root

    const root = document.createElement('div')
    root.className = kind === 'sync' ? 'error-banner error-banner-sync' : 'error-banner'
    root.setAttribute('role', 'alert')
    // Programmatically focusable so a visible alert (a failed
    // model download, a manual sync failure) can receive focus instead of
    // letting it fall back to <body>.
    root.setAttribute('tabindex', '-1')

    if (kind !== 'sync') {
      buildDangerBanner(root, message)
      bannerRefs = { root, seq, kind }
      return root
    }

    buildSyncBanner(root, message, seq)
    bannerRefs = { root, seq, kind }
    return root
  }

  /**
   * Dismiss hides exactly the occurrence that is on screen. The error state
   * itself stays (a sync status still reads it); a later occurrence has a new
   * sequence number and appears again.
   */
  function handleDismissError(seq) {
    if (!bannerRefs || bannerRefs.seq !== seq) return
    state.dismissedError = seq
    const { root, kind } = bannerRefs
    bannerRefs = null
    if (typeof root.remove === 'function') {
      root.remove()
    } else if (root.parentNode?.removeChild) {
      root.parentNode.removeChild(root)
    }
    if (kind === 'sync') onSyncErrorDismissed?.()
  }

  return { renderErrorBanner }
}
