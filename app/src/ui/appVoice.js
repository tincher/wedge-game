import { i18n, t } from '../i18n/index.js'
import { speechTag } from '../i18n/speech.js'
import { transition, states } from '../state/sessionMachine.js'
import {
  VOICE_STATES,
  getVoiceModel,
  selectVoiceModelKey,
} from '../voice/voiceStates.js'
import { isVoiceModelCached } from '../voice/asr.js'
import {
  loadVoiceRuntime,
  startCapture,
  stopCapture,
  isCaptureActive,
} from '../voice/voiceRuntime.js'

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

/**
 * Voice input and speech output of the running session.
 *
 * Hands-free listening (continuous capture), the German announcement of target
 * and recognized distance, the confirmation tone, and the iOS-specific dance
 * around the shared audio session: TTS and the microphone must never run at
 * the same time, so an announcement always stops the capture first and
 * restarts it afterwards.
 *
 * @param {{
 *   state: object,
 *   render: () => void,
 *   setError: (message: string) => void,
 *   updateSessionViewInPlace: () => void,
 *   updateSessionVoiceStatusInPlace: () => void,
 *   updateVoiceStatusInPlace: () => void,
 *   countdown: { startCountdownAfterAnnouncement: Function, clearConfirmCountdown: Function },
 *   clearShotFeedback: () => void,
 * }} options
 */
export function createVoiceController({
  state,
  render,
  setError,
  updateSessionViewInPlace,
  updateSessionVoiceStatusInPlace,
  updateVoiceStatusInPlace,
  countdown,
  clearShotFeedback,
}) {
  let isSpeaking = false
  let speakWatchdog = null
  let speakHardCap = null
  // Single shared AudioContext for feedback tones. Creating a new context per
  // shot leaks contexts (iOS kills/suspends them after a few) and contexts
  // created outside a user gesture start suspended, i.e. silent.
  let feedbackAudioContext = null

  function reportRuntimeError(error) {
    state.voiceState = VOICE_STATES.ERROR
    setError(error instanceof Error ? error.message : String(error))
    updateVoiceStatusInPlace()
  }

  /** Downloaded model keys as the app state knows them (E2E mock wins). */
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

  function unlockAudio() {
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

  function clearSpeakTimers() {
    if (speakWatchdog) {
      clearTimeout(speakWatchdog)
      speakWatchdog = null
    }
    if (speakHardCap) {
      clearTimeout(speakHardCap)
      speakHardCap = null
    }
  }

  /**
   * Watchdog for iOS, which sometimes never fires onend/onerror (e.g. when the
   * audio session is taken over by the microphone). It only finishes when TTS
   * reports itself as silent, and re-arms otherwise: a long number takes longer
   * than one interval, and cutting the announcement off mid-sentence would let
   * the mic restart while iOS still plays audio – the recorder gets killed.
   */
  function watchUtterance(finish) {
    const arm = () => {
      speakWatchdog = setTimeout(() => {
        if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
          arm()
        } else {
          finish()
        }
      }, SPEAK_WATCHDOG_MS)
    }
    arm()
  }

  /** Builds the utterance of the active UI language and voice. */
  function createUtterance(text) {
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = speechTag(i18n.language)
    const voices = window.speechSynthesis.getVoices()
    const languagePrefix = String(utterance.lang).split('-')[0]
    const matchingVoice = voices.find((v) => v.lang.startsWith(languagePrefix))
    if (matchingVoice) utterance.voice = matchingVoice
    return utterance
  }

  /**
   * Speaks one announcement and resolves when the output is done.
   *
   * The utterance is initialized and spoken synchronously (inside the user
   * gesture at session start, see appSessionFlow.js) for iOS Safari.
   */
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
        clearSpeakTimers()
        isSpeaking = false
        resolve()
      }
      try {
        window.speechSynthesis.cancel()
        isSpeaking = true
        const utterance = createUtterance(text)
        utterance.onend = finish
        utterance.onerror = finish
        // Fallback in case iOS never fires onend/onerror.
        watchUtterance(finish)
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
        (state.machine.state === states.AWAITING_RESULT ||
          state.machine.state === states.CONFIRMING_COUNTDOWN)
      ) {
        startCaptureIfEnabled()
      }
    }
  }

  function announceValueMuted(value) {
    return announceWhileMuted(() => announceValue(value))
  }

  function announceTargetMuted(distance) {
    return announceWhileMuted(() => announceTarget(distance))
  }

  function isAwaitingOrConfirming() {
    return (
      state.machine.state === states.AWAITING_RESULT ||
      state.machine.state === states.CONFIRMING_COUNTDOWN
    )
  }

  /**
   * Handles one recognized distance: patches the value into the machine and the
   * view, then announces it and lets the countdown run afterwards.
   */
  function handleRecognition({ value, transcript }) {
    if (isSpeaking) return
    if (!isAwaitingOrConfirming()) return
    // A second/duplicate result during the countdown is a correction of the
    // same view: patch the value and countdown line in place so the
    // "Bestätigen"/"Korrigieren" buttons keep their nodes (a full render
    // per recognized result made them flicker on iOS).
    const wasConfirmingCountdown = state.machine.state === states.CONFIRMING_COUNTDOWN
    state.voiceRecognized = true
    // Stop a possibly running countdown immediately; the new one starts
    // after the announcement finished (see startCountdownAfterAnnouncement).
    countdown.clearConfirmCountdown()
    clearShotFeedback()
    state.machine = transition(state.machine, { type: 'inputValue', value: String(value) })
    if (wasConfirmingCountdown) {
      updateSessionViewInPlace()
    } else {
      render()
    }
    // The recorder must be stopped while the value is announced: iOS hands the
    // audio session to speech output, which kills the active MediaRecorder and
    // silences the utterance. Capture restarts after the announcement (see
    // announceWhileMuted). The countdown starts only once the announcement is
    // done, so long numbers leave enough time to correct.
    void countdown.startCountdownAfterAnnouncement(() => announceValueMuted(value))
    if (typeof window !== 'undefined') {
      console.info(`[voice] recognized "${transcript}" → ${value}`)
    }
  }

  function handlePartialResult({ transcript }) {
    if (!isAwaitingOrConfirming()) return
    state.voiceState = VOICE_STATES.LISTENING
    // Expose partial transcript for debugging / UI extensions.
    if (typeof window !== 'undefined') {
      window.__lastPartialTranscript = transcript
    }
  }

  function handleCaptureError(error) {
    state.voiceState = VOICE_STATES.ERROR
    setError(error.message)
    render()
  }

  /**
   * Starts hands-free listening for the running session. A second request
   * while the speech stack is being loaded (route re-render, resume) is a
   * no-op, and so is a start while a capture is already active.
   */
  function startCaptureIfEnabled() {
    if (!state.settings?.voiceEnabled) return
    if (!isAwaitingOrConfirming()) return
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
    // Loading the stack and asking for the microphone are not listening. The
    // recorder reports back through onListening once it actually runs.
    state.voiceState = VOICE_STATES.STARTING
    updateVoiceStatusInPlace()

    // The speech stack is imported lazily. Waiting for it here is safe for
    // iOS: the announcement already ran inside the user gesture (see
    // appSessionFlow.js), and the microphone starts after TTS either way.
    loadVoiceRuntime()
      .then(() => {
        state.voiceStarting = false
        if (!state.settings?.voiceEnabled) return
        if (!isAwaitingOrConfirming()) return
        if (isCaptureActive()) return

        startCapture({
          rangeMin,
          rangeMax,
          modelKey: selected.key,
          lang: selected.lang,
          onPartialResult: handlePartialResult,
          onResult: handleRecognition,
          onError: handleCaptureError,
          onListening: () => {
            if (!isAwaitingOrConfirming()) return
            state.voiceState = VOICE_STATES.LISTENING
            // Patch only the voice line: the countdown must keep its own text.
            updateSessionVoiceStatusInPlace()
          },
        })
      })
      .catch((error) => {
        state.voiceStarting = false
        if (error?.code === 'model-missing') {
          showMissingVoiceModelError()
          return
        }
        state.voiceState = VOICE_STATES.ERROR
        setError(error instanceof Error ? error.message : String(error))
        render()
      })
  }

  function stopCaptureIfEnabled() {
    if (!state.settings?.voiceEnabled) return
    // A no-op until the speech stack is loaded (see voiceRuntime.js).
    stopCapture()
    state.voiceState = VOICE_STATES.IDLE
  }

  function setIdle() {
    state.voiceState = VOICE_STATES.IDLE
    updateVoiceStatusInPlace()
  }

  /** Loads the runtime (ASR bundle) first, then the cached model archive. */
  async function loadModelInBackground() {
    const selected = selectedVoiceModel()
    if (!selected) {
      // No downloaded model: nothing to load and nothing to download.
      state.voiceState = VOICE_STATES.IDLE
      updateVoiceStatusInPlace()
      return
    }
    if (window.__E2E_VOICE_MOCK__ === true) {
      state.voiceState = VOICE_STATES.IDLE
      updateVoiceStatusInPlace()
      return
    }
    if (!(await isVoiceModelCached(selected.key))) {
      // Recognition never downloads implicitly: only the model list's button
      // downloads an archive.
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
      const loading = voice.prepareVoiceModel(selected.key, () => {
        state.voiceState = VOICE_STATES.LOADING
        updateVoiceStatusInPlace()
      })
      await loading
      state.voiceState = VOICE_STATES.IDLE
      updateVoiceStatusInPlace()
    } catch (error) {
      reportRuntimeError(error)
    }
  }

  /** Loads the runtime only (the E2E mock supplies its own model). */
  function ensureRuntime() {
    loadVoiceRuntime().catch(reportRuntimeError)
  }

  /**
   * Warms the speech stack at startup so the first session start does not wait
   * for the 13 MB import. With voice disabled nothing is imported at all; the
   * model archive is only fetched for an explicitly enabled voice.
   */
  function warmUp() {
    loadVoiceRuntime().catch(reportRuntimeError)
    if (!window.__E2E_VOICE_MOCK__) loadModelInBackground()
  }

  return {
    startCaptureIfEnabled,
    stopCaptureIfEnabled,
    announceValueMuted,
    announceTarget,
    announceTargetMuted,
    unlockAudio,
    playConfirmationTone,
    loadModelInBackground,
    ensureRuntime,
    setIdle,
    warmUp,
  }
}
