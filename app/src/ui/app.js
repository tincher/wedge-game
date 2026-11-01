import { getAllClubs, createClub, updateClub, deleteClub } from '../repos/clubsRepo.js'
import { getSettings, updateSettings } from '../repos/settingsRepo.js'
import { createSession, endSession } from '../repos/sessionsRepo.js'
import { createShot, deleteShot, getShotsBySession, updateShot } from '../repos/shotsRepo.js'
import { createMachine, transition, states } from '../state/sessionMachine.js'
import { randomInteger } from '../logic/randomTarget.js'
import { computeStats } from '../logic/stats.js'
import { renderSetupView } from './setupView.js'
import { renderSessionView } from './sessionView.js'
import { renderConfigView } from './configView.js'
import { renderStatsView } from './statsView.js'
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
// iOS sometimes never fires utterance onend/onerror (e.g. when the audio
// session is taken over by the microphone). Without a fallback, isSpeaking
// would stay true forever and all further voice results would be dropped.
const SPEAK_WATCHDOG_MS = 3500

export async function initApp(container) {
  const state = {
    view: 'setup', // 'setup' | 'config' | 'session' | 'stats'
    machine: createMachine(),
    clubs: [],
    settings: null,
    sessionShots: [],
    error: null,
    voiceState: VOICE_STATES.IDLE,
    voiceRecognized: false,
    countdownRemaining: 0,
  }

  let confirmTimer = null
  let countdownInterval = null
  let isSpeaking = false
  let speakWatchdog = null
  // Single shared AudioContext for feedback tones. Creating a new context per
  // shot leaks contexts (iOS kills/suspends them after a few) and contexts
  // created outside a user gesture start suspended, i.e. silent.
  let feedbackAudioContext = null

  async function loadData() {
    const [clubs, settings] = await Promise.all([getAllClubs(), getSettings()])
    state.clubs = clubs
    state.settings = settings
  }

  async function refreshSessionShots() {
    if (state.machine.context.session) {
      state.sessionShots = await getShotsBySession(state.machine.context.session.id)
    } else {
      state.sessionShots = []
    }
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

  function renderStatus() {
    const online = navigator.onLine
    const swActive = Boolean(navigator.serviceWorker?.controller)
    const status = document.createElement('div')
    status.className = 'status-bar'
    status.setAttribute('role', 'status')
    status.setAttribute('aria-live', 'polite')
    if (!online) {
      status.classList.add('offline')
      status.textContent = 'Offline – App funktioniert lokal weiter'
    } else if (swActive) {
      status.classList.add('ready')
      status.textContent = 'Offline-fähig'
    } else {
      status.classList.add('pending')
      status.textContent = 'Initialisieren …'
    }
    return status
  }

  function render() {
    container.innerHTML = ''
    container.appendChild(renderStatus())

    if (state.error) {
      const banner = document.createElement('div')
      banner.className = 'error-banner'
      banner.textContent = state.error
      container.appendChild(banner)
    }

    if (state.view === 'config') {
      container.appendChild(
        renderConfigView({
          clubs: state.clubs,
          settings: state.settings,
          voiceStatus: getAsrStatus(),
          onSaveClub: handleSaveClub,
          onDeleteClub: handleDeleteClub,
          onUpdateSettings: handleUpdateSettings,
          onToggleVoiceEnabled: handleToggleVoiceEnabled,
          onBack: () => {
            state.view = 'setup'
            render()
          },
        })
      )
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
            state.view = 'config'
            render()
          },
          onUpdateShot: handleUpdateShot,
          onDeleteShot: handleDeleteShotFromStats,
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
            state.view = 'config'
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
          state.machine = transition(state.machine, { type: 'inputValue', value })
          state.voiceRecognized = false
          startConfirmCountdown()
          announceValue(value)
          render()
        },
        onConfirmShot: handleConfirmShot,
        onCorrectShot: () => {
          clearConfirmCountdown()
          state.machine = transition(state.machine, { type: 'correctShot' })
          state.voiceRecognized = false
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
    render()
    try {
      await prepareVoiceModel(state.settings?.voiceModel ?? DEFAULT_MODEL, () => {
        state.voiceState = VOICE_STATES.LOADING
        render()
      })
      state.voiceState = VOICE_STATES.IDLE
      render()
    } catch (error) {
      state.voiceState = VOICE_STATES.ERROR
      setError(error instanceof Error ? error.message : String(error))
    }
  }

  function setVoiceState(newState) {
    state.voiceState = newState
    render()
  }

  function startVoiceCaptureIfEnabled() {
    if (!state.settings?.voiceEnabled) return
    if (state.machine.state !== states.AWAITING_RESULT) return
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
        state.voiceRecognized = true
        state.machine = transition(state.machine, { type: 'inputValue', value: String(value) })
        announceValue(value)
        startConfirmCountdown()
        render()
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

  function startConfirmCountdown() {
    clearConfirmCountdown()
    state.countdownRemaining = CONFIRM_DELAY_MS
    confirmTimer = setTimeout(() => {
      handleConfirmTimeout()
    }, CONFIRM_DELAY_MS)
    countdownInterval = setInterval(() => {
      state.countdownRemaining = Math.max(0, state.countdownRemaining - 250)
      if (state.machine.state === states.CONFIRMING_COUNTDOWN) {
        render()
      }
    }, 250)
  }

  function clearConfirmCountdown() {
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
        render()
        playConfirmationTone()
        announceTarget(nextTargetDistance)
        // Auto-advance back to hands-free listening for the next shot.
        state.machine = transition(state.machine, { type: 'beginInput' })
        startVoiceCaptureIfEnabled()
        render()
      })()
    )
  }

  function speak(text) {
    return new Promise((resolve) => {
      if (!window.speechSynthesis) {
        resolve()
        return
      }
      const finish = () => {
        if (speakWatchdog) {
          clearTimeout(speakWatchdog)
          speakWatchdog = null
        }
        isSpeaking = false
        resolve()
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
        speakWatchdog = setTimeout(finish, SPEAK_WATCHDOG_MS)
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

  async function handleStartSession({ clubId, rangeMin, rangeMax, mode }) {
    await run(
      (async () => {
        const club = state.clubs.find((c) => c.id === clubId)
        const targetDistance = randomInteger(rangeMin, rangeMax)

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
          unit: state.settings.unit,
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

  window.addEventListener('online', render)
  window.addEventListener('offline', render)
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('controllerchange', render)
  }

  await loadData()
  render()

  if (state.settings?.voiceEnabled && !window.__E2E_VOICE_MOCK__) {
    loadVoiceModelInBackground()
  }
}
