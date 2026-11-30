/**
 * The alert banner for data/load errors and sync failures.
 *
 * Banners are patched in place: a render with the same message keeps the
 * existing node (no second `role="alert"`), a new occurrence inserts one.
 * Severity follows the kind: a pure sync failure keeps the data locally and is
 * a calm hint (neutral surface, amber accent); data/load errors keep the danger
 * surface.
 *
 * @param {{
 *   state: {
 *     error: string | null,
 *     syncError: string | null,
 *     errorSeq: number,
 *     dismissedError: number | null,
 *     settings: { syncEnabled?: boolean } | null,
 *   },
 *   onRetrySync: () => void,
 * }} options
 *   `onRetrySync` runs the retry action of a sync banner (forced sync).
 */
export function createErrorBanner({ state, onRetrySync }) {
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
      retry.textContent = 'Erneut synchronisieren'
      retry.addEventListener('click', onRetrySync)
      actions.appendChild(retry)
    }

    const dismiss = document.createElement('button')
    dismiss.type = 'button'
    dismiss.id = 'error-banner-dismiss'
    dismiss.className = 'btn btn-secondary error-banner-action'
    dismiss.textContent = 'Schließen'
    dismiss.setAttribute('aria-label', 'Hinweis schließen')
    dismiss.addEventListener('click', () => handleDismissError(seq))
    actions.appendChild(dismiss)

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

    if (kind !== 'sync') {
      root.textContent = message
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
    const root = bannerRefs.root
    bannerRefs = null
    if (typeof root.remove === 'function') {
      root.remove()
    } else if (root.parentNode?.removeChild) {
      root.parentNode.removeChild(root)
    }
  }

  return { renderErrorBanner }
}
