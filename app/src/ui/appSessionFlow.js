import { t } from '../i18n/index.js'
import { createSession, endSession } from '../repos/sessionsRepo.js'
import { createShot, deleteShot, getShot, restoreShot, updateShot } from '../repos/shotsRepo.js'
import { createMachine, transition, states } from '../state/sessionMachine.js'
import { convert } from '../logic/units.js'
import { isWithinTolerance } from '../logic/stats.js'

// Undo window for a deleted shot (in-memory only; a reload drops it).
const UNDO_WINDOW_MS = 5000

/**
 * Handlers of the running session and of its summary: start, confirm, undo the
 * last shot, end, review a past session, and correct or delete shots from the
 * summary.
 *
 * The module owns the shot undo window (in memory only) and the verdict copy
 * of the shot that was just saved.
 *
 * @param {{
 *   state: object,
 *   container: Element,
 *   render: () => void,
 *   run: (promise: Promise<any>) => Promise<any>,
 *   router: object,
 *   voice: object,
 *   countdown: object,
 *   data: object,
 *   selectTarget: (clubId: string, rangeMin: number, rangeMax: number, unit: string) =>
 *     { distance: number, source: 'model'|'random' },
 *   updateSessionViewInPlace: () => void,
 *   clearShotFeedback: () => void,
 *   autoSync: () => Promise<void>,
 * }} options
 *   `run` reports a thrown error as a banner; `clearShotFeedback` drops the
 *   verdict/undo offer of the previous shot; `autoSync` is the fire-and-forget
 *   sync after a session ended; `selectTarget` is the model-guided/uniform
 *   target selector (every announcement asks it).
 */
export function createSessionFlow({
  state,
  container,
  render,
  run,
  router,
  voice,
  countdown,
  data,
  selectTarget,
  updateSessionViewInPlace,
  clearShotFeedback,
  autoSync,
}) {
  let shotUndoTimer = null

  /**
   * Resolves the failure threshold for a new session. An explicit setup
   * override is already in the session unit (absolute) or percent. Otherwise
   * the settings default applies: absolute values are converted exactly into
   * the session unit (no rounding); percent values are unit-independent.
   */
  function resolveTolerance({ toleranceMode, tolerance, unit }) {
    const mode = toleranceMode ?? state.settings.thresholdMode ?? 'absolute'
    const value =
      tolerance ??
      (mode === 'percent'
        ? state.settings.threshold
        : convert(state.settings.threshold, state.settings.thresholdUnit, unit))
    return { mode, value }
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

  /**
   * Creates the session record and starts the session view. Split from
   * `handleStartSession` so the double-tap guard and the setup re-render stay
   * one readable unit.
   */
  async function startSession({ clubId, rangeMin, rangeMax, mode, toleranceMode, tolerance }) {
    const club = state.clubs.find((c) => c.id === clubId)
    if (!club) throw new Error(t('errors.clubNotFound'))

    const sessionUnit = state.settings.unit
    // Model-guided when a model was loaded for the club, uniformly random
    // otherwise; the distance is already in the session unit.
    const { distance: targetDistance, source: targetSource } = selectTarget(
      clubId,
      rangeMin,
      rangeMax,
      sessionUnit
    )
    const resolved = resolveTolerance({ toleranceMode, tolerance, unit: sessionUnit })

    // Unlock the shared feedback AudioContext inside the user gesture.
    voice.unlockAudio()

    // Initialize and perform first TTS synchronously inside the user gesture
    // for iOS Safari, and wait for the announcement to finish before activating
    // the microphone. Starting getUserMedia while TTS is speaking makes iOS
    // switch the audio session to record mode, which silences the announcement
    // and can kill the just-started recorder.
    await voice.announceTarget(targetDistance)

    const session = await createSession({
      clubId: club.id,
      clubName: club.name,
      mode,
      rangeMin,
      rangeMax,
      unit: sessionUnit,
      toleranceMode: resolved.mode,
      tolerance: resolved.value,
      toleranceUnit: sessionUnit,
    })
    // A new session starts without a verdict/undo offer from a previous one
    // (the same app instance can start several sessions).
    clearShotFeedback()
    state.machine = transition(createMachine(), {
      type: 'startSession',
      session,
      targetDistance,
      targetSource,
    })
    // Hands-free: immediately switch to input mode and start listening.
    state.machine = transition(state.machine, { type: 'beginInput' })
    state.sessionShots = []
    voice.startCaptureIfEnabled()
    await router.navigate({ view: 'session', sessionId: session.id })
  }

  /**
   * Start of the primary setup action. A second tap while the target is
   * announced must not create a second session (spec: "Start ist gegen
   * Doppeltipp geschützt"); the setup already switched its action to
   * "Startet …" (disabled, aria-busy).
   */
  async function handleStartSession(payload) {
    if (state.starting) return
    state.starting = true
    if (state.view === 'setup') render()
    try {
      await run(startSession(payload))
    } finally {
      // Success navigates away; a failure (announcement, database) returns the
      // setup to its normal action so the user can retry.
      state.starting = false
      if (state.view === 'setup') render()
    }
  }

  /**
   * Stores the shot of the current input value. Returns null when the draft is
   * not a usable distance (no shot, no error).
   */
  async function saveCurrentShot() {
    const { session, targetDistance, inputValue } = state.machine.context
    const actualDistance = Number(inputValue)
    if (!Number.isFinite(actualDistance) || actualDistance <= 0) return null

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
    return shot
  }

  /** Draws and announces the next target and returns to hands-free input. */
  async function advanceToNextTarget(shot) {
    const { session } = state.machine.context
    await data.refreshSessionShots()

    const { distance: nextTargetDistance, source: nextTargetSource } = selectTarget(
      session.clubId,
      session.rangeMin,
      session.rangeMax,
      session.unit
    )
    state.machine = transition(state.machine, {
      type: 'timeout',
      shot,
      nextTargetDistance,
      nextTargetSource,
    })
    countdown.clearConfirmCountdown()
    // Auto-advance back to hands-free listening for the next shot.
    state.machine = transition(state.machine, { type: 'beginInput' })
    render()
    voice.playConfirmationTone()
    // Announce the new target with the microphone stopped, then restart
    // listening. Starting getUserMedia while TTS is playing makes iOS
    // switch the audio session to record mode: the announcement would be
    // silenced and the fresh recorder killed (mic stays dead afterwards).
    await voice.announceTargetMuted(nextTargetDistance)
    // The structure did not change while the target was announced; patch
    // the voice status in place instead of rebuilding the view.
    updateSessionViewInPlace()
  }

  /**
   * Auto-save of the recognized value: stores the shot, shows its verdict and
   * moves to the next target.
   */
  async function handleConfirmTimeout() {
    await run(
      (async () => {
        const shot = await saveCurrentShot()
        if (!shot) return
        await advanceToNextTarget(shot)
      })()
    )
  }

  /** Manual confirmation short-circuits the countdown. */
  async function handleConfirmShot() {
    countdown.clearConfirmCountdown()
    await handleConfirmTimeout()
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
        await data.refreshSessionShots()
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
        await voice.announceTargetMuted(targetDistance)
      })()
    )
  }

  async function handleEndSession() {
    await run(
      (async () => {
        const session = state.machine.context.session
        countdown.clearConfirmCountdown()
        voice.stopCaptureIfEnabled()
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
        void autoSync()
      })()
    )
  }

  /** Opens the summary of a session that is not in the machine context. */
  async function handleOpenSessionReview(session) {
    await run(
      (async () => {
        state.machine = createMachine(states.SESSION_ENDED, { session })
        state.sessionShots = await data.loadSessionShots(session)
        await router.navigate({ view: 'stats', sessionId: session.id })
      })()
    )
  }

  async function handleUpdateShot(id, updates) {
    await run(
      (async () => {
        await updateShot(id, updates)
        await data.refreshSessionShots()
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
        await data.refreshSessionShots()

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
        await data.refreshSessionShots()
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

  return {
    handleStartSession,
    handleConfirmShot,
    handleConfirmTimeout,
    handleUndoShot,
    handleEndSession,
    handleOpenSessionReview,
    handleUpdateShot,
    handleDeleteShotFromStats,
    handleUndoDeleteShot,
    clearShotUndo,
  }
}
