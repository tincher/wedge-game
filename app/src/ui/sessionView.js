import { states } from '../state/sessionMachine.js'
import { getVoiceStateLabel, VOICE_STATES } from '../voice/voiceInput.js'

/**
 * Text of the confirm countdown. Exported so the running session can update
 * just this line while the countdown ticks (`app.js`) instead of re-rendering
 * the whole view – a full re-render four times per second replaced the
 * "Bestätigen" button node and made its colour flicker on iOS.
 */
export function formatCountdownText(countdownRemaining) {
  const seconds = Math.ceil(countdownRemaining / 1000)
  return countdownRemaining > 0
    ? `Wird in ${seconds} Sekunde${seconds === 1 ? '' : 'n'} gespeichert …`
    : 'Ansage läuft …'
}

export function renderSessionView({
  machine,
  settings,
  sessionShots,
  voiceState,
  voiceEnabled,
  countdownRemaining,
  onBeginInput,
  onInputValue,
  onConfirmShot,
  onCorrectShot,
  onUndoShot,
  onEndSession,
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
      <span class="session-meta">${session.clubName} · ${session.mode === 'carry' ? 'Carry' : 'Total'}</span>
      <span class="session-meta">${sessionShots.length} Schläge</span>
    </header>
  `

  function renderEndSessionButton() {
    return `<button type="button" class="btn btn-secondary" id="end-session">Beenden</button>`
  }

  if (machine.state === states.ANNOUNCING) {
    el.innerHTML = `
      ${header}
      <div class="target-display">
        <div class="target-label">Ziel-Distanz</div>
        <div class="target-value">${targetDistance} <span class="target-unit">${unit}</span></div>
      </div>
      <div class="session-actions">
        <button type="button" class="btn btn-primary btn-large" id="begin-input">Eingeben</button>
        <div class="secondary-actions">
          <button type="button" class="btn btn-secondary" id="undo-shot" ${sessionShots.length === 0 ? 'disabled' : ''}>↩ Rückgängig</button>
          ${renderEndSessionButton()}
        </div>
      </div>
      ${voiceEnabled && voiceState && voiceState !== VOICE_STATES.IDLE ? `<p class="voice-status">${getVoiceStateLabel(voiceState)}</p>` : ''}
    `
    el.querySelector('#begin-input')?.addEventListener('click', onBeginInput)
    el.querySelector('#undo-shot')?.addEventListener('click', onUndoShot)
    el.querySelector('#end-session')?.addEventListener('click', onEndSession)
    return el
  }

  if (machine.state === states.AWAITING_RESULT) {
    // Pre-fill with the target distance so the user can adjust with ± buttons.
    // Number keys replace the pre-filled value on first use, then append as usual.
    let currentInput = inputValue ?? String(targetDistance)
    let touched = false

    el.innerHTML = `
      ${header}
      <div class="input-display">${currentInput} <span class="target-unit">${unit}</span></div>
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
      <button type="button" class="btn btn-primary btn-large" id="submit-input">Weiter</button>
      <div class="secondary-actions">
        ${renderEndSessionButton()}
      </div>
      ${voiceEnabled && voiceState && voiceState !== VOICE_STATES.IDLE ? `<p class="voice-status">${getVoiceStateLabel(voiceState)}</p>` : ''}
    `

    const display = el.querySelector('.input-display')
    const submitBtn = el.querySelector('#submit-input')

    function updateDisplay() {
      display.innerHTML = `${currentInput || '0'} <span class="target-unit">${unit}</span>`
      submitBtn.disabled = !currentInput || Number(currentInput) <= 0
    }

    el.querySelectorAll('.numpad-key').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.key
        if (key === 'back') {
          if (!touched) {
            currentInput = ''
            touched = true
          } else {
            currentInput = currentInput.slice(0, -1)
          }
        } else if (key === 'clear') {
          currentInput = String(targetDistance)
          touched = false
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
        <div class="confirm-label">Erkannte Distanz</div>
        <div class="confirm-value"><span class="confirm-value-number">${inputValue}</span> <span class="target-unit">${unit}</span></div>
        <div class="countdown" id="confirm-countdown">${formatCountdownText(countdownRemaining)}</div>
      </div>
      <div class="confirm-actions">
        <button type="button" class="btn btn-primary btn-large" id="confirm-shot">Bestätigen</button>
        <button type="button" class="btn btn-secondary btn-large" id="correct-shot">Korrigieren</button>
      </div>
      <div class="secondary-actions">
        ${renderEndSessionButton()}
      </div>
      ${voiceEnabled && voiceState && voiceState !== VOICE_STATES.IDLE ? `<p class="voice-status">${getVoiceStateLabel(voiceState)}</p>` : ''}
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
        <div class="confirm-label">Eingegebene Distanz</div>
        <div class="confirm-value"><span class="confirm-value-number">${inputValue}</span> <span class="target-unit">${unit}</span></div>
      </div>
      <div class="confirm-actions">
        <button type="button" class="btn btn-primary btn-large" id="confirm-shot">Bestätigen</button>
        <button type="button" class="btn btn-secondary btn-large" id="correct-shot">Korrigieren</button>
      </div>
      <div class="secondary-actions">
        ${renderEndSessionButton()}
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
      <p class="session-ended">Session beendet.</p>
      <div class="secondary-actions">
        ${renderEndSessionButton()}
      </div>
    `
    el.querySelector('#end-session')?.addEventListener('click', onEndSession)
    return el
  }

  // Fallback for unexpected states
  el.innerHTML = header + '<p>Unbekannter Zustand</p>'
  return el
}
