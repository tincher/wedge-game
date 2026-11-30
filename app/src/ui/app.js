import { getAllClubs, createClub, updateClub, deleteClub, restoreClub } from '../repos/clubsRepo.js'
import { getSettings, updateSettings } from '../repos/settingsRepo.js'
import { createSession, endSession, getAllSessions, getSession, closeStaleSessions } from '../repos/sessionsRepo.js'
import { createShot, deleteShot, getShot, getShotsBySession, getAllShots, updateShot, restoreShot } from '../repos/shotsRepo.js'
import { createMachine, transition, states } from '../state/sessionMachine.js'
import { randomInteger } from '../logic/randomTarget.js'
import { convert } from '../logic/units.js'
import { computeStats, isWithinTolerance } from '../logic/stats.js'
import { computeHistoryStats, computeSessionResult } from '../logic/historyStats.js'
import { renderSetupView, resolveSetupDefaults } from './setupView.js'
import { renderSessionView, formatCountdownText } from './sessionView.js'
import {
  renderConfigView,
  getVoiceStatusText,
  voiceModelStatusText,
  getSyncTestResultText,
  getSyncStatusText,
  hasSyncDraft,
  refreshSwitchStates,
  focusViewHeading,
  focusClubRow,
} from './configView.js'
import { captureConfigDraft, restoreConfigDraft } from './configDraft.js'
import {
  persistDraftOnInput,
  readDraft,
  clearDraft,
  clearDraftFields as clearPersistedDraftFields,
} from './settingsDraftStorage.js'
import { renderStatsView } from './statsView.js'
import { renderSessionsView } from './sessionsView.js'
import { createRouter } from './router.js'
import { isPending, syncNow, testConnection } from '../sync/syncService.js'
import { runRetentionCleanup } from '../sync/retention.js'
import { exportSessionCsv, exportAllSessionsCsv } from '../export/csvExportService.js'
import { exportServerCsv } from '../export/serverCsvExportService.js'
import { VOICE_STATES, getVoiceStateLabel, getVoiceModel, selectVoiceModelKey } from '../voice/voiceStates.js'
import {
  loadVoiceRuntime,
  startCapture,
  stopCapture,
  isCaptureActive,
} from '../voice/voiceRuntime.js'
import { getAsrStatus, downloadVoiceModel, deleteVoiceModel, isVoiceModelCached } from '../voice/asr.js'
import { changeLanguage, i18n, resolveLanguage, t } from '../i18n/index.js'
import { speechTag } from '../i18n/speech.js'

const CONFIRM_DELAY_MS = 3000
// sessionStorage scope of the settings draft (see settingsDraftStorage.js).
const SETTINGS_DRAFT_SCOPE = 'settings'
// iOS sometimes never fires utterance onend/onerror (e.g. when the audio
// session is taken over by the microphone). Without a fallback, isSpeaking
// would stay true forever and all further voice results would be dropped.
// The watchdog therefore only finishes the utterance when speechSynthesis
// reports it is no longer speaking – a long number ("hundertzwölf yards")
// takes longer than one interval, so the watchdog re-arms instead of cutting
// the announcement off mid-sentence (which would restart the mic while TTS
// is still playing and get the recorder killed by iOS).
const SPEAK_WATCHDOG_MS = 3500
// Absolute fallback in case iOS never fires onend/onerror AND never clears
// `speechSynthesis.speaking` – after this the utterance is considered done
// no matter what.
const SPEAK_HARD_CAP_MS = 15000
// Undo window for a deleted club (in-memory only; a reload drops it).
const UNDO_WINDOW_MS = 5000
// "Wird vorbereitet …" may not last forever: without an active, installing or
// waiting service worker after this deadline the status line reports that the
// offline setup failed (see checkStatusDeadline). It is longer than the boot
// wait and still terminal on screen.
const STATUS_PENDING_TIMEOUT_MS = 15000
// Maps a settings key to the field id whose draft is cleared after a successful
// save. Drafts are never cleared on render or screen change – only on save.
const SETTING_FIELD_IDS = {
  unit: 'settings-unit',
  language: 'settings-language',
  thresholdMode: 'settings-threshold-mode',
  threshold: 'settings-threshold',
  voiceEnabled: 'settings-voice-enabled',
  serverUrl: 'settings-server',
  syncEnabled: 'settings-sync-enabled',
  syncSecret: 'settings-sync-secret',
  storageMode: 'settings-storage-mode',
  retentionDays: 'settings-retention-days',
}
const CLUB_DRAFT_IDS = ['club-name', 'club-min', 'club-max', 'club-id']

// Detaches the language listener of a previous initApp call (tests mount the
// app repeatedly; only the newest instance may own the mounted screen).
let detachLanguageListener = null

export async function initApp(container) {
  const state = {
    view: 'setup', // 'setup' | 'config' | 'session' | 'stats' | 'sessions'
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
    // after a successful save. configDraft.js stays unchanged.
    configDraft: { fields: {}, focus: null },
    machine: createMachine(),
    clubs: [],
    settings: null,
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
    // Every new error occurrence gets its own sequence number, so a dismissed
    // banner stays dismissed for that message but a new one appears again.
    errorSeq: 0,
    dismissedError: null,
    pendingCount: 0,
    syncTestResult: null,
    syncResult: null,
    syncing: false,
    voiceState: VOICE_STATES.IDLE,
    // Per-model download progress (0–1) keyed by registry key; absent = idle.
    voiceDownloads: {},
    // Optional action on the danger banner (e.g. the missing-model shortcut to
    // the voice model list). The error text itself stays English.
    errorAction: null,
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

  let confirmTimer = null
  let countdownInterval = null
  let undoTimer = null
  let shotUndoTimer = null
  let isSpeaking = false
  let speakWatchdog = null
  let speakHardCap = null
  // The status bar is created once and re-attached on every render, so a
  // screen change never rebuilds (and re-announces) the live region.
  let statusRefs = null
  let statusDeadline = null
  // The currently mounted error banner and the message occurrence it shows.
  let bannerRefs = null
  // Generation counter so only the latest announcement starts the confirm
  // countdown (a newer input while an announcement is still playing wins).
  let announceGeneration = 0
  // Single shared AudioContext for feedback tones. Creating a new context per
  // shot leaks contexts (iOS kills/suspends them after a few) and contexts
  // created outside a user gesture start suspended, i.e. silent.
  let feedbackAudioContext = null

  // A full reload is a navigation: render() never runs, so the in-memory draft
  // cannot survive it. The sessionStorage mirror (settingsDraftStorage.js) is
  // written debounced on every settings edit. Seed its payload into the
  // persistent in-memory store so every sub-screen restores its own fields -
  // after a reload the index is built first and holds none of them.
  const reloadDraft = readDraft(SETTINGS_DRAFT_SCOPE)
  if (reloadDraft) {
    for (const [id, value] of Object.entries(reloadDraft)) {
      state.configDraft.fields[id] =
        typeof value === 'boolean' ? { id, checked: value } : { id, value }
    }
  }

  // Mirror settings edits into sessionStorage (debounced, plus a pagehide
  // flush) so a navigation does not lose the draft. One listener on the
  // container covers every render of every settings sub-screen.
  const configDraftPersistence = persistDraftOnInput(SETTINGS_DRAFT_SCOPE, container, {
    isActive: () => state.view === 'config',
  })

  /**
   * Leaving the settings area dismisses the draft (it is not a save): the
   * mirror and the in-memory store are dropped, so a later visit shows the
   * stored settings again. Back from a sub-screen to the index keeps it.
   */
  function dropConfigDraft() {
    configDraftPersistence.cancel()
    clearDraft(SETTINGS_DRAFT_SCOPE)
    state.configDraft = { fields: {}, focus: null }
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

  /** Shots of a session, enriched with the session's club (older shots lack it). */
  async function loadSessionShots(session) {
    const shots = await getShotsBySession(session.id)
    return shots.map((shot) => ({
      clubId: session.clubId,
      clubName: session.clubName,
      ...shot,
    }))
  }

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
    clearShotUndo()
    state.machine = createMachine(states.SESSION_ENDED, { session })
    state.sessionShots = await loadSessionShots(session)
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
    state.sessionShots = await loadSessionShots(session)
    const targetDistance = randomInteger(session.rangeMin, session.rangeMax)
    state.machine = transition(
      transition(createMachine(), {
        type: 'startSession',
        session,
        targetDistance,
      }),
      { type: 'beginInput' }
    )
    startVoiceCaptureIfEnabled()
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

    if (previousView === 'config' && nextView !== 'config') {
      // Leaving the settings area dismisses an unsaved draft (not a save) –
      // regardless of whether the move came from a button or browser Back.
      dropConfigDraft()
    }
    if (previousView === 'session' && nextView !== 'session') {
      // No microphone or confirm timer may run while the session screen is
      // not visible. A later forward/deep link restarts both.
      clearConfirmCountdown()
      stopVoiceCaptureIfEnabled()
    }
    if (previousView === 'stats' && nextView !== 'stats') {
      // The undo offer belongs to the summary: leaving it ends the window and
      // the shot stays deleted.
      clearShotUndo()
    }

    if (nextView === 'config') {
      if (previousView !== 'config') {
        // Fallback target for an in-app back on a deep-linked index. The hub
        // and the summary both know their way back to the settings.
        state.configBackTarget =
          previousView === 'stats' || previousView === 'sessions' ? previousView : 'setup'
        state.pendingCount = await countPendingRecords()
      }
      state.view = 'config'
      state.configScreen = route.configScreen ?? 'index'
    } else if (nextView === 'sessions') {
      await loadSessions()
      state.view = 'sessions'
    } else if (nextView === 'stats') {
      if (!(await ensureStatsSession(route.sessionId))) return
      state.view = 'stats'
    } else if (nextView === 'session') {
      if (!(await ensureLiveSession(route.sessionId))) return
      state.view = 'session'
      // Back/forward can return to a session whose microphone was stopped on
      // the way out; resume hands-free listening (guarded against a running
      // capture, so a fresh session start is not duplicated).
      startVoiceCaptureIfEnabled()
    } else {
      if (previousView !== 'setup' || !state.setup) {
        await loadSetupState()
      }
      state.view = 'setup'
    }

    render()
    if (!meta.initial) focusViewHeading(container)
  }

  async function loadData() {
    const [clubs, settings] = await Promise.all([getAllClubs(), getSettings()])
    state.clubs = clubs
    state.settings = settings
  }

  /**
   * Defaults of the pre-shot card: the last completed session wins, then the
   * club of the most recent session, then the first club (see setupView).
   * Loaded whenever the setup is entered, so a newly created club or a
   * just-ended session is reflected; a plain re-render of the same screen keeps
   * the user's edits (the model lives in `state.setup`).
   */
  async function loadSetupState() {
    const sessions = await getAllSessions()
    const newestFirst = [...sessions].sort((a, b) =>
      String(b.startedAt ?? '').localeCompare(String(a.startedAt ?? ''))
    )
    // "Letzte Session" means the last session with an end; no other product
    // definition (docs/setup-critique-roadmap.md §1).
    const lastSession = newestFirst.find((session) => session?.endedAt) ?? null
    const lastUsedClubId = newestFirst.find((session) => session?.clubId)?.clubId ?? null
    state.setup = resolveSetupDefaults({
      clubs: state.clubs,
      settings: state.settings,
      lastSession,
      lastClubId: lastUsedClubId,
    })
  }

  /**
   * Closes open sessions whose last activity is older than 24 hours (see
   * logic/staleSessions.js). Runs at app start and before every load of the
   * history hub, idempotent. Housekeeping must never block the app: a failure
   * is handled like a load error and the sessions simply stay open.
   */
  async function closeStaleSessionsSafely() {
    try {
      await closeStaleSessions()
    } catch (error) {
      setError(error instanceof Error ? error.message : String(error))
    }
  }

  async function loadSessions() {
    // A long-running tab may still show a session that became stale while it
    // was open – close before reading, not only at app start.
    await closeStaleSessionsSafely()
    const [sessions, allShots] = await Promise.all([getAllSessions(), getAllShots()])
    const shotCountBySession = new Map()
    for (const shot of allShots) {
      shotCountBySession.set(shot.sessionId, (shotCountBySession.get(shot.sessionId) ?? 0) + 1)
    }
    const displayUnit = state.settings?.unit ?? 'yd'
    // Newest first. A row carries its own result (`X von Y in Schwelle`, legacy
    // or empty) so opening a summary is no longer needed to compare sessions;
    // running rows stay without a result and are marked live by the view.
    state.sessions = sessions
      .map((session) => ({
        ...session,
        shotCount: shotCountBySession.get(session.id) ?? 0,
        result: session.endedAt ? computeSessionResult(session, allShots, displayUnit) : null,
      }))
      .sort((a, b) => (b.startedAt ?? '').localeCompare(a.startedAt ?? ''))
    // The KPI row is computed from the same rows, so every visit (including the
    // return from a shot correction) shows the current database state.
    state.historyStats = computeHistoryStats(sessions, allShots, displayUnit)
  }

  async function refreshSessionShots() {
    if (state.machine.context.session) {
      const shots = await getShotsBySession(state.machine.context.session.id)
      // Shots created before clubName was stored get the name from the session,
      // so the stats view never renders "undefined".
      const { clubId, clubName } = state.machine.context.session
      state.sessionShots = shots.map((shot) => ({
        clubId: clubId,
        clubName: clubName,
        ...shot,
      }))
    } else {
      state.sessionShots = []
    }
  }

  async function countPendingRecords() {
    const [clubs, sessions, shots] = await Promise.all([
      getAllClubs(),
      getAllSessions(),
      getAllShots(),
    ])
    return (
      clubs.filter(isPending).length +
      sessions.filter(isPending).length +
      shots.filter(isPending).length
    )
  }

  async function openConfig() {
    await router.navigate({ view: 'config', configScreen: 'index' })
  }

  function navigateConfig(screen) {
    return router.navigate({ view: 'config', configScreen: screen })
  }

  function backFromConfig() {
    if (state.configScreen === 'index') {
      // Returns to the screen the settings were opened from; the draft is
      // dropped by applyRoute when the config area is left.
      return router.back({ view: state.configBackTarget })
    }
    return router.back({ view: 'config', configScreen: 'index' })
  }

  function clearDraftFields(ids) {
    for (const id of ids) delete state.configDraft.fields[id]
  }

  /**
   * A successful save (autosave or explicit) drops exactly the fields it
   * persisted - the in-memory store and the sessionStorage mirror, so a reload
   * cannot resurrect an older value. Drafts of other groups survive.
   */
  function clearSettingsDraft(ids) {
    clearDraftFields(ids)
    // Cancel the debounce first: a pending write would re-add the saved value.
    configDraftPersistence.cancel()
    clearPersistedDraftFields(SETTINGS_DRAFT_SCOPE, ids)
  }

  function clearDraftFieldsForSettings(updates) {
    clearSettingsDraft(
      Object.keys(updates).map((key) => SETTING_FIELD_IDS[key]).filter(Boolean)
    )
  }

  function handleBagUiChange(partial) {
    state.bagUi = { ...state.bagUi, ...partial }
  }

  function handleClubDraftChange({ name, min, max }) {
    state.configDraft.fields['club-name'] = { id: 'club-name', value: name }
    state.configDraft.fields['club-min'] = { id: 'club-min', value: min }
    state.configDraft.fields['club-max'] = { id: 'club-max', value: max }
  }

  async function handleTestSyncConnection({ serverUrl, syncSecret }) {
    state.syncTestResult = { ok: null, message: t('sync.testing') }
    // Patch the result line in place instead of re-rendering: a full render
    // rebuilt the settings form from the stored settings, which reverted a
    // server URL the user had just typed and dropped the focus – after a
    // failing test (e.g. a typo) the user had to re-enter everything.
    updateSyncTestResultInPlace()
    try {
      await testConnection({ serverUrl, syncSecret })
      state.syncTestResult = { ok: true, message: t('sync.serverReachable') }
      // A successful connection test is a successful server contact – the
      // retention rules may now run (they are still gated by "minimal-local").
      if (state.settings?.syncEnabled) {
        await runRetentionCleanup({ settings: state.settings })
      }
    } catch (error) {
      state.syncTestResult = { ok: false, message: error.message }
    }
    state.pendingCount = await countPendingRecords()
    updateSyncTestResultInPlace()
    updateSyncStatusInPlace()
  }

  async function runSyncTrigger() {
    if (state.syncing) return
    if (!navigator.onLine) {
      state.syncResult = { status: 'offline', message: t('errors.sync.offline') }
      if (state.view === 'config') render()
      return
    }

    state.syncing = true
    state.syncResult = null
    state.syncError = null
    // A fresh attempt is a fresh occurrence: an earlier dismissal must not
    // swallow its result.
    state.dismissedError = null
    if (state.view === 'config') render()

    try {
      const result = await syncNow()
      state.syncResult = result
      if (result.status === 'error') {
        setSyncError(result.message)
      } else {
        state.syncError = null
        state.dismissedError = null
      }
    } catch (error) {
      setSyncError(error instanceof Error ? error.message : String(error))
    } finally {
      state.syncing = false
      state.settings = await getSettings()
      state.pendingCount = await countPendingRecords()
      // Render regardless of the current view so a sync error becomes a
      // visible banner (e.g. right after a session ended in the stats view).
      render()
    }
  }

  /**
   * Auto triggers (app open, session end) only run when sync is enabled,
   * the device is online and pending records exist. The manual button calls
   * with `force: true` and always contacts the server (also for an empty batch,
   * which is the successful contact the retention cleanup needs).
   */
  async function maybeAutoSync({ force = false } = {}) {
    if (!state.settings?.syncEnabled) {
      if (force) {
        state.syncResult = { status: 'disabled', message: t('sync.disabled') }
        if (state.view === 'config') render()
      }
      return
    }
    if (!navigator.onLine) {
      if (force) {
        state.syncResult = { status: 'offline', message: t('errors.sync.offline') }
        if (state.view === 'config') render()
      }
      return
    }
    if (!force) {
      const pending = await countPendingRecords()
      state.pendingCount = pending
      if (pending === 0) {
        if (state.view === 'config') render()
        return
      }
    }
    await runSyncTrigger()
  }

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

  /**
   * The visible status is a statement about the app, never about its
   * initialization. The failed state only exists online – offline already has
   * its own honest sentence.
   */
  function getStatusInfo() {
    const online = navigator.onLine
    const swActive = state.swReady || Boolean(navigator.serviceWorker?.controller)
    if (!online) {
      return { className: 'status-bar offline', text: t('status.offline') }
    }
    if (swActive) {
      return { className: 'status-bar ready', text: t('status.ready') }
    }
    if (state.swFailed) {
      return {
        className: 'status-bar failed',
        text: t('errors.offline.setupFailed'),
        hint: t('errors.offline.setupHint'),
        retry: t('status.retry'),
      }
    }
    return { className: 'status-bar pending', text: t('status.preparing') }
  }

  /** Writes text only when it actually changes (no needless live-region churn). */
  function setNodeText(node, value) {
    if (node.textContent !== value) node.textContent = value
  }

  /**
   * Builds the status node exactly once. The text, the hint and the retry
   * action are held by reference: patching in place is what keeps the live
   * region stable across renders and screen changes.
   */
  function createStatusBar() {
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

    setNodeText(statusRefs.retry, info.retry ?? t('status.retry'))
    if (statusRefs.retry.hidden !== !info.retry) statusRefs.retry.hidden = !info.retry
  }

  function ensureStatusBar() {
    if (!statusRefs) statusRefs = createStatusBar()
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
   * Banners are patched in place: a render with the same message keeps the
   * existing node (no second `role="alert"`), a new occurrence inserts one.
   * Severity follows the kind: a pure sync failure keeps the data locally and
   * is a calm hint (neutral surface, amber accent); data/load errors keep the
   * danger surface.
   */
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
      if (!state.errorAction) {
        root.textContent = message
        bannerRefs = { root, seq, kind }
        return root
      }
      // A danger error may offer one way out (missing speech model → voice
      // model list). The message stays English; the action is localized.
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
        if (route) router.navigate(route)
      })
      actions.appendChild(action)
      root.appendChild(text)
      root.appendChild(actions)
      bannerRefs = { root, seq, kind }
      return root
    }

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
      retry.addEventListener('click', handleRetrySync)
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

  function handleRetrySync() {
    state.dismissedError = null
    void maybeAutoSync({ force: true })
  }

  /**
   * Updates the settings view in place while the voice model downloads.
   *
   * The download reports progress for every network chunk (see asr.js). A full
   * render on each chunk rebuilt the whole settings form, which dropped the
   * focus and discarded whatever the user was editing in the unrelated
   * settings – the settings looked frozen for the duration of the download.
   * Only the download-related status line changes now.
   *
   * `#voice-status` is always rendered by configView; when it is missing the
   * settings view is simply not on screen (or already being replaced), so
   * there is nothing to patch. Never re-render from here.
   */
  function updateVoiceStatusInPlace() {
    const statusEl = container.querySelector?.('#voice-status')
    if (!statusEl) return
    const status = getAsrStatus()
    statusEl.textContent = getVoiceStatusText(status, state.settings)
    statusEl.classList.toggle('error', status?.state === VOICE_STATES.ERROR)
  }

  /**
   * Updates the connection-test result line in place. Rendering the whole
   * settings view on a test result rebuilt the URL input from the stored
   * settings: a failed test reverted the typed URL and lost the focus, so a
   * typo could not be fixed and retried.
   *
   * `#sync-test-result` is always part of the sync settings (see configView),
   * so a missing node only means the view is not on screen – nothing to patch,
   * and no full render as a fallback (that fallback reverted the draft on the
   * device).
   */
  function updateSyncTestResultInPlace() {
    const testEl = container.querySelector?.('#sync-test-result')
    if (!testEl) return
    testEl.textContent = getSyncTestResultText(state.syncTestResult)
    testEl.classList.toggle('error', state.syncTestResult?.ok === false)
    testEl.classList.toggle('success', Boolean(state.syncTestResult?.ok))
  }

  /**
   * Updates the sync status line (pending count / last sync) in place for the
   * same reason as the connection-test result above. `#sync-status` is always
   * rendered by configView, so a missing node is not a reason to re-render.
   */
  function updateSyncStatusInPlace() {
    const statusEl = container.querySelector?.('#sync-status')
    if (!statusEl) return
    statusEl.textContent = getSyncStatusText({
      pendingCount: state.pendingCount,
      settings: state.settings,
      syncResult: state.syncResult,
    })
    statusEl.classList.toggle('error', state.syncResult?.status === 'error')
  }

  /**
   * Updates the running session view in place. The recognized/corrected value,
   * the countdown line, the shot counter and the voice status are all plain
   * text; rebuilding the view for them replaced the "Bestätigen" and
   * "Korrigieren" button nodes, which made their colour flicker on iOS. Only
   * a state change (different view structure) needs a full render.
   */
  function updateSessionViewInPlace() {
    const view = container.querySelector?.('.session-view')
    if (!view || view.dataset.state !== state.machine.state) {
      if (state.view === 'session') render()
      return
    }
    const valueEl = view.querySelector('.confirm-value-number')
    if (valueEl) {
      const text = String(state.machine.context.inputValue ?? '')
      if (valueEl.textContent !== text) valueEl.textContent = text
    }
    const countdownEl = view.querySelector('#confirm-countdown')
    if (countdownEl) {
      const text = formatCountdownText(state.countdownRemaining)
      if (countdownEl.textContent !== text) countdownEl.textContent = text
    }
    const metas = view.querySelectorAll('.session-meta')
    if (metas[1]) {
      const text = t('session.shotCount', { count: state.sessionShots.length })
      if (metas[1].textContent !== text) metas[1].textContent = text
    }
    const voiceEl = view.querySelector('.voice-status')
    if (voiceEl) {
      const voiceText = getVoiceStateLabel(state.voiceState) || t('voiceState.ready')
      const textEl = voiceEl.querySelector('.voice-status-text') ?? voiceEl
      if (textEl.textContent !== voiceText) textEl.textContent = voiceText
      voiceEl.classList.toggle('is-listening', state.voiceState === VOICE_STATES.LISTENING)
      voiceEl.classList.toggle('error', state.voiceState === VOICE_STATES.ERROR)
    }
  }

  /** Settings as the UI should see them (E2E model mock overrides the list). */
  function settingsForUi() {
    if (Array.isArray(loadedVoiceModelKeys()) && typeof window !== 'undefined' && window.__E2E_VOICE_MOCK__) {
      return { ...state.settings, voiceModels: loadedVoiceModelKeys() }
    }
    return state.settings
  }

  function render(options = {}) {
    const { skipDraftCapture = false } = options
    // A render rebuilds the settings screen from the *stored* settings. While
    // the user is typing (a server URL before a connection test, a club draft)
    // any async render – an auto sync finishing in the background, an error –
    // would revert the fields and drop the focus. Capture the live draft into
    // the persistent store first and re-apply it after the screen is built, so
    // every render path is harmless to what the user has typed. The store also
    // survives screen changes; it is cleared only after a successful save.
    if (state.view === 'config' && !skipDraftCapture) {
      // A screen change removes the current fields right after this, and its
      // debounced mirror write may still be pending. Flush now so the values of
      // the screen being left survive a navigation or reload. Screens without
      // fields (index, Daten) have nothing to preserve and must not write an
      // empty payload.
      const mountedConfig = container.querySelector?.('.config-view')
      if (mountedConfig?.querySelector?.('input, select, textarea')) {
        configDraftPersistence.flush()
      }
      const live = captureConfigDraft(container)
      if (live) {
        for (const field of live.fields) state.configDraft.fields[field.id] = field
        if (live.focus) state.configDraft.focus = live.focus
      }
    }

    container.innerHTML = ''
    // The session view is the one screen that owns the viewport height: the
    // primary action stays above the fold while only the numpad region
    // scrolls (see .app-session in style.css).
    container.classList?.toggle?.('app-session', state.view === 'session')
    container.appendChild(ensureStatusBar())

    const banner = renderErrorBanner()
    if (banner) container.appendChild(banner)

    if (state.view === 'config') {
      container.appendChild(
        renderConfigView({
          screen: state.configScreen,
          clubs: state.clubs,
          settings: settingsForUi(),
          voiceStatus: getAsrStatus(),
          voiceDownloads: state.voiceDownloads,
          pendingCount: state.pendingCount,
          syncTestResult: state.syncTestResult,
          syncResult: state.syncResult,
          syncing: state.syncing,
          bagUi: state.bagUi,
          undoClub: state.undoClub,
          // The index reports the stored truth; "unsaved" only adds a marker
          // for a draft that actually differs (see hasSyncDraft).
          unsavedDrafts: {
            sync: hasSyncDraft(state.settings, state.configDraft.fields),
          },
          onSaveClub: handleSaveClub,
          onDeleteClub: handleDeleteClub,
          onUndoDelete: handleUndoDelete,
          onUpdateSettings: handleUpdateSettings,
          onAutosaveSettings: handleAutosaveSettings,
          onChangeLanguage: handleChangeLanguage,
          onToggleVoiceEnabled: handleToggleVoiceEnabled,
          onDownloadVoiceModel: handleDownloadVoiceModel,
          onDeleteVoiceModel: handleDeleteVoiceModel,
          onTestSyncConnection: handleTestSyncConnection,
          onSyncNow: () => maybeAutoSync({ force: true }),
          onExportAll: exportAllSessionsCsv,
          onExportServer: () =>
            exportServerCsv({
              serverUrl: state.settings?.serverUrl,
              syncSecret: state.settings?.syncSecret,
            }),
          onBack: backFromConfig,
          onNavigate: navigateConfig,
          onBagUiChange: handleBagUiChange,
          onClubDraftChange: handleClubDraftChange,
        })
      )
      restoreConfigDraft(container, {
        fields: Object.values(state.configDraft.fields),
        focus: state.configDraft.focus,
      })
      // Re-sync the threshold validation after a draft restore (an invalid
      // restored value shows its error again without scheduling a save).
      container.querySelector('.config-view')?.revalidateThreshold?.()
      // A restored sync draft (toggle/URL) must mark the form as unsaved.
      container.querySelector('.config-view')?.refreshSyncDirtyState?.()
      // `.checked` was restored without its ARIA twin; re-sync the switches.
      refreshSwitchStates(container)
      return
    }

    if (state.view === 'stats') {
      container.appendChild(
        renderStatsView({
          session: state.machine.context.session,
          shots: state.sessionShots,
          settings: state.settings,
          onNewSession: () => {
            state.machine = createMachine()
            state.sessionShots = []
            return router.navigate({ view: 'setup' })
          },
          onConfig: () => {
            return openConfig()
          },
          // The router stack knows the origin: the sessions list when the
          // summary was opened from there, the setup after a session end or on
          // a deep link (replace, no extra history entry).
          onBack: () => {
            void router.back({ view: 'setup' })
          },
          onUpdateShot: handleUpdateShot,
          onDeleteShot: handleDeleteShotFromStats,
          onUndoDelete: handleUndoDeleteShot,
          undoShot: state.undoShot,
          onExportCsv: (sessionId) => run(exportSessionCsv(sessionId)),
        })
      )
      return
    }

    if (state.view === 'sessions') {
      container.appendChild(
        renderSessionsView({
          sessions: state.sessions,
          settings: state.settings,
          historyStats: state.historyStats,
          hasClubs: state.clubs.length > 0,
          onOpenSession: (session) => {
            // Only `endedAt` rows reach this callback (see sessionsView).
            return openSessionReview(session)
          },
          onResumeSession: (session) => {
            // An open session continues where it stopped; it must never become
            // a summary or set SESSION_ENDED. ensureLiveSession restores the
            // shots, the numpad and the voice input.
            return router.navigate({ view: 'session', sessionId: session.id })
          },
          onNewSession: () => {
            state.machine = createMachine()
            state.sessionShots = []
            return router.navigate({ view: 'setup' })
          },
          onCreateClub: () => navigateConfig('clubs'),
          onOpenConfig: () => {
            return openConfig()
          },
          onBack: () => {
            void router.back({ view: 'setup' })
          },
        })
      )
      return
    }

    if (state.view === 'setup' || state.machine.state === states.SETUP) {
      container.appendChild(
        renderSetupView({
          setup: state.setup,
          clubs: state.clubs,
          settings: state.settings,
          starting: state.starting,
          onSetupChange: (next) => {
            state.setup = next
          },
          onStartSession: handleStartSession,
          onCreateClub: () => navigateConfig('clubs'),
          onOpenConfig: () => {
            return openConfig()
          },
          onOpenSessions: () => {
            return router.navigate({ view: 'sessions' })
          },
        })
      )
      return
    }

    // session view handles announcing / awaiting-result / confirming-countdown / confirming / session-ended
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
        onBeginInput: () => {
          state.machine = transition(state.machine, { type: 'beginInput' })
          startVoiceCaptureIfEnabled()
          render()
        },
        onInputValue: (value) => {
          // Stop a possibly running countdown immediately; the new one starts
          // after the announcement finished (see startCountdownAfterAnnouncement).
          clearConfirmCountdown()
          // The verdict belongs to the previous shot only until the next one
          // starts; the countdown never shows it.
          clearShotFeedback()
          state.machine = transition(state.machine, { type: 'inputValue', value })
          state.voiceRecognized = false
          render()
          startCountdownAfterAnnouncement(() => announceValue(value))
        },
        onConfirmShot: handleConfirmShot,
        onCorrectShot: () => {
          clearConfirmCountdown()
          state.machine = transition(state.machine, { type: 'correctShot' })
          state.voiceRecognized = false
          // The capture may have died while the previous value was announced
          // (iOS kills the recorder when TTS takes over the audio session) –
          // restart listening so the corrected value can be spoken again.
          startVoiceCaptureIfEnabled()
          render()
        },
        onEndSession: handleEndSession,
        onUndoShot: handleUndoShot,
      })
    )
  }

  async function handleSaveClub(club) {
    await run(
      (async () => {
        const saved = club.id
          ? await updateClub(club.id, club)
          : await createClub({ ...club, unit: state.settings.unit })
        await loadData()
        state.bagUi = { form: 'closed', editingId: null, confirmDeleteId: null }
        clearSettingsDraft(CLUB_DRAFT_IDS)
        render({ skipDraftCapture: true })
        // The saved row is the visible result of the save: focus it instead of
        // dropping the focus to <body> (fallback: the add action).
        if (!focusClubRow(container, saved?.id)) {
          container.querySelector?.('#add-club')?.focus({ preventScroll: true })
        }
      })()
    )
  }

  async function handleDeleteClub(id) {
    await run(
      (async () => {
        const club = state.clubs.find((c) => c.id === id)
        await deleteClub(id)
        await loadData()
        state.bagUi = { form: 'closed', editingId: null, confirmDeleteId: null }
        if (club) {
          state.undoClub = club
          if (undoTimer) clearTimeout(undoTimer)
          undoTimer = setTimeout(() => {
            state.undoClub = null
            undoTimer = null
            if (state.view === 'config' && state.configScreen === 'clubs') render()
          }, UNDO_WINDOW_MS)
        }
        render()
        // The delete removed its own trigger; the undo action is the next
        // sensible target for a keyboard user.
        container.querySelector?.('#undo-delete')?.focus()
      })()
    )
  }

  async function handleUndoDelete() {
    await run(
      (async () => {
        if (!state.undoClub) return
        if (undoTimer) {
          clearTimeout(undoTimer)
          undoTimer = null
        }
        const club = state.undoClub
        state.undoClub = null
        await restoreClub(club)
        await loadData()
        render()
        focusClubRow(container, club.id)
      })()
    )
  }

  async function handleUpdateSettings(updates) {
    await run(
      (async () => {
        state.settings = await updateSettings(updates)
        clearDraftFieldsForSettings(updates)
        // Confirm in place instead of re-rendering: the freshly rendered live
        // region would be replaced and the focus would fall to <body> again.
        const view = container.querySelector?.('.config-view')
        if (view?.markSyncSaved) {
          view.markSyncSaved(state.settings)
        }
      })()
    )
  }

  // Autosave (unit/threshold/voice) updates the stored settings without a
  // re-render, so the focus and the typed draft stay intact while typing. The
  // index summary refreshes on the next navigation (render from state.settings).
  async function handleAutosaveSettings(updates) {
    try {
      state.settings = await updateSettings(updates)
      clearDraftFieldsForSettings(updates)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
      render()
      throw err
    }
  }

  /**
   * Persists an explicit language choice and applies it immediately. The
   * `languageChanged` listener re-renders the mounted screen; the confirmation
   * belongs to the new screen, because the old settings DOM is gone.
   */
  async function handleChangeLanguage(language) {
    await run(
      (async () => {
        await updateSettings({ language })
        state.settings = { ...state.settings, language }
        clearSettingsDraft([SETTING_FIELD_IDS.language])
        await changeLanguage(language)
        const savedEl = container.querySelector?.('#unit-saved')
        if (savedEl) savedEl.textContent = t('common.saved')
      })()
    )
  }

  async function handleToggleVoiceEnabled(enabled) {
    await run(
      (async () => {
        state.settings = await updateSettings({ voiceEnabled: enabled })
        clearSettingsDraft(['settings-voice-enabled'])
        if (enabled) {
          // Enabling is the explicit request to load the speech stack. In the
          // E2E mock the model is mocked away, but the runtime still has to be
          // there, otherwise hands-free listening would never start.
          if (window.__E2E_VOICE_MOCK__) {
            state.voiceState = VOICE_STATES.IDLE
            updateVoiceStatusInPlace()
            loadVoiceRuntime().catch(reportVoiceRuntimeError)
          } else {
            loadVoiceModelInBackground()
          }
        } else {
          state.voiceState = VOICE_STATES.IDLE
          // Patch the status line in place; no re-render, so the voice screen
          // (and its "Gespeichert" feedback) keeps its nodes.
          updateVoiceStatusInPlace()
        }
      })()
    )
  }

  function reportVoiceRuntimeError(error) {
    state.voiceState = VOICE_STATES.ERROR
    setError(error instanceof Error ? error.message : String(error))
    updateVoiceStatusInPlace()
  }

  /**
   * Downloaded model keys. In E2E the voice mock owns the list so specs can
   * simulate "none loaded", "one loaded" and "both loaded" without a network.
   */
  function loadedVoiceModelKeys() {
    if (
      typeof window !== 'undefined' &&
      window.__E2E_VOICE_MOCK__ &&
      Array.isArray(window.__E2E_VOICE_MODELS__)
    ) {
      return window.__E2E_VOICE_MODELS__
    }
    return Array.isArray(state.settings?.voiceModels) ? state.settings.voiceModels : []
  }

  /** Registry entry selected by the UI-language → last-loaded rule, or null. */
  function selectedVoiceModel() {
    const key = selectVoiceModelKey({ language: i18n.language, loadedKeys: loadedVoiceModelKeys() })
    return key ? getVoiceModel(key) : null
  }

  /**
   * Missing model: keep the microphone switch on, but report the English error
   * with a localized shortcut to the model list. No implicit download.
   */
  function showMissingVoiceModelError() {
    state.voiceStarting = false
    state.voiceState = VOICE_STATES.ERROR
    setError(t('errors.voice.modelMissing'), {
      labelKey: 'config.voice.openModelSettings',
      route: { view: 'config', configScreen: 'voice' },
    })
    render()
  }

  async function persistVoiceModelKeys(keys) {
    state.settings = await updateSettings({ voiceModels: keys })
    if (
      typeof window !== 'undefined' &&
      window.__E2E_VOICE_MOCK__ &&
      Array.isArray(window.__E2E_VOICE_MODELS__)
    ) {
      window.__E2E_VOICE_MODELS__ = [...keys]
    }
  }

  /** Patches one model row in place while its download reports progress. */
  function updateVoiceModelProgressInPlace(key, progress) {
    const row = container.querySelector?.(`[data-voice-model="${key}"]`)
    if (!row) return
    const statusEl = row.querySelector?.(`[data-voice-status="${key}"]`)
    if (statusEl) {
      statusEl.textContent = voiceModelStatusText(getVoiceModel(key), { progress })
      statusEl.classList.add('is-loading')
    }
    const bar = row.querySelector?.('.voice-model-progress')
    if (bar) bar.value = Math.round(progress * 100)
  }

  /** Explicit download from the settings model list (never implicit). */
  async function handleDownloadVoiceModel(key) {
    const model = getVoiceModel(key)
    if (!model || typeof state.voiceDownloads[key] === 'number') return
    state.voiceDownloads = { ...state.voiceDownloads, [key]: 0 }
    render()
    try {
      const result = await downloadVoiceModel(key, (progress) => {
        state.voiceDownloads[key] = progress
        updateVoiceModelProgressInPlace(key, progress)
      })
      if (!result?.success) {
        throw new Error(result?.error || 'The speech model could not be downloaded.')
      }
      const next = loadedVoiceModelKeys().filter((loadedKey) => loadedKey !== key)
      next.push(key)
      await persistVoiceModelKeys(next)
      delete state.voiceDownloads[key]
      state.voiceDownloads = { ...state.voiceDownloads }
      render()
    } catch (error) {
      delete state.voiceDownloads[key]
      state.voiceDownloads = { ...state.voiceDownloads }
      setError(error instanceof Error ? error.message : String(error))
      render()
    }
  }

  /** Deletes a downloaded model and updates the list immediately. */
  async function handleDeleteVoiceModel(key) {
    await run(
      (async () => {
        await deleteVoiceModel(key)
        const next = loadedVoiceModelKeys().filter((loadedKey) => loadedKey !== key)
        await persistVoiceModelKeys(next)
        state.voiceState = VOICE_STATES.IDLE
        render()
      })()
    )
  }

  async function loadVoiceModelInBackground() {
    const selected = selectedVoiceModel()
    if (!selected) {
      // No downloaded model: nothing to load and nothing to download on start.
      state.voiceState = VOICE_STATES.IDLE
      updateVoiceStatusInPlace()
      return
    }
    if (!(await isVoiceModelCached(selected.key))) {
      state.voiceState = VOICE_STATES.IDLE
      updateVoiceStatusInPlace()
      return
    }
    state.voiceState = VOICE_STATES.LOADING
    updateVoiceStatusInPlace()
    try {
      // The runtime (ASR bundle) is loaded first; only then the model archive
      // is read from the offline cache. Both stay fire-and-forget for the rest
      // of the settings, which only patches its status line.
      const voice = await loadVoiceRuntime()
      const loading = voice.prepareVoiceModel(
        selected.key,
        () => {
          state.voiceState = VOICE_STATES.LOADING
          updateVoiceStatusInPlace()
        }
      )
      await loading
      state.voiceState = VOICE_STATES.IDLE
      updateVoiceStatusInPlace()
    } catch (error) {
      reportVoiceRuntimeError(error)
    }
  }

  function setVoiceState(newState) {
    state.voiceState = newState
    render()
  }

  function startVoiceCaptureIfEnabled() {
    if (!state.settings?.voiceEnabled) return
    if (state.machine.state !== states.AWAITING_RESULT && state.machine.state !== states.CONFIRMING_COUNTDOWN) return
    if (state.voiceStarting || isCaptureActive()) return

    const selected = selectedVoiceModel()
    if (!selected) {
      showMissingVoiceModelError()
      return
    }

    const session = state.machine.context.session
    const rangeMin = session?.rangeMin ?? 1
    const rangeMax = session?.rangeMax ?? 999

    state.voiceStarting = true
    state.voiceState = VOICE_STATES.LISTENING

    // The speech stack is imported lazily. Waiting for it here is safe for
    // iOS: the announcement already ran inside the user gesture (see
    // handleStartSession), and the microphone starts after TTS either way.
    loadVoiceRuntime()
      .then(() => {
        state.voiceStarting = false
        if (!state.settings?.voiceEnabled) return
        if (state.machine.state !== states.AWAITING_RESULT && state.machine.state !== states.CONFIRMING_COUNTDOWN) return
        if (isCaptureActive()) return

        startCapture({
          rangeMin,
          rangeMax,
          modelKey: selected.key,
          lang: selected.lang,
          onPartialResult: ({ transcript }) => {
            if (state.machine.state !== states.AWAITING_RESULT && state.machine.state !== states.CONFIRMING_COUNTDOWN) {
              return
            }
            state.voiceState = VOICE_STATES.LISTENING
            // Expose partial transcript for debugging / UI extensions.
            if (typeof window !== 'undefined') {
              window.__lastPartialTranscript = transcript
            }
          },
          onResult: ({ value, transcript }) => {
            if (isSpeaking) return
            if (state.machine.state !== states.AWAITING_RESULT && state.machine.state !== states.CONFIRMING_COUNTDOWN) {
              return
            }
            // A second/duplicate result during the countdown is a correction of the
            // same view: patch the value and countdown line in place so the
            // "Bestätigen"/"Korrigieren" buttons keep their nodes (a full render
            // per recognized result made them flicker on iOS).
            const wasConfirmingCountdown = state.machine.state === states.CONFIRMING_COUNTDOWN
            state.voiceRecognized = true
            // Stop a possibly running countdown immediately; the new one starts
            // after the announcement finished (see startCountdownAfterAnnouncement).
            clearConfirmCountdown()
            clearShotFeedback()
            state.machine = transition(state.machine, { type: 'inputValue', value: String(value) })
            if (wasConfirmingCountdown) {
              updateSessionViewInPlace()
            } else {
              render()
            }
            // The recorder must be stopped while the value is announced: iOS
            // hands the audio session to speech output, which kills the active
            // MediaRecorder and silences the utterance. Capture restarts after
            // the announcement (see announceWhileMuted). The countdown starts
            // only once the announcement is done, so long numbers leave enough
            // time to correct (see startCountdownAfterAnnouncement).
            startCountdownAfterAnnouncement(() => announceValue(value))
            if (typeof window !== 'undefined') {
              console.info(`[voice] recognized "${transcript}" → ${value}`)
            }
          },
          onError: (error) => {
            state.voiceState = VOICE_STATES.ERROR
            setError(error.message)
            render()
          },
        })
      })
      .catch((error) => {
        state.voiceStarting = false
        state.voiceState = VOICE_STATES.ERROR
        if (error?.code === 'model-missing') {
          showMissingVoiceModelError()
        } else {
          setError(error instanceof Error ? error.message : String(error))
          render()
        }
      })
  }

  function stopVoiceCaptureIfEnabled() {
    if (!state.settings?.voiceEnabled) return
    // A no-op until the speech stack is loaded (see voiceRuntime.js).
    stopCapture()
    state.voiceState = VOICE_STATES.IDLE
  }

  /**
   * Announces the recognized value (mic muted, see announceWhileMuted) and
   * starts the confirm countdown only once the speech output has finished.
   * Long numbers take longer to speak – starting the countdown immediately
   * would auto-save the shot before the user could hear and correct it.
   */
  async function startCountdownAfterAnnouncement(announce) {
    const generation = ++announceGeneration
    await announceWhileMuted(announce)
    if (generation !== announceGeneration) return
    if (state.machine.state !== states.CONFIRMING_COUNTDOWN) return
    startConfirmCountdown()
  }

  function startConfirmCountdown() {
    clearConfirmCountdown()
    state.countdownRemaining = CONFIRM_DELAY_MS
    confirmTimer = setTimeout(() => {
      handleConfirmTimeout()
    }, CONFIRM_DELAY_MS)
    countdownInterval = setInterval(() => {
      state.countdownRemaining = Math.max(0, state.countdownRemaining - 250)
      if (state.machine.state === states.CONFIRMING_COUNTDOWN) {
        updateSessionViewInPlace()
      }
    }, 250)
  }

  function clearConfirmCountdown() {
    // Invalidate a pending startCountdownAfterAnnouncement so a stale
    // announcement (e.g. after "Korrigieren" or session end) cannot start
    // a countdown anymore.
    announceGeneration += 1
    if (confirmTimer) {
      clearTimeout(confirmTimer)
      confirmTimer = null
    }
    if (countdownInterval) {
      clearInterval(countdownInterval)
      countdownInterval = null
    }
    state.countdownRemaining = 0
  }

  /**
   * Verdict of the shot just saved, for the session's display block.
   *
   * The within/outside decision is the exact one from `isWithinTolerance` with
   * the session threshold (same truth as the summary); only the shown
   * deviation is rounded. The copy names the amount in the session unit.
   */
  function buildShotVerdict(shot) {
    const { session } = state.machine.context
    const unit = shot.unit ?? session?.unit ?? state.settings?.unit ?? 'yd'
    const within = isWithinTolerance(shot, {
      toleranceMode: session?.toleranceMode,
      tolerance: session?.tolerance,
      toleranceUnit: session?.toleranceUnit ?? unit,
      displayUnit: unit,
    })
    const deviation = Math.round(
      Math.abs(Number(shot.actualDistance) - Number(shot.targetDistance))
    )
    const text = within
      ? deviation === 0
        ? t('session.verdictWithinExact')
        : t('session.verdictWithin', { deviation, unit })
      : t('session.verdictOutside', { deviation, unit })
    return { within, text }
  }

  /** Drops the verdict/undo offer of the previous shot (countdown, end, undo). */
  function clearShotFeedback() {
    state.lastSavedShot = null
    state.lastShotVerdict = null
  }

  /**
   * Undo of the last saved shot: delete exactly that record, count the header
   * back, restore its target and value and announce the target again. No new
   * target is drawn – the next save draws one (see design "restoreShot").
   */
  async function handleUndoShot() {
    await run(
      (async () => {
        const shot = state.lastSavedShot
        if (!shot) return
        await deleteShot(shot.id)
        await refreshSessionShots()
        clearShotFeedback()
        const targetDistance = shot.targetDistance
        state.machine = transition(state.machine, {
          type: 'restoreShot',
          targetDistance,
          inputValue: String(shot.actualDistance),
        })
        render()
        // Announce the restored target with the microphone stopped, then
        // restart listening (announceWhileMuted), so screen and last spoken
        // target do not diverge.
        await announceWhileMuted(() => announceTarget(targetDistance))
      })()
    )
  }

  async function handleConfirmTimeout() {
    await run(
      (async () => {
        const { session, targetDistance, inputValue } = state.machine.context
        const actualDistance = Number(inputValue)
        if (!Number.isFinite(actualDistance) || actualDistance <= 0) return

        const shot = await createShot({
          sessionId: session.id,
          clubId: session.clubId,
          clubName: session.clubName,
          targetDistance,
          actualDistance,
          unit: session.unit,
          mode: session.mode,
        })

        // The shot is the answer to "did I hit it?": keep its verdict and the
        // undo offer until the next shot is saved or the session ends.
        state.lastSavedShot = shot
        state.lastShotVerdict = buildShotVerdict(shot)

        await refreshSessionShots()

        const nextTargetDistance = randomInteger(session.rangeMin, session.rangeMax)
        state.machine = transition(state.machine, {
          type: 'timeout',
          shot,
          nextTargetDistance,
        })
        clearConfirmCountdown()
        // Auto-advance back to hands-free listening for the next shot.
        state.machine = transition(state.machine, { type: 'beginInput' })
        render()
        playConfirmationTone()
        // Announce the new target with the microphone stopped, then restart
        // listening. Starting getUserMedia while TTS is playing makes iOS
        // switch the audio session to record mode: the announcement would be
        // silenced and the fresh recorder killed (mic stays dead afterwards).
        await announceWhileMuted(() => announceTarget(nextTargetDistance))
        // The structure did not change while the target was announced; patch
        // the voice status in place instead of rebuilding the view.
        updateSessionViewInPlace()
      })()
    )
  }

  function speak(text) {
    return new Promise((resolve) => {
      if (!window.speechSynthesis) {
        resolve()
        return
      }
      let settled = false
      const finish = () => {
        if (settled) return
        settled = true
        if (speakWatchdog) {
          clearTimeout(speakWatchdog)
          speakWatchdog = null
        }
        if (speakHardCap) {
          clearTimeout(speakHardCap)
          speakHardCap = null
        }
        isSpeaking = false
        resolve()
      }
      // Watchdog: only finish when TTS is actually silent. While
      // speechSynthesis.speaking is still true (long numbers take longer
      // than one interval), re-arm instead of cutting the announcement off.
      // Cutting it off mid-sentence would let announceWhileMuted restart the
      // mic while iOS still plays audio – the recorder gets killed and voice
      // corrections during the countdown would stop working.
      const armWatchdog = () => {
        speakWatchdog = setTimeout(() => {
          if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
            armWatchdog()
          } else {
            finish()
          }
        }, SPEAK_WATCHDOG_MS)
      }
      try {
        window.speechSynthesis.cancel()
        isSpeaking = true
        const utterance = new SpeechSynthesisUtterance(text)
        // TTS follows the active UI language (de → de-DE, en → en-US). There
        // is no separate hidden TTS language setting anymore.
        utterance.lang = speechTag(i18n.language)
        const languagePrefix = String(utterance.lang).split('-')[0]
        const voices = window.speechSynthesis.getVoices()
        const matchingVoice = voices.find((voice) => String(voice.lang).toLowerCase().startsWith(languagePrefix))
        if (matchingVoice) utterance.voice = matchingVoice
        utterance.onend = finish
        utterance.onerror = finish
        // Fallback in case iOS never fires onend/onerror.
        armWatchdog()
        speakHardCap = setTimeout(finish, SPEAK_HARD_CAP_MS)
        window.speechSynthesis.speak(utterance)
      } catch {
        finish()
      }
    })
  }

  function announceValue(value) {
    const unit = state.settings?.unit ?? 'yd'
    return speak(t('speech.announce', { value, unit: t(`speech.units.${unit === 'm' ? 'm' : 'yd'}`) }))
  }

  function announceTarget(distance) {
    const unit = state.settings?.unit ?? 'yd'
    return speak(t('speech.announce', { value: distance, unit: t(`speech.units.${unit === 'm' ? 'm' : 'yd'}`) }))
  }

  /**
   * Stops the microphone, speaks the announcement, then restarts listening.
   *
   * iOS Safari switches the shared audio session to playback while TTS is
   * active: an active MediaRecorder gets killed (and the utterance can be
   * silenced if getUserMedia runs during playback). Stopping the capture
   * before `speak()` and restarting it afterwards keeps both working.
   */
  async function announceWhileMuted(announce) {
    const wasListening = isCaptureActive()
    if (wasListening) stopCapture()
    try {
      await announce()
    } finally {
      if (
        wasListening &&
        (state.machine.state === states.AWAITING_RESULT || state.machine.state === states.CONFIRMING_COUNTDOWN)
      ) {
        startVoiceCaptureIfEnabled()
      }
    }
  }

  function getFeedbackAudioContext() {
    if (feedbackAudioContext) return feedbackAudioContext
    try {
      const Ctor = window.AudioContext || window.webkitAudioContext
      if (!Ctor) return null
      feedbackAudioContext = new Ctor()
    } catch {
      return null
    }
    return feedbackAudioContext
  }

  function unlockFeedbackAudio() {
    // Called inside a user gesture (session start) so iOS marks the shared
    // context as allowed; later timer-driven tones can then actually play.
    getFeedbackAudioContext()?.resume?.().catch(() => {})
  }

  function playConfirmationTone() {
    const ctx = getFeedbackAudioContext()
    if (!ctx) return
    try {
      ctx.resume?.().catch(() => {})
      const oscillator = ctx.createOscillator()
      const gain = ctx.createGain()
      oscillator.type = 'sine'
      oscillator.frequency.value = 220
      oscillator.connect(gain)
      gain.connect(ctx.destination)
      oscillator.start()
      gain.gain.setValueAtTime(0.3, ctx.currentTime)
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.15)
      oscillator.stop(ctx.currentTime + 0.15)
    } catch {
      // Audio feedback is best-effort.
    }
  }

  async function handleStartSession({ clubId, rangeMin, rangeMax, mode, toleranceMode, tolerance }) {
    // A second tap while the target is announced must not create a second
    // session (spec: "Start ist gegen Doppeltipp geschützt"). The setup has
    // already switched its action to "Startet …" (disabled, aria-busy).
    if (state.starting) return
    state.starting = true
    if (state.view === 'setup') render()
    try {
      await run(
        (async () => {
          const club = state.clubs.find((c) => c.id === clubId)
          if (!club) throw new Error(t('errors.clubNotFound'))
          const targetDistance = randomInteger(rangeMin, rangeMax)

          // Resolve the failure threshold for this session. An explicit setup
          // override is already in the session unit (absolute) or percent.
          // Otherwise the settings default applies: absolute values are
          // converted exactly into the session unit (no rounding); percent
          // values are unit-independent.
          const sessionUnit = state.settings.unit
          const sessionToleranceMode = toleranceMode ?? state.settings.thresholdMode ?? 'absolute'
          const sessionTolerance =
            tolerance ??
            (sessionToleranceMode === 'percent'
              ? state.settings.threshold
              : convert(state.settings.threshold, state.settings.thresholdUnit, sessionUnit))

          // Unlock the shared feedback AudioContext inside the user gesture.
          unlockFeedbackAudio()

          // Initialize and perform first TTS synchronously inside the user
          // gesture for iOS Safari, and wait for the announcement to finish
          // before activating the microphone. Starting getUserMedia while TTS is
          // speaking makes iOS switch the audio session to record mode, which
          // silences the announcement and can kill the just-started recorder.
          await announceTarget(targetDistance)

          const session = await createSession({
            clubId: club.id,
            clubName: club.name,
            mode,
            rangeMin,
            rangeMax,
            unit: sessionUnit,
            toleranceMode: sessionToleranceMode,
            tolerance: sessionTolerance,
            toleranceUnit: sessionUnit,
          })
          // A new session starts without a verdict/undo offer from a previous
          // one (the same app instance can start several sessions).
          clearShotFeedback()
          state.machine = transition(createMachine(), {
            type: 'startSession',
            session,
            targetDistance,
          })
          // Hands-free: immediately switch to input mode and start listening.
          state.machine = transition(state.machine, { type: 'beginInput' })
          state.sessionShots = []
          startVoiceCaptureIfEnabled()
          await router.navigate({ view: 'session', sessionId: session.id })
        })()
      )
    } finally {
      // Success navigates away; a failure (announcement, database) returns the
      // setup to its normal action so the user can retry.
      state.starting = false
      if (state.view === 'setup') render()
    }
  }

  async function handleConfirmShot() {
    // Manual confirmation short-circuits the countdown.
    clearConfirmCountdown()
    await handleConfirmTimeout()
  }

  async function handleEndSession() {
    await run(
      (async () => {
        const session = state.machine.context.session
        clearConfirmCountdown()
        stopVoiceCaptureIfEnabled()
        // The undo offer belongs to the running loop; a summary may never
        // offer to undo a shot of a closed session.
        clearShotFeedback()
        await endSession(session.id)
        state.machine = transition(state.machine, { type: 'endSession' })
        // Replace the session entry: Back must not reopen an ended session,
        // it returns to the screen before the session started.
        await router.replace({ view: 'stats', sessionId: session.id })
        // Auto-sync after the session has been finalized; fire-and-forget so
        // the summary stays interactive. Errors stay local and visible.
        void maybeAutoSync()
      })()
    )
  }

  async function openSessionReview(session) {
    await run(
      (async () => {
        state.machine = createMachine(states.SESSION_ENDED, { session })
        state.sessionShots = await loadSessionShots(session)
        await router.navigate({ view: 'stats', sessionId: session.id })
      })()
    )
  }

  async function handleUpdateShot(id, updates) {
    await run(
      (async () => {
        await updateShot(id, updates)
        await refreshSessionShots()
        render()
        // The save replaced the whole view; keep the keyboard user on the row.
        focusShotRowAction(id)
      })()
    )
  }

  async function handleDeleteShotFromStats(id) {
    await run(
      (async () => {
        // Snapshot the stored record (same id, values and syncStatus) before
        // it disappears; the undo writes exactly this record back.
        const shot = await getShot(id)
        const position =
          state.sessionShots.findIndex((candidate) => candidate.id === id) + 1
        await deleteShot(id)
        await refreshSessionShots()

        if (shot) {
          clearShotUndo()
          state.undoShot = { shot, position }
          shotUndoTimer = setTimeout(() => {
            state.undoShot = null
            shotUndoTimer = null
            if (state.view === 'stats') render()
          }, UNDO_WINDOW_MS)
        }

        render()
        // The delete removed its own trigger; "Rückgängig" is the next
        // sensible target and scrolls the snackbar into view.
        container.querySelector?.('#undo-delete-shot')?.focus()
      })()
    )
  }

  async function handleUndoDeleteShot() {
    await run(
      (async () => {
        if (!state.undoShot) return
        const { shot } = state.undoShot
        clearShotUndo()
        await restoreShot(shot)
        await refreshSessionShots()
        render()
        focusShotRowAction(shot.id)
      })()
    )
  }

  /** Ends the undo window without restoring (timeout, leaving, other data). */
  function clearShotUndo() {
    if (shotUndoTimer) {
      clearTimeout(shotUndoTimer)
      shotUndoTimer = null
    }
    state.undoShot = null
  }

  /** Focuses the row action of a restored/saved shot, if it is on screen. */
  function focusShotRowAction(shotId) {
    const rows = container.querySelectorAll?.('.shot-row') ?? []
    for (const row of rows) {
      if (row.dataset.shotId === shotId) {
        row.querySelector('[data-action="edit"]')?.focus()
        return true
      }
    }
    return false
  }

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
    navigator.serviceWorker.getRegistration?.().then((reg) => {
      if (reg?.active) markSwReady()
      else if (reg?.installing || reg?.waiting) armStatusDeadline()
    }).catch(() => {})
    // Registering here (not in main.js) is what lets the status line see a
    // rejected registration immediately: it owns the failed state and the
    // retry action.
    registerServiceWorker()
  }
  // Without an active worker the preparation claim is time-boxed (see
  // checkStatusDeadline) – also when the browser has no service worker at all.
  armStatusDeadline()

  await loadData()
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
  await closeStaleSessionsSafely()
  state.pendingCount = await countPendingRecords()
  // The URL decides the first screen (reload/deep link), not a hard-coded
  // setup render. applyRoute loads whatever data that screen needs.
  await router.start()

  // Auto-sync on app open (only when sync is enabled, the device is online
  // and pending records exist). Fire-and-forget: the app stays usable.
  void maybeAutoSync()

  if (state.settings?.voiceEnabled) {
    // Warm the speech stack at startup so the first session start does not
    // wait for the 13 MB import. With voice disabled nothing is imported at
    // all. The model archive is only fetched for an explicitly enabled voice.
    loadVoiceRuntime().catch(reportVoiceRuntimeError)
    if (!window.__E2E_VOICE_MOCK__) loadVoiceModelInBackground()
  }
}
