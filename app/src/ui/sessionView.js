import { states } from '../state/sessionMachine.js'
import { getVoiceStateLabel, VOICE_STATES } from '../voice/voiceStates.js'
import { escapeHtml } from './escapeHtml.js'
import { t } from '../i18n/index.js'

/**
 * Text of the confirm countdown. Exported so the running session can update
 * just this line while the countdown ticks (`app.js`) instead of re-rendering
 * the whole view – a full re-render four times per second replaced the
 * "Bestätigen" button node and made its colour flicker on iOS.
 */
export function formatCountdownText(countdownRemaining) {
  const seconds = Math.ceil(countdownRemaining / 1000)
  return countdownRemaining > 0
    ? t('session.countdownSaving', { count: seconds })
    : t('session.announcing')
}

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
  const aria = t('session.targetLineAria', {
    distance: String(targetDistance),
    unit,
  })
  return `<p class="target-line" aria-label="${escapeHtml(aria)}">${t('session.targetLine')} <span class="target-line-value">${escapeHtml(String(targetDistance))}</span> <span class="target-line-unit">${escapeHtml(unit)}</span></p>`
}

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

  const unit = settings?.unit ?? 'yd'
  const { session, targetDistance, inputValue } = machine.context

  const header = `
    <header class="view-header session-header">
      <span class="session-meta">${escapeHtml(
        t('session.clubAndMode', {
          club: session.clubName,
          mode: session.mode === 'carry' ? t('common.mode.carry') : t('common.mode.total'),
        })
      )}</span>
      <span class="session-meta">${t('session.shotCount', { count: sessionShots.length })}</span>
      <button type="button" class="btn btn-secondary" id="end-session">${t('session.end')}</button>
    </header>
  `

  if (machine.state === states.ANNOUNCING) {
    el.innerHTML = `
      ${header}
      <div class="target-display">
        <div class="target-label">${t('session.target')}</div>
        <div class="target-value">${targetDistance} <span class="target-unit">${unit}</span></div>
        ${renderVoiceStatus(voiceEnabled, voiceState)}
      </div>
      <div class="session-actions">
        <button type="button" class="btn btn-primary btn-large" id="begin-input">${t('session.enter')}</button>
      </div>
    `
    el.querySelector('#begin-input')?.addEventListener('click', onBeginInput)
    el.querySelector('#end-session')?.addEventListener('click', onEndSession)
    return el
  }

  if (machine.state === states.AWAITING_RESULT) {
    // Pre-fill with the target distance so the user can adjust with ± buttons.
    // Number keys replace the pre-filled value on first use, then append as usual.
    let currentInput = inputValue ?? String(targetDistance)
    let touched = false
    const prefilled = !touched && String(currentInput) === String(targetDistance)
    const feedback =
      lastSavedShot && lastShotVerdict
        ? `
          <div class="shot-feedback">
            <p class="shot-verdict${lastShotVerdict.within ? ' within' : ' outside'}" role="status">${escapeHtml(lastShotVerdict.text)}</p>
            <button type="button" class="btn btn-secondary" id="undo-shot" aria-label="${t('session.undoAria')}">${t('common.undo')}</button>
          </div>
        `
        : ''

    el.innerHTML = `
      ${header}
      <div class="session-display">
        ${renderTargetLine(targetDistance, unit)}
        <div class="display-label">${t('session.actual')}</div>
        <div class="input-display" aria-label="${escapeHtml(
          t('session.actualAria', { distance: String(currentInput || '0'), unit })
        )}">${currentInput || '0'} <span class="target-unit">${unit}</span></div>
        <p class="prefill-hint"${prefilled ? '' : ' hidden'}>${t('session.prefill')}</p>
        ${renderVoiceStatus(voiceEnabled, voiceState)}
        ${feedback}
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

    const display = el.querySelector('.input-display')
    const submitBtn = el.querySelector('#submit-input')
    const hint = el.querySelector('.prefill-hint')

    function updateDisplay() {
      display.innerHTML = `${currentInput || '0'} <span class="target-unit">${unit}</span>`
      display.setAttribute(
        'aria-label',
        t('session.actualAria', { distance: currentInput || '0', unit })
      )
      submitBtn.disabled = !currentInput || Number(currentInput) <= 0
      // "Ziel übernommen" is only true while the value still equals the target.
      hint.hidden = touched || String(currentInput) !== String(targetDistance)
    }

    el.querySelectorAll('.numpad-key').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.key
        if (key === 'back') {
          if (!touched) {
            currentInput = ''
          } else {
            currentInput = currentInput.slice(0, -1)
          }
          touched = true
        } else if (key === 'clear') {
          // Clears the actual input only – the target stays visible above.
          currentInput = ''
          touched = true
        } else {
          if (!touched) {
            currentInput = key
            touched = true
          } else {
            currentInput += key
          }
        }
        updateDisplay()
      })
    })

    el.querySelectorAll('.quick-actions button').forEach((btn) => {
      btn.addEventListener('click', () => {
        const delta = Number(btn.dataset.delta)
        const value = Number(currentInput || '0') + delta
        currentInput = String(Math.max(0, value))
        touched = true
        updateDisplay()
      })
    })

    submitBtn.addEventListener('click', () => {
      onInputValue(currentInput)
    })

    el.querySelector('#undo-shot')?.addEventListener('click', onUndoShot)
    el.querySelector('#end-session')?.addEventListener('click', onEndSession)

    updateDisplay()
    return el
  }

  if (machine.state === states.CONFIRMING_COUNTDOWN) {
    // While the value is still being announced the countdown has not started
    // yet (countdownRemaining is 0) – show a speaking hint instead of a
    // misleading "0 seconds" countdown.
    el.innerHTML = `
      ${header}
      <div class="confirm-display">
        ${renderTargetLine(targetDistance, unit)}
        <div class="confirm-label">${t('session.recognized')}</div>
        <div class="confirm-value"><span class="confirm-value-number">${inputValue}</span> <span class="target-unit">${unit}</span></div>
        <div class="countdown" id="confirm-countdown">${formatCountdownText(countdownRemaining)}</div>
        ${renderVoiceStatus(voiceEnabled, voiceState)}
      </div>
      <div class="confirm-actions">
        <button type="button" class="btn btn-primary btn-large" id="confirm-shot">${t('session.confirm')}</button>
        <button type="button" class="btn btn-secondary btn-large" id="correct-shot">${t('session.correct')}</button>
      </div>
    `
    el.querySelector('#confirm-shot')?.addEventListener('click', onConfirmShot)
    el.querySelector('#correct-shot')?.addEventListener('click', onCorrectShot)
    el.querySelector('#end-session')?.addEventListener('click', onEndSession)
    return el
  }

  if (machine.state === states.CONFIRMING) {
    el.innerHTML = `
      ${header}
      <div class="confirm-display">
        ${renderTargetLine(targetDistance, unit)}
        <div class="confirm-label">${t('session.entered')}</div>
        <div class="confirm-value"><span class="confirm-value-number">${inputValue}</span> <span class="target-unit">${unit}</span></div>
        ${renderVoiceStatus(voiceEnabled, voiceState)}
      </div>
      <div class="confirm-actions">
        <button type="button" class="btn btn-primary btn-large" id="confirm-shot">${t('session.confirm')}</button>
        <button type="button" class="btn btn-secondary btn-large" id="correct-shot">${t('session.correct')}</button>
      </div>
    `
    el.querySelector('#confirm-shot')?.addEventListener('click', onConfirmShot)
    el.querySelector('#correct-shot')?.addEventListener('click', onCorrectShot)
    el.querySelector('#end-session')?.addEventListener('click', onEndSession)
    return el
  }

  if (machine.state === states.SESSION_ENDED) {
    el.innerHTML = `
      ${header}
      <p class="session-ended">${t('session.ended')}</p>
    `
    el.querySelector('#end-session')?.addEventListener('click', onEndSession)
    return el
  }

  // Fallback for unexpected states
  el.innerHTML = header + `<p>${t('errors.session.unknownState')}</p>`
  return el
}
