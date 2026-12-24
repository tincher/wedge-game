/**
 * App shell entry point.
 *
 * Owns the mutable state of one app instance, the hash router, the render
 * frame and the bootstrap. The focused parts live next to this file: the
 * settings screen (appConfigScreen.js), the session flow (appSessionFlow.js),
 * voice and speech (appVoice.js), sync (appSync.js), data loading (appData.js),
 * the confirm countdown (appCountdown.js), the error banner
 * (appErrorBanner.js), in-place patches (appInPlaceUpdates.js) and the offline
 * status/service worker (appStatusBar.js).
 */

import { getSession } from '../repos/sessionsRepo.js'
import { updateSettings } from '../repos/settingsRepo.js'
import { getAccount } from '../repos/accountRepo.js'
import { handleBootVerify } from '../auth/bootVerify.js'
import { createMachine, transition, states } from '../state/sessionMachine.js'
import { randomInteger } from '../logic/randomTarget.js'
import { renderSetupView } from './setupView.js'
import { renderSessionView } from './sessionView.js'
import { focusViewHeading } from './configView.js'
import { renderStatsView } from './statsView.js'
import { renderSessionsView } from './sessionsView.js'
import { renderPrivacyView } from './privacyView.js'
import { createRouter } from './router.js'
import { exportSessionCsv } from '../export/csvExportService.js'
import { loadLegalConfig, readCachedLegalConfig } from '../legalConfig.js'
import { VOICE_STATES } from '../voice/voiceStates.js'
import { changeLanguage, i18n, resolveLanguage } from '../i18n/index.js'
import { createStatusBar } from './appStatusBar.js'
import { createErrorBanner } from './appErrorBanner.js'
import { createInPlaceUpdates } from './appInPlaceUpdates.js'
import { createDataStore } from './appData.js'
import { createSyncController } from './appSync.js'
import { createConfirmCountdown } from './appCountdown.js'
import { createVoiceController } from './appVoice.js'
import { createSessionFlow } from './appSessionFlow.js'
import { createConfigScreen } from './appConfigScreen.js'
import { createAccountController, defaultAuthUi } from './appAccount.js'

// Detaches the language listener of a previous initApp call (tests mount the
// app repeatedly; only the newest instance may own the mounted screen).
let detachLanguageListener = null

/** The mutable state of one app instance (nothing here is module-global). */
function createInitialState() {
  return {
    view: 'setup', // 'setup' | 'config' | 'session' | 'stats' | 'sessions' | 'privacy'
    configScreen: 'index', // 'index' | 'clubs' | 'unit' | 'voice' | 'data' | 'sync'
    configBackTarget: 'setup', // 'setup' | 'stats' | 'sessions' – the settings origin
    bagUi: { form: 'closed', editingId: null, confirmDeleteId: null },
    undoClub: null,
    // Deleted shot + its 1-based position while the summary offers "Rückgängig"
    // (in-memory only; a reload drops it, same as the club undo).
    undoShot: null,
    // Last shot saved in the running session, plus its rendered verdict. It
    // stays until the next shot is saved or the session ends, and is gone
    // before the first shot / in the countdown (no #undo-shot there).
    lastSavedShot: null,
    lastShotVerdict: null,
    // Persistent draft store: survives renders and screen changes; cleared only
    // after a successful save (see appConfigScreen.js).
    configDraft: { fields: {}, focus: null },
    machine: createMachine(),
    clubs: [],
    settings: null,
    // Runtime privacy-notice identity (`GET /api/legal-config`, cached in
    // localStorage for offline rendering); empty fields render placeholders.
    legalConfig: {},
    // Multi-user account of this device (at most one): the session token lives
    // in its own IndexedDB store, never in `settings` (see accountRepo).
    account: null,
    authUi: defaultAuthUi(),
    // The auth mode discovered for the server URL that currently stands in the
    // sync form, if that URL is not saved yet (`{ serverUrl, mode }`). Lets the
    // sign-in gate appear while typing without rewriting the stored mode of a
    // different server; the stored mode wins for every other URL.
    discoveredAuthMode: null,
    // The public auth-mode probe of the URL in play while the mode is still
    // unknown (`{ serverUrl, status: 'pending'|'unavailable'|'offline' }`).
    // Drives the neutral credential area ("checking" / "not reachable").
    authProbe: null,
    // Pre-shot card state. It lives here, not in the DOM, so a re-render (an
    // online-status change, a sync error) keeps the selection.
    setup: null,
    // True between the tap on the primary action and the session view; makes a
    // second tap while the target is announced a no-op.
    starting: false,
    sessionShots: [],
    sessions: [],
    historyStats: null,
    error: null,
    syncError: null,
    // Optional action on the danger banner (e.g. the missing-model shortcut to
    // the voice model list). The error text itself stays English.
    errorAction: null,
    // Every new error occurrence gets its own sequence number, so a dismissed
    // banner stays dismissed for that message but a new one appears again.
    errorSeq: 0,
    dismissedError: null,
    // One-shot: the render that mounts a sync failure banner after a manual
    // sync/retry scrolls it into view and focuses it. Automatic syncs never set
    // this, so user focus is not stolen.
    focusSyncErrorBanner: false,
    pendingCount: 0,
    syncTestResult: null,
    syncResult: null,
    syncing: false,
    voiceState: VOICE_STATES.IDLE,
    // Per-model download progress (0–1) keyed by registry key; absent = idle.
    voiceDownloads: {},
    // True while the speech stack is being awaited for a start request; a
    // second request (route re-render, resume) must not start twice.
    voiceStarting: false,
    voiceRecognized: false,
    countdownRemaining: 0,
    // iOS home-screen PWAs often report navigator.serviceWorker.controller
    // === null even while the worker is active and serving requests; the
    // registration itself is the reliable signal there.
    swReady: false,
    // Set when the service-worker registration rejects or never reaches an
    // active/installing/waiting state: the status line stops claiming that
    // offline use is being prepared.
    swFailed: false,
  }
}

/**
 * Creates one app instance, wires its modules and starts it at the route of
 * the current URL.
 *
 * @param {Element} container the app shell element (`#app`)
 */
export async function initApp(container) {
  const state = createInitialState()
  state.legalConfig = readCachedLegalConfig()

  /** Reports a failure as a banner (errors keep the danger surface). */
  function setError(message, action = null) {
    state.error = message
    state.errorAction = action
    state.errorSeq += 1
    console.error(message)
  }

  function setSyncError(message) {
    state.syncError = message
    state.errorSeq += 1
  }

  function clearError() {
    state.error = null
    state.errorAction = null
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

  /** Dismissing a sync failure banner returns focus to its trigger or heading. */
  function focusSyncErrorTrigger() {
    const trigger = container.querySelector?.('#sync-now')
    if (trigger && !trigger.disabled) {
      focusElement(trigger)
      return
    }
    const heading = container.querySelector?.('.sync-view h1')
    if (heading) focusElement(heading)
  }

  /** Runs an action, reports its failure as a banner and re-throws it. */
  async function run(promise) {
    try {
      clearError()
      return await promise
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
      render()
      throw err
    }
  }

  /** Drops the verdict/undo offer of the previous shot (countdown, end, undo). */
  function clearShotFeedback() {
    state.lastSavedShot = null
    state.lastShotVerdict = null
  }

  // Routes are applied strictly in order: a fast back/forward must not be
  // overwritten by a slower earlier data load.
  let routeQueue = Promise.resolve()

  function handleRouteError(error) {
    setError(error instanceof Error ? error.message : String(error))
    render()
  }

  const router = createRouter({
    onRoute: (route, meta) => {
      const applied = routeQueue.then(() => applyRoute(route, meta)).catch(handleRouteError)
      routeQueue = applied
      return applied
    },
  })

  const data = createDataStore({ state, setError })
  const inPlace = createInPlaceUpdates({ state, container, render })
  const statusBar = createStatusBar({ state, container })
  const sync = createSyncController({
    state,
    render,
    setSyncError,
    countPendingRecords: data.countPendingRecords,
    reloadData: data.loadData,
    updateSyncTestResultInPlace: inPlace.updateSyncTestResultInPlace,
    updateSyncStatusInPlace: inPlace.updateSyncStatusInPlace,
    updateAuthSectionInPlace: inPlace.updateAuthSectionInPlace,
  })
  const account = createAccountController({
    state,
    data,
    setError,
    onSignedIn: sync.handleSignedIn,
    updateAuthSectionInPlace: inPlace.updateAuthSectionInPlace,
  })
  const errorBanner = createErrorBanner({
    state,
    onRetrySync: sync.retrySync,
    navigate: (route) => router.navigate(route),
    onSyncErrorDismissed: focusSyncErrorTrigger,
  })
  // The countdown saves the shot through the session flow, which is created
  // below: the callback only runs from a timer, when both parts exist.
  let sessionFlow = null
  const countdown = createConfirmCountdown({
    state,
    updateSessionViewInPlace: inPlace.updateSessionViewInPlace,
    onConfirmTimeout: () => sessionFlow.handleConfirmTimeout(),
  })
  const voice = createVoiceController({
    state,
    render,
    setError,
    updateSessionViewInPlace: inPlace.updateSessionViewInPlace,
    updateSessionVoiceStatusInPlace: inPlace.updateSessionVoiceStatusInPlace,
    updateVoiceStatusInPlace: inPlace.updateVoiceStatusInPlace,
    countdown,
    clearShotFeedback,
  })
  sessionFlow = createSessionFlow({
    state,
    container,
    render,
    run,
    router,
    voice,
    countdown,
    data,
    updateSessionViewInPlace: inPlace.updateSessionViewInPlace,
    clearShotFeedback,
    autoSync: sync.maybeAutoSync,
  })
  const configScreen = createConfigScreen({
    state,
    container,
    render,
    run,
    setError,
    router,
    data,
    voice,
    sync,
    account,
  })

  /**
   * Restores the summary screen from its URL. A deep link carries the session
   * id; without one the in-memory session (just ended/reviewed) is used.
   */
  async function ensureStatsSession(sessionId) {
    const current = state.machine.context.session
    if (sessionId && current?.id === sessionId) return true
    if (!sessionId) {
      if (current) return true
      router.replace({ view: 'setup' })
      return false
    }
    const session = await getSession(sessionId)
    if (!session) {
      router.replace({ view: 'setup' })
      return false
    }
    // Another session's deleted shot must not be restored from this one.
    sessionFlow.clearShotUndo()
    state.machine = createMachine(states.SESSION_ENDED, { session })
    state.sessionShots = await data.loadSessionShots(session)
    return true
  }

  /**
   * Restores a running session from its URL after a reload or a shared deep
   * link. An ended session redirects to its summary (no dead session screen).
   */
  async function ensureLiveSession(sessionId) {
    const current = state.machine.context.session
    if (
      sessionId &&
      current?.id === sessionId &&
      state.machine.state !== states.SESSION_ENDED
    ) {
      return true
    }
    if (!sessionId) {
      router.replace({ view: 'setup' })
      return false
    }
    const session = await getSession(sessionId)
    if (!session) {
      router.replace({ view: 'setup' })
      return false
    }
    if (session.endedAt) {
      router.replace({ view: 'stats', sessionId: session.id })
      return false
    }
    // Keep the session open and restore its shots. The last announced target
    // is not persisted; a reload is no user gesture, so nothing is spoken and
    // the user gets a fresh target from the session range.
    clearShotFeedback()
    state.sessionShots = await data.loadSessionShots(session)
    const targetDistance = randomInteger(session.rangeMin, session.rangeMax)
    state.machine = transition(
      transition(createMachine(), {
        type: 'startSession',
        session,
        targetDistance,
      }),
      { type: 'beginInput' }
    )
    voice.startCaptureIfEnabled()
    return true
  }

  /**
   * Ends what belonged to the screen being left: an unsaved settings draft, the
   * microphone/confirm timer of the session and the summary's undo offer.
   */
  function cleanupLeftView(previousView, nextView) {
    if (previousView === 'config' && nextView !== 'config') {
      // Leaving the settings area dismisses an unsaved draft (not a save) –
      // regardless of whether the move came from a button or browser Back.
      configScreen.dropDraft()
    }
    if (previousView === 'session' && nextView !== 'session') {
      // No microphone or confirm timer may run while the session screen is
      // not visible. A later forward/deep link restarts both.
      countdown.clearConfirmCountdown()
      voice.stopCaptureIfEnabled()
    }
    if (previousView === 'stats' && nextView !== 'stats') {
      // The undo offer belongs to the summary: leaving it ends the window and
      // the shot stays deleted.
      sessionFlow.clearShotUndo()
    }
  }

  /**
   * Loads the data of the target screen and makes it the visible view. Returns
   * false when the screen redirects elsewhere (unknown/ended session), so the
   * caller skips the render of the abandoned screen.
   */
  async function loadView(nextView, route, previousView) {
    if (nextView === 'config') {
      if (previousView !== 'config') {
        // Fallback target for an in-app back on a deep-linked index. The hub
        // and the summary both know their way back to the settings.
        state.configBackTarget =
          previousView === 'stats' || previousView === 'sessions' ? previousView : 'setup'
        state.pendingCount = await data.countPendingRecords()
      }
      state.view = 'config'
      state.configScreen = route.configScreen ?? 'index'
      return true
    }
    if (nextView === 'sessions') {
      await data.loadSessions()
      state.view = 'sessions'
      return true
    }
    if (nextView === 'stats') {
      if (!(await ensureStatsSession(route.sessionId))) return false
      state.view = 'stats'
      return true
    }
    if (nextView === 'privacy') {
      state.view = 'privacy'
      return true
    }
    if (nextView === 'session') {
      if (!(await ensureLiveSession(route.sessionId))) return false
      state.view = 'session'
      // Back/forward can return to a session whose microphone was stopped on
      // the way out; resume hands-free listening (guarded against a running
      // capture, so a fresh session start is not duplicated).
      voice.startCaptureIfEnabled()
      return true
    }
    if (previousView !== 'setup' || !state.setup) {
      await data.loadSetupState()
    }
    state.view = 'setup'
    return true
  }

  /**
   * The only place that derives the visible screen from the URL. Loads the
   * data a screen needs, applies it, then renders. Unknown/ended targets
   * redirect through the router (replace), so history stays truthful.
   */
  async function applyRoute(route, meta = {}) {
    const previousView = state.view
    const nextView = route.view ?? 'setup'

    cleanupLeftView(previousView, nextView)
    if (!(await loadView(nextView, route, previousView))) return

    render()
    if (!meta.initial) focusViewHeading(container)
  }

  function openNewSessionSetup() {
    state.machine = createMachine()
    state.sessionShots = []
    return router.navigate({ view: 'setup' })
  }

  function handleBeginInput() {
    state.machine = transition(state.machine, { type: 'beginInput' })
    voice.startCaptureIfEnabled()
    render()
  }

  function handleInputValue(value) {
    // Stop a possibly running countdown immediately; the new one starts
    // after the announcement finished (see startCountdownAfterAnnouncement).
    countdown.clearConfirmCountdown()
    // The verdict belongs to the previous shot only until the next one
    // starts; the countdown never shows it.
    clearShotFeedback()
    state.machine = transition(state.machine, { type: 'inputValue', value })
    state.voiceRecognized = false
    render()
    void countdown.startCountdownAfterAnnouncement(() => voice.announceValueMuted(value))
  }

  function handleCorrectShot() {
    countdown.clearConfirmCountdown()
    state.machine = transition(state.machine, { type: 'correctShot' })
    state.voiceRecognized = false
    // The capture may have died while the previous value was announced
    // (iOS kills the recorder when TTS takes over the audio session) –
    // restart listening so the corrected value can be spoken again.
    voice.startCaptureIfEnabled()
    render()
  }

  function mountStats() {
    container.appendChild(
      renderStatsView({
        session: state.machine.context.session,
        shots: state.sessionShots,
        settings: state.settings,
        onNewSession: openNewSessionSetup,
        onConfig: () => configScreen.openIndex(),
        // The router stack knows the origin: the sessions list when the
        // summary was opened from there, the setup after a session end or on
        // a deep link (replace, no extra history entry).
        onBack: () => {
          void router.back({ view: 'setup' })
        },
        onUpdateShot: sessionFlow.handleUpdateShot,
        onDeleteShot: sessionFlow.handleDeleteShotFromStats,
        onUndoDelete: sessionFlow.handleUndoDeleteShot,
        undoShot: state.undoShot,
        onExportCsv: (sessionId) => run(exportSessionCsv(sessionId)),
      })
    )
  }

  function mountPrivacy() {
    container.appendChild(
      renderPrivacyView({
        legalConfig: state.legalConfig,
        onBack: () => {
          void router.back({ view: 'setup' })
        },
      })
    )
  }

  function mountSessions() {
    container.appendChild(
      renderSessionsView({
        sessions: state.sessions,
        settings: state.settings,
        historyStats: state.historyStats,
        hasClubs: state.clubs.length > 0,
        onOpenSession: (session) => {
          // Only `endedAt` rows reach this callback (see sessionsView).
          return sessionFlow.handleOpenSessionReview(session)
        },
        onResumeSession: (session) => {
          // An open session continues where it stopped; it must never become
          // a summary or set SESSION_ENDED. ensureLiveSession restores the
          // shots, the numpad and the voice input.
          return router.navigate({ view: 'session', sessionId: session.id })
        },
        onNewSession: openNewSessionSetup,
        onCreateClub: () => configScreen.navigate('clubs'),
        onOpenConfig: () => configScreen.openIndex(),
        onBack: () => {
          void router.back({ view: 'setup' })
        },
      })
    )
  }

  function mountSetup() {
    container.appendChild(
      renderSetupView({
        setup: state.setup,
        clubs: state.clubs,
        settings: state.settings,
        starting: state.starting,
        onSetupChange: (next) => {
          state.setup = next
        },
        onStartSession: sessionFlow.handleStartSession,
        onCreateClub: () => configScreen.navigate('clubs'),
        onOpenConfig: () => configScreen.openIndex(),
        onOpenSessions: () => router.navigate({ view: 'sessions' }),
      })
    )
  }

  function mountSession() {
    container.appendChild(
      renderSessionView({
        machine: state.machine,
        settings: state.settings,
        sessionShots: state.sessionShots,
        voiceState: state.voiceState,
        voiceEnabled: Boolean(state.settings?.voiceEnabled),
        countdownRemaining: state.countdownRemaining,
        lastSavedShot: state.lastSavedShot,
        lastShotVerdict: state.lastShotVerdict,
        onBeginInput: handleBeginInput,
        onInputValue: handleInputValue,
        onConfirmShot: sessionFlow.handleConfirmShot,
        onCorrectShot: handleCorrectShot,
        onEndSession: sessionFlow.handleEndSession,
        onUndoShot: sessionFlow.handleUndoShot,
      })
    )
  }

  /** Dispatches to the mount helper of the current view. */
  function mountView() {
    if (state.view === 'config') {
      configScreen.mount()
      return
    }
    if (state.view === 'stats') {
      mountStats()
      return
    }
    if (state.view === 'sessions') {
      mountSessions()
      return
    }
    if (state.view === 'privacy') {
      mountPrivacy()
      return
    }
    if (state.view === 'setup' || state.machine.state === states.SETUP) {
      mountSetup()
      return
    }
    // The session view handles announcing / awaiting-result /
    // confirming-countdown / confirming / session-ended.
    mountSession()
  }

  /** Builds the visible screen for `state.view` and mounts it in the container. */
  function render(options = {}) {
    const { skipDraftCapture = false } = options
    // A render rebuilds the settings screen from the *stored* settings. While
    // the user is typing (a server URL before a connection test, a club draft)
    // any async render – an auto sync finishing in the background, an error –
    // would revert the fields and drop the focus. The persistent draft store
    // keeps a harmless render possible: captured before, restored after.
    if (state.view === 'config' && !skipDraftCapture) {
      configScreen.captureLiveDraft()
    }

    container.innerHTML = ''
    // The session view is the one screen that owns the viewport height: the
    // primary action stays above the fold while only the numpad region
    // scrolls (see .app-session in style.css).
    container.classList?.toggle?.('app-session', state.view === 'session')
    container.appendChild(statusBar.ensureStatusBar())

    const focusSyncBanner = Boolean(state.focusSyncErrorBanner)
    state.focusSyncErrorBanner = false
    const banner = errorBanner.renderErrorBanner()
    if (banner) container.appendChild(banner)

    mountView()
    if (
      focusSyncBanner &&
      banner &&
      typeof banner.className === 'string' &&
      banner.className.includes('error-banner-sync')
    ) {
      banner.scrollIntoView?.({ block: 'center' })
      focusElement(banner)
    }
  }

  // The privacy-notice identity is runtime configuration: cached values are
  // already in state for the first render (offline works), and a boot refresh
  // updates the cache and re-renders the notice if it is currently open.
  // Fire-and-forget so a missing/slow endpoint never blocks the local app.
  void loadLegalConfig()
    .then((legalConfig) => {
      if (JSON.stringify(legalConfig) === JSON.stringify(state.legalConfig)) return
      state.legalConfig = legalConfig
      if (state.view === 'privacy') render()
    })
    .catch(() => {})

  // Connectivity, a new service worker and the registration itself decide the
  // offline status line (see appStatusBar.js).
  statusBar.start()

  await data.loadData()
  // Resolve the UI language before the first render: an explicit stored choice
  // wins; otherwise browser detection applies once and is persisted, so an
  // existing installation switches to the browser language exactly once.
  const resolvedLanguage = resolveLanguage({
    stored: state.settings?.language,
    navigatorLanguage: globalThis.navigator?.language,
  })
  if (!state.settings?.language) {
    await updateSettings({ language: resolvedLanguage })
    state.settings = { ...state.settings, language: resolvedLanguage }
  }
  await changeLanguage(resolvedLanguage)
  // Registered only now: the initial resolution must not render ahead of the
  // router. Every later switch re-renders the mounted screen (design: the
  // views are declarative, a re-render is the established mechanism).
  if (detachLanguageListener) detachLanguageListener()
  const renderOnLanguageChange = () => render()
  i18n.on('languageChanged', renderOnLanguageChange)
  detachLanguageListener = () => i18n.off('languageChanged', renderOnLanguageChange)
  // Auto-close orphaned sessions before the first route is applied, so a
  // deep link to a stale live session redirects to its summary. Failures are
  // reported but never keep the app from starting.
  await data.closeStaleSessionsSafely()
  state.pendingCount = await data.countPendingRecords()
  state.account = await getAccount()
  // The email of the account this device last signed in to prefills the sign-in
  // field: passkey sign-in narrows the offered credentials to that account (see
  // appAccount.js and repos/settingsRepo.js `lastAccountEmail`).
  state.authUi = {
    ...defaultAuthUi(),
    email: state.settings?.lastAccountEmail ?? '',
  }
  // A magic-link `#verify=<code>` fragment is handled here, before the hash
  // router canonicalizes it away: the code is verified exactly once and
  // stripped from the URL (see auth/bootVerify.js). Apart from the
  // fire-and-forget privacy-config refresh above, this is the only network
  // call at boot, and only when the URL actually carries a code.
  const bootAuth = await handleBootVerify({ settings: state.settings })
  if (bootAuth?.account) {
    state.account = bootAuth.account
    state.authUi = defaultAuthUi()
  } else if (bootAuth?.error) {
    setError(bootAuth.error)
  }
  // The auth mode is public, so it is discovered without a secret and without a
  // connection test as soon as sync is configured: a `multi` server must show
  // its sign-in gate on the first visit to the sync screen, never the shared
  // secret field. Fire-and-forget and online-only – a plain start without a
  // configured server (or offline) stays fully local and never waits on it.
  void sync.discoverStoredServerAuthMode()
  // The URL decides the first screen (reload/deep link), not a hard-coded
  // setup render. applyRoute loads whatever data that screen needs.
  await router.start()
  // The link was followed to sign in, so land on the account's sync settings
  // (the place the sign-in was requested from).
  if (bootAuth?.account) {
    await router.replace({ view: 'config', configScreen: 'sync' })
  }

  // Auto-sync on app open (only when sync is enabled, the device is online
  // and pending records exist). Fire-and-forget: the app stays usable. A
  // magic-link sign-in is the one explicit case that restores first (pull,
  // then the pending push) – a plain start never pulls.
  if (bootAuth?.account) {
    void sync.handleSignedIn()
  } else {
    void sync.maybeAutoSync()
  }

  // With voice disabled nothing is imported at all; the model archive is only
  // fetched for an explicitly enabled voice.
  if (state.settings?.voiceEnabled) voice.warmUp()
}
