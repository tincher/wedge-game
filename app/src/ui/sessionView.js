/**
 * The running practice session: one screen per state of the session machine
 * (announcing, awaiting result, confirming, ended) with its header, display
 * block and controls.
 *
 * Markup is rebuilt per state; the awaiting-result state patches its input
 * display in place so typing never re-creates the numpad. `renderSessionView`
 * is the screen's entry point in `app.js`. All copy is resolved at call time,
 * so a language switch re-renders with the new language.
 */

import { t } from '../i18n/index.js'
import { states } from '../state/sessionMachine.js'
import { getVoiceStateLabel, VOICE_STATES } from '../voice/voiceStates.js'
import { escapeHtml } from './escapeHtml.js'

/**
 * Voice status of the session. Enabled but idle is a real state ("Sprache
 * bereit") and must be distinguishable from disabled (no line at all).
 */
function voiceStatusLabel(voiceState) {
  return getVoiceStateLabel(voiceState) || t('voiceState.ready')
}

/**
 * The voice line lives inside the display block, directly under the big
 * number: it is the second cue of a voice-first surface and must never be the
 * last DOM node below the fold. `role="status"`/`aria-live` announce state
 * changes; the dot is the non-colour cue and only pulses while listening.
 */
function renderVoiceStatus(voiceEnabled, voiceState) {
  if (!voiceEnabled) return ''
  const listening = voiceState === VOICE_STATES.LISTENING
  const error = voiceState === VOICE_STATES.ERROR
  return `
    <p class="voice-status${listening ? ' is-listening' : ''}${error ? ' error' : ''}" role="status" aria-live="polite">
      <span class="voice-dot" aria-hidden="true"></span>
      <span class="voice-status-text">${escapeHtml(voiceStatusLabel(voiceState))}</span>
    </p>
  `
}

/**
 * Permanent target slot. It is never a live region: the value only changes
 * when a new target is announced, and a state change must not re-read it.
 */
function renderTargetLine(targetDistance, unit) {
  return `<p class="target-line" aria-label="${t('session.targetLineAria', { distance: targetDistance, unit })}">${t('session.targetLine')} <span class="target-line-value">${escapeHtml(String(targetDistance))}</span> <span class="target-line-unit">${escapeHtml(unit)}</span></p>`
}

/**
 * Marks a model-guided target. It only accompanies a target that the
 * `TargetSelector` drew from the loaded model; a uniformly random target (no
 * model) never shows it.
 */
function renderModelBadge(targetSource) {
  return targetSource === 'model'
    ? `<span class="model-badge">${t('session.modelBadge')}</span>`
    : ''
}

function renderSessionHeader({ session, sessionShots }) {
  return `
    <header class="view-header session-header">
      <span class="session-meta">${escapeHtml(session.clubName)} · ${session.mode === 'carry' ? t('common.mode.carry') : t('common.mode.total')}</span>
      <span class="session-meta">${t('session.shotCount', { count: sessionShots.length })}</span>
      <button type="button" class="btn btn-secondary" id="end-session">${t('session.end')}</button>
    </header>
  `
}

/** Verdict and undo of the last saved shot; empty until one was saved. */
function renderShotFeedback({ lastSavedShot, lastShotVerdict }) {
  if (!lastSavedShot || !lastShotVerdict) return ''
  return `
    <div class="shot-feedback">
      <p class="shot-verdict${lastShotVerdict.within ? ' within' : ' outside'}" role="status">${escapeHtml(lastShotVerdict.text)}</p>
      <button type="button" class="btn btn-secondary" id="undo-shot" aria-label="${t('session.undoAria')}">${t('common.undo')}</button>
    </div>
  `
}

function renderAwaitingResultMarkup(view, input) {
  const prefilled = !input.touched && String(input.value) === String(view.targetDistance)
  return `
    ${view.header}
    <div class="session-display">
      ${renderTargetLine(view.targetDistance, view.unit)}
      ${renderModelBadge(view.targetSource)}
      <div class="display-label">${t('session.actual')}</div>
      <div class="input-display" aria-label="${t('session.actualAria', { distance: input.value || '0', unit: view.unit })}">${input.value || '0'} <span class="target-unit">${view.unit}</span></div>
      <p class="prefill-hint"${prefilled ? '' : ' hidden'}>${t('session.prefill')}</p>
      ${renderVoiceStatus(view.voiceEnabled, view.voiceState)}
      ${renderShotFeedback(view)}
    </div>
    <div class="session-controls">
      <div class="numpad">
        ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<button type="button" class="numpad-key" data-key="${n}">${n}</button>`).join('')}
        <button type="button" class="numpad-key" data-key="back">⌫</button>
        <button type="button" class="numpad-key" data-key="0">0</button>
        <button type="button" class="numpad-key" data-key="clear">C</button>
      </div>
      <div class="quick-actions">
        <button type="button" class="btn btn-secondary" data-delta="-5">−5</button>
        <button type="button" class="btn btn-secondary" data-delta="-1">−1</button>
        <button type="button" class="btn btn-secondary" data-delta="+1">+1</button>
        <button type="button" class="btn btn-secondary" data-delta="+5">+5</button>
      </div>
    </div>
    <div class="session-submit">
      <button type="button" class="btn btn-primary btn-large" id="submit-input">${t('session.next')}</button>
    </div>
  `
}

/** Rewrites only the number, its accessible name and the dependent states. */
function updateInputDisplay(el, view, input) {
  const display = el.querySelector('.input-display')
  const submitBtn = el.querySelector('#submit-input')
  const hint = el.querySelector('.prefill-hint')
  display.innerHTML = `${input.value || '0'} <span class="target-unit">${view.unit}</span>`
  display.setAttribute('aria-label', t('session.actualAria', { distance: input.value || '0', unit: view.unit }))
  submitBtn.disabled = !input.value || Number(input.value) <= 0
  // "Ziel übernommen" is only true while the value still equals the target.
  hint.hidden = input.touched || String(input.value) !== String(view.targetDistance)
}

function wireNumpad(el, view, input) {
  el.querySelectorAll('.numpad-key').forEach((button) => {
    button.addEventListener('click', () => {
      const key = button.dataset.key
      if (key === 'back') {
        if (!input.touched) {
          input.value = ''
        } else {
          input.value = input.value.slice(0, -1)
        }
        input.touched = true
      } else if (key === 'clear') {
        // Clears the actual input only – the target stays visible above.
        input.value = ''
        input.touched = true
      } else {
        if (!input.touched) {
          input.value = key
          input.touched = true
        } else {
          input.value += key
        }
      }
      updateInputDisplay(el, view, input)
    })
  })
}

function wireQuickActions(el, view, input) {
  el.querySelectorAll('.quick-actions button').forEach((button) => {
    button.addEventListener('click', () => {
      const delta = Number(button.dataset.delta)
      const value = Number(input.value || '0') + delta
      input.value = String(Math.max(0, value))
      input.touched = true
      updateInputDisplay(el, view, input)
    })
  })
}

function renderAnnouncingState(el, view) {
  el.innerHTML = `
    ${view.header}
    <div class="target-display">
      <div class="target-label">${t('session.target')}</div>
      <div class="target-value">${view.targetDistance} <span class="target-unit">${view.unit}</span></div>
      ${renderModelBadge(view.targetSource)}
      ${renderVoiceStatus(view.voiceEnabled, view.voiceState)}
    </div>
    <div class="session-actions">
      <button type="button" class="btn btn-primary btn-large" id="begin-input">${t('session.enter')}</button>
    </div>
  `
  el.querySelector('#begin-input')?.addEventListener('click', view.onBeginInput)
  el.querySelector('#end-session')?.addEventListener('click', view.onEndSession)
}

function renderAwaitingResultState(el, view) {
  // Pre-fill with the target distance so the user can adjust with ± buttons.
  // Number keys replace the pre-filled value on first use, then append as usual.
  const input = { value: view.inputValue ?? String(view.targetDistance), touched: false }
  el.innerHTML = renderAwaitingResultMarkup(view, input)

  wireNumpad(el, view, input)
  wireQuickActions(el, view, input)
  el.querySelector('#submit-input').addEventListener('click', () => {
    view.onInputValue(input.value)
  })

  el.querySelector('#undo-shot')?.addEventListener('click', view.onUndoShot)
  el.querySelector('#end-session')?.addEventListener('click', view.onEndSession)

  updateInputDisplay(el, view, input)
}

function renderConfirmingCountdownState(el, view) {
  // While the value is still being announced the countdown has not started
  // yet (countdownRemaining is 0) – show a speaking hint instead of a
  // misleading "0 seconds" countdown.
  el.innerHTML = `
    ${view.header}
    <div class="confirm-display">
      ${renderTargetLine(view.targetDistance, view.unit)}
      <div class="confirm-label">${t('session.recognized')}</div>
      <div class="confirm-value"><span class="confirm-value-number">${view.inputValue}</span> <span class="target-unit">${view.unit}</span></div>
      <div class="countdown" id="confirm-countdown">${formatCountdownText(view.countdownRemaining)}</div>
      ${renderVoiceStatus(view.voiceEnabled, view.voiceState)}
    </div>
    <div class="confirm-actions">
      <button type="button" class="btn btn-primary btn-large" id="confirm-shot">${t('session.confirm')}</button>
      <button type="button" class="btn btn-secondary btn-large" id="correct-shot">${t('session.correct')}</button>
    </div>
  `
  el.querySelector('#confirm-shot')?.addEventListener('click', view.onConfirmShot)
  el.querySelector('#correct-shot')?.addEventListener('click', view.onCorrectShot)
  el.querySelector('#end-session')?.addEventListener('click', view.onEndSession)
}

function renderConfirmingState(el, view) {
  el.innerHTML = `
    ${view.header}
    <div class="confirm-display">
      ${renderTargetLine(view.targetDistance, view.unit)}
      <div class="confirm-label">${t('session.entered')}</div>
      <div class="confirm-value"><span class="confirm-value-number">${view.inputValue}</span> <span class="target-unit">${view.unit}</span></div>
      ${renderVoiceStatus(view.voiceEnabled, view.voiceState)}
    </div>
    <div class="confirm-actions">
      <button type="button" class="btn btn-primary btn-large" id="confirm-shot">${t('session.confirm')}</button>
      <button type="button" class="btn btn-secondary btn-large" id="correct-shot">${t('session.correct')}</button>
    </div>
  `
  el.querySelector('#confirm-shot')?.addEventListener('click', view.onConfirmShot)
  el.querySelector('#correct-shot')?.addEventListener('click', view.onCorrectShot)
  el.querySelector('#end-session')?.addEventListener('click', view.onEndSession)
}

function renderSessionEndedState(el, view) {
  el.innerHTML = `
    ${view.header}
    <p class="session-ended">${t('session.ended')}</p>
  `
  el.querySelector('#end-session')?.addEventListener('click', view.onEndSession)
}

/** Fallback for a state the machine should never reach. */
function renderUnknownState(el, view) {
  el.innerHTML = view.header + `<p>${t('errors.session.unknownState')}</p>`
}

/**
 * Text of the confirm countdown. Exported so the running session can update
 * just this line while the countdown ticks (`app.js`) instead of re-rendering
 * the whole view – a full re-render four times per second replaced the
 * "Bestätigen" button node and made its colour flicker on iOS.
 *
 * @param {number} countdownRemaining - Milliseconds left in the countdown.
 * @returns {string}
 */
export function formatCountdownText(countdownRemaining) {
  const seconds = Math.ceil(countdownRemaining / 1000)
  return countdownRemaining > 0
    ? t('session.countdownSaving', { count: seconds })
    : t('session.announcing')
}

/** Per-state renderers, keyed by the machine's state name. */
const STATE_RENDERERS = {
  [states.ANNOUNCING]: renderAnnouncingState,
  [states.AWAITING_RESULT]: renderAwaitingResultState,
  [states.CONFIRMING_COUNTDOWN]: renderConfirmingCountdownState,
  [states.CONFIRMING]: renderConfirmingState,
  [states.SESSION_ENDED]: renderSessionEndedState,
}

/**
 * @param {Object} options
 * @param {{ state: string, context: object }} options.machine
 * @param {object|null} options.settings
 * @param {object[]} options.sessionShots
 * @param {string} options.voiceState
 * @param {boolean} options.voiceEnabled
 * @param {number} options.countdownRemaining
 * @param {object|null} [options.lastSavedShot]
 * @param {{ within: boolean, text: string, direction?: string, amount?: number }|null} [options.lastShotVerdict]
 * @param {() => void} options.onBeginInput
 * @param {(value: string) => void} options.onInputValue
 * @param {() => void} options.onConfirmShot
 * @param {() => void} options.onCorrectShot
 * @param {() => void} options.onEndSession
 * @param {() => void} [options.onUndoShot]
 * @returns {HTMLElement}
 */
export function renderSessionView({
  machine,
  settings,
  sessionShots,
  voiceState,
  voiceEnabled,
  countdownRemaining,
  lastSavedShot,
  lastShotVerdict,
  onBeginInput,
  onInputValue,
  onConfirmShot,
  onCorrectShot,
  onEndSession,
  onUndoShot,
}) {
  const el = document.createElement('section')
  el.className = 'view session-view'
  // Lets the running session patch text in place instead of re-rendering
  // (see updateSessionViewInPlace in app.js).
  el.dataset.state = machine.state

  const { session, targetDistance, inputValue } = machine.context
  const view = {
    unit: settings?.unit ?? 'yd',
    session,
    targetDistance,
    inputValue,
    // Which path drew the announced target ('model' | 'random' | null): the
    // badge only accompanies a model-guided target.
    targetSource: machine.context.targetSource ?? null,
    sessionShots,
    voiceState,
    voiceEnabled,
    countdownRemaining,
    lastSavedShot,
    lastShotVerdict,
    onBeginInput,
    onInputValue,
    onConfirmShot,
    onCorrectShot,
    onEndSession,
    onUndoShot,
    header: renderSessionHeader({ session, sessionShots }),
  }

  const render = STATE_RENDERERS[machine.state] ?? renderUnknownState
  render(el, view)
  return el
}
