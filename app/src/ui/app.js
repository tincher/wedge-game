import { getAllClubs, createClub, updateClub, deleteClub } from '../repos/clubsRepo.js'
import { getSettings, updateSettings } from '../repos/settingsRepo.js'
import { createSession, endSession } from '../repos/sessionsRepo.js'
import { createShot, deleteShot, getShotsBySession } from '../repos/shotsRepo.js'
import { createMachine, transition, states } from '../state/sessionMachine.js'
import { randomInteger } from '../logic/randomTarget.js'
import { computeStats } from '../logic/stats.js'
import { renderSetupView } from './setupView.js'
import { renderSessionView } from './sessionView.js'
import { renderConfigView } from './configView.js'
import { renderStatsView } from './statsView.js'
import {
  prepareVoiceModel,
  startVoiceCapture,
  stopVoiceCapture,
  getVoiceStateLabel,
  VOICE_STATES,
  DEFAULT_MODEL,
} from '../voice/voiceInput.js'
import { getAsrStatus } from '../voice/asr.js'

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
  }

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
          onVoiceModelChange: handleVoiceModelChange,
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

    // session view handles announcing / awaiting-result / confirming / session-ended
    container.appendChild(
      renderSessionView({
        machine: state.machine,
        settings: state.settings,
        sessionShots: state.sessionShots,
        voiceState: state.voiceState,
        voiceEnabled: Boolean(state.settings?.voiceEnabled),
        onBeginInput: () => {
          state.machine = transition(state.machine, { type: 'beginInput' })
          render()
        },
        onInputValue: (value) => {
          state.machine = transition(state.machine, { type: 'inputValue', value })
          state.voiceRecognized = false
          render()
        },
        onConfirmShot: handleConfirmShot,
        onCorrectShot: () => {
          state.machine = transition(state.machine, { type: 'correctShot' })
          state.voiceRecognized = false
          render()
        },
        onUndoShot: handleUndoShot,
        onEndSession: handleEndSession,
        onVoiceButtonClick: handleVoiceButtonClick,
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

  async function handleVoiceModelChange(model) {
    await run(
      (async () => {
        state.settings = await updateSettings({ voiceModel: model })
        if (state.settings.voiceEnabled && !window.__E2E_VOICE_MOCK__) {
          loadVoiceModelInBackground()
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

  async function handleVoiceButtonClick() {
    if (state.voiceState === VOICE_STATES.LISTENING) {
      setVoiceState(VOICE_STATES.RECOGNIZING)
      stopVoiceCapture()
      return
    }

    if (state.voiceState === VOICE_STATES.RECOGNIZING) return

    const session = state.machine.context.session
    const rangeMin = session?.rangeMin ?? 1
    const rangeMax = session?.rangeMax ?? 999

    try {
      if (getAsrStatus().state !== 'ready' && !window.__E2E_VOICE_MOCK__) {
        setVoiceState(VOICE_STATES.LOADING)
        await prepareVoiceModel(state.settings?.voiceModel ?? DEFAULT_MODEL, () => {
          setVoiceState(VOICE_STATES.LOADING)
        })
      }

      startVoiceCapture({
        rangeMin,
        rangeMax,
        onStatus: (status) => setVoiceState(status),
        onResult: ({ value }) => {
          state.voiceRecognized = true
          state.machine = transition(state.machine, { type: 'inputValue', value: String(value) })
          announceConfirmation(value)
          render()
        },
        onError: (error) => {
          state.voiceState = VOICE_STATES.ERROR
          setError(error.message)
        },
      })
    } catch (error) {
      state.voiceState = VOICE_STATES.ERROR
      setError(error instanceof Error ? error.message : String(error))
    }
  }

  function announceConfirmation(value) {
    if (!window.speechSynthesis) return
    try {
      window.speechSynthesis.cancel()
      const unit = state.settings?.unit ?? 'yd'
      const utterance = new SpeechSynthesisUtterance(`${value} ${unit} – bestätigen?`)
      utterance.lang = state.settings?.ttsLang ?? 'de-DE'
      const voices = window.speechSynthesis.getVoices()
      const deVoice = voices.find((v) => v.lang.startsWith('de'))
      if (deVoice) utterance.voice = deVoice
      window.speechSynthesis.speak(utterance)
    } catch {
      // TTS is best-effort.
    }
  }

  async function handleStartSession({ clubId, rangeMin, rangeMax, mode }) {
    await run(
      (async () => {
        const club = state.clubs.find((c) => c.id === clubId)
        const targetDistance = randomInteger(rangeMin, rangeMax)

        // Initialize and perform first TTS synchronously inside the user gesture for iOS Safari.
        announceTarget(targetDistance)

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
        state.view = 'session'
        state.sessionShots = []
        render()
      })()
    )
  }

  async function handleConfirmShot() {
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
          type: 'confirmShot',
          shot,
          nextTargetDistance,
        })
        render()
        announceTarget(nextTargetDistance)
      })()
    )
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
        await endSession(session.id)
        state.machine = transition(state.machine, { type: 'endSession' })
        state.view = 'stats'
        render()
      })()
    )
  }

  function announceTarget(distance) {
    if (!window.speechSynthesis) return
    try {
      window.speechSynthesis.cancel()
      const unit = state.settings?.unit ?? 'yd'
      const utterance = new SpeechSynthesisUtterance(`${distance} ${unit}`)
      utterance.lang = state.settings?.ttsLang ?? 'de-DE'
      const voices = window.speechSynthesis.getVoices()
      const deVoice = voices.find((v) => v.lang.startsWith('de'))
      if (deVoice) {
        utterance.voice = deVoice
      }
      window.speechSynthesis.speak(utterance)
    } catch {
      // TTS is best-effort; visual display is the primary source.
    }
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
