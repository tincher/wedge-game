import { states } from '../state/sessionMachine.js'

/**
 * The confirm countdown of the running session: the auto-save after the
 * recognized distance was announced, and its cancellation. The correction
 * phase lasts 5 seconds (`CONFIRM_DELAY_MS`); the undo window after saving is
 * separate and also 5 seconds.
 *
 * The countdown deliberately starts only after the announcement has finished:
 * a long number takes longer to speak, and an immediately running countdown
 * would save the shot before the user could hear and correct it.
 *
 * @param {{
 *   state: object,
 *   updateSessionViewInPlace: () => void,
 *   onConfirmTimeout: () => void,
 * }} options
 *   `onConfirmTimeout` saves the shot (see appSessionFlow.js); it is called
 *   from a timer, so the caller may bind it after this factory returned.
 */

const CONFIRM_DELAY_MS = 5000

const COUNTDOWN_TICK_MS = 250

export function createConfirmCountdown({ state, updateSessionViewInPlace, onConfirmTimeout }) {
  let confirmTimer = null
  let countdownInterval = null
  // Generation counter so only the latest announcement starts the confirm
  // countdown (a newer input while an announcement is still playing wins).
  let announceGeneration = 0

  function startConfirmCountdown() {
    clearConfirmCountdown()
    state.countdownRemaining = CONFIRM_DELAY_MS
    confirmTimer = setTimeout(() => {
      onConfirmTimeout()
    }, CONFIRM_DELAY_MS)
    countdownInterval = setInterval(() => {
      state.countdownRemaining = Math.max(0, state.countdownRemaining - COUNTDOWN_TICK_MS)
      if (state.machine.state === states.CONFIRMING_COUNTDOWN) {
        updateSessionViewInPlace()
      }
    }, COUNTDOWN_TICK_MS)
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
   * Announces the recognized value (with the microphone muted, see
   * appVoice.js) and starts the countdown only once the speech output has
   * finished.
   *
   * @param {() => Promise<void>} announce the announcement to await
   */
  async function startCountdownAfterAnnouncement(announce) {
    const generation = ++announceGeneration
    await announce()
    if (generation !== announceGeneration) return
    if (state.machine.state !== states.CONFIRMING_COUNTDOWN) return
    startConfirmCountdown()
  }

  return { startCountdownAfterAnnouncement, clearConfirmCountdown }
}
