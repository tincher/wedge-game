import { t } from '../i18n/index.js'
import {
  getVoiceStatusText,
  getSyncTestResultText,
  getSyncStatusText,
} from './configView.js'
import { formatCountdownText } from './sessionView.js'
import { VOICE_STATES, getVoiceStateLabel } from '../voice/voiceStates.js'
import { getAsrStatus } from '../voice/asr.js'

/**
 * In-place patches for the parts of a mounted screen that change without the
 * structure changing (status lines, countdown, recognized value).
 *
 * A full render for one of these values would rebuild form fields and button
 * nodes: on iOS that reverted typed settings, dropped the focus and made the
 * confirm buttons flicker. Each updater therefore only patches an existing
 * node and never re-renders as a fallback – a missing node means the screen is
 * not mounted, so there is nothing to patch.
 *
 * @param {{
 *   state: object,
 *   container: Element,
 *   render: () => void,
 * }} options
 *   `render` is only used by the session patch, and only when the mounted view
 *   no longer matches the machine state (a structural change).
 */
export function createInPlaceUpdates({ state, container, render }) {
  /**
   * Updates the settings view in place while the voice model downloads. The
   * download reports progress for every network chunk (see asr.js); a full
   * render on each chunk rebuilt the whole settings form and dropped the focus.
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
   * settings, so a failed test reverted the typed URL and lost the focus.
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
   * same reason as the connection-test result above.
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
   * Re-renders only the credential block of the sync screen (auth mode
   * discovery, sign-in state). A full render would rebuild the server URL field
   * the user may be typing into.
   */
  function updateAuthSectionInPlace() {
    const view = container.querySelector?.('.sync-view')
    if (!view?.updateAuthSection) return
    view.updateAuthSection()
  }

  /**
   * Patches only the session's voice line. Switching from "starting" to
   * "listening" must not touch the countdown or the buttons – a full session
   * patch here would overwrite the announcement placeholder of a running
   * countdown with the next value.
   */
  function updateSessionVoiceStatusInPlace() {
    const voiceEl = container.querySelector?.('.session-view .voice-status')
    if (!voiceEl) return
    const voiceText = getVoiceStateLabel(state.voiceState) || t('voiceState.ready')
    const textEl = voiceEl.querySelector('.voice-status-text') ?? voiceEl
    if (textEl.textContent !== voiceText) textEl.textContent = voiceText
    voiceEl.classList.toggle('is-listening', state.voiceState === VOICE_STATES.LISTENING)
    voiceEl.classList.toggle('error', state.voiceState === VOICE_STATES.ERROR)
  }

  /**
   * Updates the running session view in place. The recognized/corrected value,
   * the countdown line, the shot counter and the voice status are all plain
   * text; rebuilding the view for them replaced the "Bestätigen" and
   * "Korrigieren" button nodes, which made their colour flicker on iOS. Only a
   * state change (different view structure) needs a full render.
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
    updateSessionVoiceStatusInPlace()
  }

  return {
    updateVoiceStatusInPlace,
    updateSessionVoiceStatusInPlace,
    updateSyncTestResultInPlace,
    updateSyncStatusInPlace,
    updateAuthSectionInPlace,
    updateSessionViewInPlace,
  }
}
