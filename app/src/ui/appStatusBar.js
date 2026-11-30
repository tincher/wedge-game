/**
 * The app-level online/offline status bar, its service-worker registration and
 * the deadline that ends the "Wird vorbereitet …" promise.
 *
 * The node is built once and patched in place, so a screen change never
 * rebuilds (and re-announces) the live region. It answers "can this app run
 * offline?", never "did initialization finish?".
 *
 * @param {{ state: { swReady: boolean, swFailed: boolean }, container: Element }} options
 *   `state` is the app state object owned by app.js; the flags are updated
 *   here so the status line and the service-worker events agree. `container`
 *   only answers whether the app shell was already rendered (reload guard).
 */

// "Wird vorbereitet …" may not last forever: without an active, installing or
// waiting service worker after this deadline the status line reports that the
// offline setup failed (see checkStatusDeadline). It is longer than the boot
// wait and still terminal on screen.
const STATUS_PENDING_TIMEOUT_MS = 15000

/** Writes text only when it actually changes (no needless live-region churn). */
function setNodeText(node, value) {
  if (node.textContent !== value) node.textContent = value
}

export function createStatusBar({ state, container }) {
  // The status bar is created once and re-attached on every render, so a
  // screen change never rebuilds (and re-announces) the live region.
  let statusRefs = null
  let statusDeadline = null

  /**
   * The visible status is a statement about the app, never about its
   * initialization. The failed state only exists online – offline already has
   * its own honest sentence.
   */
  function getStatusInfo() {
    const online = navigator.onLine
    const swActive = state.swReady || Boolean(navigator.serviceWorker?.controller)
    if (!online) {
      return { className: 'status-bar offline', text: 'Offline – App funktioniert lokal weiter' }
    }
    if (swActive) {
      return { className: 'status-bar ready', text: 'Offline-fähig' }
    }
    if (state.swFailed) {
      return {
        className: 'status-bar failed',
        text: 'Offline-Modus konnte nicht eingerichtet werden.',
        hint: 'Die App funktioniert weiter, ist aber nicht offline verfügbar.',
        retry: 'Erneut versuchen',
      }
    }
    return { className: 'status-bar pending', text: 'Wird vorbereitet …' }
  }

  /**
   * Builds the status node exactly once. The text, the hint and the retry
   * action are held by reference: patching in place is what keeps the live
   * region stable across renders and screen changes.
   */
  function createStatusNode() {
    const root = document.createElement('div')
    root.setAttribute('role', 'status')
    root.setAttribute('aria-live', 'polite')

    const text = document.createElement('p')
    text.className = 'status-bar-text'

    const hint = document.createElement('p')
    hint.className = 'status-bar-hint'
    hint.hidden = true

    const retry = document.createElement('button')
    retry.type = 'button'
    retry.className = 'btn btn-secondary status-bar-retry'
    retry.hidden = true
    retry.addEventListener('click', retryOfflineSetup)

    root.appendChild(text)
    root.appendChild(hint)
    root.appendChild(retry)

    return { root, text, hint, retry }
  }

  function applyStatus() {
    if (!statusRefs) return
    const info = getStatusInfo()
    if (statusRefs.root.className !== info.className) {
      statusRefs.root.className = info.className
    }
    setNodeText(statusRefs.text, info.text)

    const hint = info.hint ?? ''
    setNodeText(statusRefs.hint, hint)
    if (statusRefs.hint.hidden !== !hint) statusRefs.hint.hidden = !hint

    setNodeText(statusRefs.retry, info.retry ?? 'Erneut versuchen')
    if (statusRefs.retry.hidden !== !info.retry) statusRefs.retry.hidden = !info.retry
  }

  function ensureStatusBar() {
    if (!statusRefs) statusRefs = createStatusNode()
    applyStatus()
    return statusRefs.root
  }

  /**
   * Updates the status bar in place. Connectivity/service-worker changes must
   * not re-render the whole app: a full render while the user is typing on the
   * numpad would discard the transient input draft. Before the first render
   * there is nothing to patch – the render that follows reads the current
   * state anyway.
   */
  function updateStatusBar() {
    applyStatus()
  }

  function clearStatusDeadline() {
    if (statusDeadline !== null) {
      clearTimeout(statusDeadline)
      statusDeadline = null
    }
  }

  function armStatusDeadline() {
    if (statusDeadline !== null) return
    statusDeadline = setTimeout(checkStatusDeadline, STATUS_PENDING_TIMEOUT_MS)
  }

  /**
   * After 15 s "Wird vorbereitet …" must either be true or end. An installing
   * or waiting registration keeps the promise alive and re-arms the check; no
   * registration at all ends in the honest failure state.
   */
  async function checkStatusDeadline() {
    statusDeadline = null
    if (state.swReady || state.swFailed) return
    if (!navigator.onLine) return
    if (!('serviceWorker' in navigator)) {
      markSwFailed()
      return
    }
    let registration = null
    try {
      registration = await navigator.serviceWorker.getRegistration?.()
    } catch {
      registration = null
    }
    if (registration?.active) {
      markSwReady()
      return
    }
    if (registration?.installing || registration?.waiting) {
      armStatusDeadline()
      return
    }
    markSwFailed()
  }

  function markSwReady() {
    state.swFailed = false
    clearStatusDeadline()
    if (state.swReady) {
      updateStatusBar()
      return
    }
    state.swReady = true
    updateStatusBar()
  }

  function markSwFailed() {
    clearStatusDeadline()
    if (state.swReady) {
      updateStatusBar()
      return
    }
    state.swFailed = true
    updateStatusBar()
  }

  /**
   * The retry of the failed offline setup: back to the preparation state, a
   * fresh deadline and a fresh registration attempt.
   */
  function retryOfflineSetup() {
    state.swFailed = false
    applyStatus()
    armStatusDeadline()
    registerServiceWorker()
  }

  /**
   * Registers the worker and observes the whole promise: a rejected
   * registration or a rejecting `ready` is the state the status line reports.
   * updateViaCache: 'none' makes iOS fetch sw.js (and its imports) bypassing
   * the HTTP cache on every update check.
   */
  function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) return
    navigator.serviceWorker
      .register('/sw.js', { scope: '/', updateViaCache: 'none' })
      .then(() => navigator.serviceWorker.ready)
      .then(() => markSwReady())
      .catch((error) => {
        console.error('[sw] registration failed:', error)
        markSwFailed()
      })
  }

  /**
   * Wires the browser signals that can change the status: connectivity, a new
   * service worker taking control and the registration itself. Registering here
   * (not in main.js) is what lets the status line see a rejected registration
   * immediately: it owns the failed state and the retry action.
   */
  function start() {
    window.addEventListener('online', () => {
      updateStatusBar()
      if (!state.swReady && !state.swFailed) armStatusDeadline()
    })
    window.addEventListener('offline', updateStatusBar)
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('controllerchange', updateStatusBar)
      // iOS home-screen PWAs keep the old worker in control until the page is
      // reloaded; after the new worker claims the client the page is stale.
      // Reload once, only when we just got a new controller and the app shell
      // was already rendered (guard against a reload loop).
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (!window.__swReloaded && container.childElementCount > 0) {
          window.__swReloaded = true
          window.location.reload()
        }
      })
      // A reload can meet an existing registration: active means offline-ready,
      // installing/waiting means preparation is genuinely still running.
      navigator.serviceWorker
        .getRegistration?.()
        .then((reg) => {
          if (reg?.active) markSwReady()
          else if (reg?.installing || reg?.waiting) armStatusDeadline()
        })
        .catch(() => {})
      registerServiceWorker()
    }
    // Without an active worker the preparation claim is time-boxed (see
    // checkStatusDeadline) – also when the browser has no service worker at all.
    armStatusDeadline()
  }

  return {
    ensureStatusBar,
    start,
  }
}
