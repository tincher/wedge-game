import { getAllClubs, createClub, updateClub, deleteClub } from '../repos/clubsRepo.js'
import { getSettings, updateSettings } from '../repos/settingsRepo.js'
import { createSession, endSession, getAllSessions } from '../repos/sessionsRepo.js'
import { createShot, deleteShot, getShotsBySession, getAllShots, updateShot } from '../repos/shotsRepo.js'
import { createMachine, transition, states } from '../state/sessionMachine.js'
import { randomInteger } from '../logic/randomTarget.js'
import { convert } from '../logic/units.js'
import { computeStats } from '../logic/stats.js'
import { renderSetupView } from './setupView.js'
import { renderSessionView, formatCountdownText } from './sessionView.js'
import { renderConfigView, getVoiceStatusText, getSyncTestResultText, getSyncStatusText } from './configView.js'
import { captureConfigDraft, restoreConfigDraft } from './configDraft.js'
import { persistDraftOnInput, restoreDraft, clearDraft } from './settingsDraftStorage.js'
import { renderStatsView } from './statsView.js'
import { renderSessionsView } from './sessionsView.js'
import { isPending, syncNow, testConnection } from '../sync/syncService.js'
import { runRetentionCleanup } from '../sync/retention.js'
import { exportSessionCsv, exportAllSessionsCsv } from '../export/csvExportService.js'
import { exportServerCsv } from '../export/serverCsvExportService.js'
import {
  prepareVoiceModel,
  startContinuousVoiceCapture,
  stopContinuousVoiceCapture,
  isContinuousVoiceCaptureActive,
  getVoiceStateLabel,
  VOICE_STATES,
  DEFAULT_MODEL,
} from '../voice/voiceInput.js'
import { getAsrStatus } from '../voice/asr.js'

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

export async function initApp(container) {
  const state = {
    view: 'setup', // 'setup' | 'config' | 'session' | 'stats' | 'sessions'
    machine: createMachine(),
    clubs: [],
    settings: null,
    sessionShots: [],
    sessions: [],
    error: null,
    syncError: null,
    pendingCount: 0,
    syncTestResult: null,
    syncResult: null,
    syncing: false,
    voiceState: VOICE_STATES.IDLE,
    voiceRecognized: false,
    countdownRemaining: 0,
    // iOS home-screen PWAs often report navigator.serviceWorker.controller
    // === null even while the worker is active and serving requests; the
    // registration itself is the reliable signal there.
    swReady: false,
  }

  let confirmTimer = null
  let countdownInterval = null
  let isSpeaking = false
  let speakWatchdog = null
  let speakHardCap = null
  // Generation counter so only the latest announcement starts the confirm
  // countdown (a newer input while an announcement is still playing wins).
  let announceGeneration = 0
  // Single shared AudioContext for feedback tones. Creating a new context per
  // shot leaks contexts (iOS kills/suspends them after a few) and contexts
  // created outside a user gesture start suspended, i.e. silent.
  let feedbackAudioContext = null

  // Mirror settings edits into sessionStorage so a navigation (the one-time
  // service-worker reload, an iOS tab restore) does not lose the draft – a
  // reload never runs render(), so the in-memory capture cannot help there.
  // One listener on the container covers every render of the settings view.
  const configDraftPersistence = persistDraftOnInput(SETTINGS_DRAFT_SCOPE, container, {
    isActive: () => state.view === 'config',
  })

  function dropConfigDraft() {
    configDraftPersistence.cancel()
    clearDraft(SETTINGS_DRAFT_SCOPE)
  }

  async function loadData() {
    const [clubs, settings] = await Promise.all([getAllClubs(), getSettings()])
    state.clubs = clubs
    state.settings = settings
  }

  async function loadSessions() {
    const [sessions, allShots] = await Promise.all([getAllSessions(), getAllShots()])
    const shotCountBySession = new Map()
    for (const shot of allShots) {
      shotCountBySession.set(shot.sessionId, (shotCountBySession.get(shot.sessionId) ?? 0) + 1)
    }
    // Newest first.
    state.sessions = sessions
      .map((session) => ({ ...session, shotCount: shotCountBySession.get(session.id) ?? 0 }))
      .sort((a, b) => (b.startedAt ?? '').localeCompare(a.startedAt ?? ''))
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
    await run(
      (async () => {
        state.pendingCount = await countPendingRecords()
        state.view = 'config'
        render()
      })()
    )
  }

  async function handleTestSyncConnection({ serverUrl, syncSecret }) {
    state.syncTestResult = { ok: null, message: 'Teste Verbindung …' }
    // Patch the result line in place instead of re-rendering: a full render
    // rebuilt the settings form from the stored settings, which reverted a
    // server URL the user had just typed and dropped the focus – after a
    // failing test (e.g. a typo) the user had to re-enter everything.
    updateSyncTestResultInPlace()
    try {
      await testConnection({ serverUrl, syncSecret })
      state.syncTestResult = { ok: true, message: 'Server erreichbar.' }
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
      state.syncResult = { status: 'offline', message: 'Offline – Daten bleiben lokal.' }
      if (state.view === 'config') render()
      return
    }

    state.syncing = true
    state.syncResult = null
    state.syncError = null
    if (state.view === 'config') render()

    try {
      const result = await syncNow()
      state.syncResult = result
      state.syncError = result.status === 'error' ? result.message : null
    } catch (error) {
      state.syncError = error instanceof Error ? error.message : String(error)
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
        state.syncResult = { status: 'disabled', message: 'Sync ist deaktiviert.' }
        if (state.view === 'config') render()
      }
      return
    }
    if (!navigator.onLine) {
      if (force) {
        state.syncResult = { status: 'offline', message: 'Offline – Daten bleiben lokal.' }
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

  function setError(message) {
    state.error = message
    console.error(message)
  }

  function clearError() {
    state.error = null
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

  function getStatusInfo() {
    const online = navigator.onLine
    const swActive = state.swReady || Boolean(navigator.serviceWorker?.controller)
    if (!online) {
      return { className: 'status-bar offline', text: 'Offline – App funktioniert lokal weiter' }
    }
    if (swActive) {
      return { className: 'status-bar ready', text: 'Offline-fähig' }
    }
    return { className: 'status-bar pending', text: 'Initialisieren …' }
  }

  function renderStatus() {
    const info = getStatusInfo()
    const status = document.createElement('div')
    status.className = info.className
    status.setAttribute('role', 'status')
    status.setAttribute('aria-live', 'polite')
    status.textContent = info.text
    return status
  }

  /**
   * Updates the status bar in place. Connectivity/service-worker changes must
   * not re-render the whole app: a full render while the user is typing on the
   * numpad would discard the transient input draft.
   */
  function updateStatusBar() {
    const existing = container.querySelector?.('.status-bar')
    if (!existing) {
      render()
      return
    }
    const info = getStatusInfo()
    existing.className = info.className
    existing.textContent = info.text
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
      const text = `${state.sessionShots.length} Schläge`
      if (metas[1].textContent !== text) metas[1].textContent = text
    }
    const voiceEl = view.querySelector('.voice-status')
    const voiceText = getVoiceStateLabel(state.voiceState)
    if (voiceEl) {
      if (voiceEl.textContent !== voiceText) voiceEl.textContent = voiceText
    } else if (voiceText) {
      // The status line only exists in some sessions; if it should appear now,
      // the view structure has to be built once.
      if (state.view === 'session') render()
    }
  }

  function render() {
    // A render rebuilds the settings view from the *stored* settings. While the
    // user is typing there (a server URL before a connection test, a club
    // draft) any async render – an auto sync finishing in the background, an
    // error, a fallback – would revert the fields and drop the focus. Capture
    // the live draft first and re-apply it after the view is built, so every
    // render path is harmless to what the user has typed.
    const configDraft = state.view === 'config' ? captureConfigDraft(container) : null

    container.innerHTML = ''
    container.appendChild(renderStatus())

    if (state.error || state.syncError) {
      const banner = document.createElement('div')
      banner.className = 'error-banner'
      banner.textContent = state.error ?? state.syncError
      container.appendChild(banner)
    }

    if (state.view === 'config') {
      container.appendChild(
        renderConfigView({
          clubs: state.clubs,
          settings: state.settings,
          voiceStatus: getAsrStatus(),
          pendingCount: state.pendingCount,
          syncTestResult: state.syncTestResult,
          syncResult: state.syncResult,
          syncing: state.syncing,
          onSaveClub: handleSaveClub,
          onDeleteClub: handleDeleteClub,
          onUpdateSettings: handleUpdateSettings,
          onToggleVoiceEnabled: handleToggleVoiceEnabled,
          onTestSyncConnection: handleTestSyncConnection,
          onSyncNow: () => maybeAutoSync({ force: true }),
          onExportAll: exportAllSessionsCsv,
          onExportServer: () =>
            exportServerCsv({
              serverUrl: state.settings?.serverUrl,
              syncSecret: state.settings?.syncSecret,
            }),
          onBack: () => {
            // Leaving the settings view means the draft is dismissed (not
            // saved): a later visit shows the stored settings again.
            dropConfigDraft()
            state.view = 'setup'
            render()
          },
        })
      )
      if (configDraft) {
        restoreConfigDraft(container, configDraft)
      } else {
        // First build after a navigation (reload, tab restore): re-apply the
        // sessionStorage mirror. On every later render the in-memory draft
        // above wins, so this stays additive to the render-time behaviour.
        restoreDraft(SETTINGS_DRAFT_SCOPE, container)
      }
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
            state.view = 'setup'
            render()
          },
          onConfig: () => {
            void openConfig()
          },
          onOpenSessions: async () => {
            await run(loadSessions())
            state.view = 'sessions'
            render()
          },
          onUpdateShot: handleUpdateShot,
          onDeleteShot: handleDeleteShotFromStats,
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
          onOpenSession: (session) => {
            openSessionReview(session)
          },
          onNewSession: () => {
            state.machine = createMachine()
            state.sessionShots = []
            state.view = 'setup'
            render()
          },
          onBack: () => {
            state.view = 'setup'
            render()
          },
        })
      )
      return
    }

    if (state.machine.state === states.SETUP) {
      container.appendChild(
        renderSetupView({
          clubs: state.clubs,
          settings: state.settings,
          onStartSession: handleStartSession,
          onOpenConfig: () => {
            void openConfig()
          },
          onOpenSessions: async () => {
            await run(loadSessions())
            state.view = 'sessions'
            render()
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
        onBeginInput: () => {
          state.machine = transition(state.machine, { type: 'beginInput' })
          startVoiceCaptureIfEnabled()
          render()
        },
        onInputValue: (value) => {
          // Stop a possibly running countdown immediately; the new one starts
          // after the announcement finished (see startCountdownAfterAnnouncement).
          clearConfirmCountdown()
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
        onUndoShot: handleUndoShot,
        onEndSession: handleEndSession,
      })
    )
  }

  async function handleSaveClub(club) {
    await run(
      (async () => {
        if (club.id) {
          await updateClub(club.id, club)
        } else {
          await createClub({ ...club, unit: state.settings.unit })
        }
        await loadData()
        render()
      })()
    )
  }

  async function handleDeleteClub(id) {
    await run(
      (async () => {
        await deleteClub(id)
        await loadData()
        render()
      })()
    )
  }

  async function handleUpdateSettings(updates) {
    await run(
      (async () => {
        state.settings = await updateSettings(updates)
        // Explicit save: the draft is now the stored state, drop the mirror.
        dropConfigDraft()
        render()
      })()
    )
  }

  async function handleToggleVoiceEnabled(enabled) {
    await run(
      (async () => {
        state.settings = await updateSettings({ voiceEnabled: enabled })
        if (enabled && !window.__E2E_VOICE_MOCK__) {
          loadVoiceModelInBackground()
        } else {
          state.voiceState = VOICE_STATES.IDLE
          render()
        }
      })()
    )
  }

  async function loadVoiceModelInBackground() {
    state.voiceState = VOICE_STATES.LOADING
    // Progress arrives per network chunk. Keep the rest of the settings
    // usable: update only the voice status line instead of re-rendering the
    // whole form for every chunk.
    const loading = prepareVoiceModel(state.settings?.voiceModel ?? DEFAULT_MODEL, () => {
      state.voiceState = VOICE_STATES.LOADING
      updateVoiceStatusInPlace()
    })
    updateVoiceStatusInPlace()
    try {
      await loading
      state.voiceState = VOICE_STATES.IDLE
      updateVoiceStatusInPlace()
    } catch (error) {
      state.voiceState = VOICE_STATES.ERROR
      setError(error instanceof Error ? error.message : String(error))
      updateVoiceStatusInPlace()
    }
  }

  function setVoiceState(newState) {
    state.voiceState = newState
    render()
  }

  function startVoiceCaptureIfEnabled() {
    if (!state.settings?.voiceEnabled) return
    if (state.machine.state !== states.AWAITING_RESULT && state.machine.state !== states.CONFIRMING_COUNTDOWN) return
    if (isContinuousVoiceCaptureActive()) return

    const session = state.machine.context.session
    const rangeMin = session?.rangeMin ?? 1
    const rangeMax = session?.rangeMax ?? 999

    state.voiceState = VOICE_STATES.LISTENING

    startContinuousVoiceCapture({
      rangeMin,
      rangeMax,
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
  }

  function stopVoiceCaptureIfEnabled() {
    if (!state.settings?.voiceEnabled) return
    stopContinuousVoiceCapture()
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
        utterance.lang = state.settings?.ttsLang ?? 'de-DE'
        const voices = window.speechSynthesis.getVoices()
        const deVoice = voices.find((v) => v.lang.startsWith('de'))
        if (deVoice) utterance.voice = deVoice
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
    return speak(`${value} ${unit}`)
  }

  function announceTarget(distance) {
    const unit = state.settings?.unit ?? 'yd'
    return speak(`${distance} ${unit}`)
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
    const wasListening = isContinuousVoiceCaptureActive()
    if (wasListening) stopContinuousVoiceCapture()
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
    await run(
      (async () => {
        const club = state.clubs.find((c) => c.id === clubId)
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
        state.machine = transition(createMachine(), {
          type: 'startSession',
          session,
          targetDistance,
        })
        // Hands-free: immediately switch to input mode and start listening.
        state.machine = transition(state.machine, { type: 'beginInput' })
        state.view = 'session'
        state.sessionShots = []
        startVoiceCaptureIfEnabled()
        render()
      })()
    )
  }

  async function handleConfirmShot() {
    // Manual confirmation short-circuits the countdown.
    clearConfirmCountdown()
    await handleConfirmTimeout()
  }

  async function handleUndoShot() {
    await run(
      (async () => {
        const lastShot = state.sessionShots[state.sessionShots.length - 1]
        if (!lastShot) return
        await deleteShot(lastShot.id)
        await refreshSessionShots()
        state.machine = transition(state.machine, { type: 'undoShot' })
        render()
      })()
    )
  }

  async function handleEndSession() {
    await run(
      (async () => {
        const session = state.machine.context.session
        clearConfirmCountdown()
        stopVoiceCaptureIfEnabled()
        await endSession(session.id)
        state.machine = transition(state.machine, { type: 'endSession' })
        state.view = 'stats'
        render()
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
        state.sessionShots = await getShotsBySession(session.id)
        // Older shots may lack clubName – fall back to the session's club.
        state.sessionShots = state.sessionShots.map((shot) => ({
          clubId: session.clubId,
          clubName: session.clubName,
          ...shot,
        }))
        state.view = 'stats'
        render()
      })()
    )
  }

  async function handleUpdateShot(id, updates) {
    await run(
      (async () => {
        await updateShot(id, updates)
        await refreshSessionShots()
        render()
      })()
    )
  }

  async function handleDeleteShotFromStats(id) {
    await run(
      (async () => {
        await deleteShot(id)
        await refreshSessionShots()
        render()
      })()
    )
  }

  window.addEventListener('online', updateStatusBar)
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
    // Mark the app as offline-ready as soon as a worker is active – via the
    // registration, not just via .controller (which iOS often leaves null).
    const markSwReady = () => {
      if (!state.swReady) {
        state.swReady = true
        updateStatusBar()
      }
    }
    navigator.serviceWorker.getRegistration?.().then((reg) => {
      if (reg?.active || reg?.installing || reg?.waiting) markSwReady()
    }).catch(() => {})
    navigator.serviceWorker.ready?.then(markSwReady).catch(() => {})
  }

  await loadData()
  state.pendingCount = await countPendingRecords()
  await run(loadSessions())
  render()

  // Auto-sync on app open (only when sync is enabled, the device is online
  // and pending records exist). Fire-and-forget: the app stays usable.
  void maybeAutoSync()

  if (state.settings?.voiceEnabled && !window.__E2E_VOICE_MOCK__) {
    loadVoiceModelInBackground()
  }
}
