import { describe, it, expect, vi } from 'vitest'
import { renderSessionView, formatCountdownText } from './sessionView.js'
import { states } from '../state/sessionMachine.js'
import { VOICE_STATES } from '../voice/voiceStates.js'
import { changeLanguage } from '../i18n/index.js'

function render(props) {
  return renderSessionView({
    machine: {
      state: states.AWAITING_RESULT,
      context: { session: { clubName: 'SW', mode: 'carry' }, targetDistance: 75, inputValue: null },
    },
    settings: { unit: 'yd' },
    sessionShots: [],
    voiceState: VOICE_STATES.IDLE,
    voiceEnabled: true,
    countdownRemaining: 0,
    onBeginInput: vi.fn(),
    onInputValue: vi.fn(),
    onConfirmShot: vi.fn(),
    onCorrectShot: vi.fn(),
    onEndSession: vi.fn(),
    ...props,
  })
}

const ALL_STATES = [
  states.ANNOUNCING,
  states.AWAITING_RESULT,
  states.CONFIRMING_COUNTDOWN,
  states.CONFIRMING,
  states.SESSION_ENDED,
]

function stateMachine(state) {
  return {
    state,
    context: { session: { clubName: 'SW', mode: 'carry' }, targetDistance: 75, inputValue: '73' },
  }
}

describe('sessionView', () => {
  it('shows the end-session button in awaiting-result', () => {
    const el = render()
    expect(el.querySelector('#end-session')).not.toBeNull()
  })

  it('shows the end-session button in announcing', () => {
    const el = render({
      machine: { state: states.ANNOUNCING, context: { session: { clubName: 'SW', mode: 'carry' }, targetDistance: 75, inputValue: null } },
    })
    expect(el.querySelector('#end-session')).not.toBeNull()
  })

  it('keeps "Beenden" in the session header in every state', () => {
    for (const state of ALL_STATES) {
      const el = render({ machine: stateMachine(state) })
      const button = el.querySelector('#end-session')
      expect(button, state).not.toBeNull()
      expect(button.parentElement.classList.contains('session-header'), state).toBe(true)
      expect(el.querySelector('.secondary-actions'), state).toBeNull()
      expect(button.closest('.confirm-actions, .session-actions, .numpad'), state).toBeNull()
    }
  })

  it('keeps the hit count as the second session-meta in the header', () => {
    const el = render({ sessionShots: [{ id: 'a' }, { id: 'b' }] })
    const metas = el.querySelectorAll('.session-meta')
    expect(metas).toHaveLength(2)
    expect(metas[0].textContent).toBe('SW · Carry')
    expect(metas[1].textContent).toBe('2 Schläge')
  })

  it('renders announcing without the unreachable undo action', () => {
    const el = render({ machine: stateMachine(states.ANNOUNCING) })
    expect(el.querySelector('#undo-shot')).toBeNull()
    expect(el.textContent).not.toContain('Rückgängig')
  })

  it('shows countdown and recognized value in confirming-countdown', () => {
    const el = render({
      machine: { state: states.CONFIRMING_COUNTDOWN, context: { session: { clubName: 'SW', mode: 'carry' }, targetDistance: 75, inputValue: '73' } },
      countdownRemaining: 4500,
    })
    expect(el.textContent).toContain('73')
    expect(el.textContent).toContain('Wird in 5 Sekunden gespeichert')
  })

  it('shows a speaking hint instead of a countdown while the announcement is still running', () => {
    const el = render({
      machine: { state: states.CONFIRMING_COUNTDOWN, context: { session: { clubName: 'SW', mode: 'carry' }, targetDistance: 75, inputValue: '73' } },
      countdownRemaining: 0,
    })
    expect(el.textContent).toContain('Ansage läuft')
    expect(el.textContent).not.toContain('Wird in')
  })

  it('formats the countdown text and exposes it for in-place updates', () => {
    expect(formatCountdownText(3000)).toBe('Wird in 3 Sekunden gespeichert …')
    expect(formatCountdownText(1000)).toBe('Wird in 1 Sekunde gespeichert …')
    expect(formatCountdownText(0)).toBe('Ansage läuft …')

    // The running session updates only this node while the countdown ticks;
    // its stable id keeps the "Bestätigen" button from being re-rendered.
    const el = render({
      machine: { state: states.CONFIRMING_COUNTDOWN, context: { session: { clubName: 'SW', mode: 'carry' }, targetDistance: 75, inputValue: '73' } },
      countdownRemaining: 2000,
    })
    const countdown = el.querySelector('#confirm-countdown')
    expect(countdown).not.toBeNull()
    expect(countdown.textContent).toBe('Wird in 2 Sekunden gespeichert …')
  })

  it('shows voice listening status in awaiting-result', () => {
    const el = render({ voiceState: VOICE_STATES.LISTENING })
    expect(el.textContent).toContain('Hört zu')
  })

  it('calls onEndSession when the end button is clicked', () => {
    const onEndSession = vi.fn()
    const el = render({ onEndSession })
    el.querySelector('#end-session').click()
    expect(onEndSession).toHaveBeenCalled()
  })

  it('calls onInputValue with the manual value when submit is clicked', () => {
    const onInputValue = vi.fn()
    const el = render({ onInputValue })
    el.querySelector('[data-key="7"]').click()
    el.querySelector('[data-key="3"]').click()
    el.querySelector('#submit-input').click()
    expect(onInputValue).toHaveBeenCalledWith('73')
  })
})

describe('sessionView target context', () => {
  function renderSession(props = {}) {
    return render(props)
  }

  it('keeps a permanent target line above the actual number', () => {
    const el = renderSession({
      machine: {
        state: states.AWAITING_RESULT,
        context: { session: { clubName: 'SW', mode: 'carry' }, targetDistance: 76, inputValue: null },
      },
    })

    const line = el.querySelector('.session-display .target-line')
    expect(line).not.toBeNull()
    expect(line.textContent.replace(/\s+/g, ' ').trim()).toBe('Ziel 76 yd')
    expect(line.getAttribute('aria-label')).toBe('Ziel-Distanz 76 yd')
    // The target slot must not re-announce itself on every state change.
    expect(line.closest('[role="status"], [aria-live]')).toBeNull()
    expect(el.querySelector('.display-label').textContent).toBe('Ist')
  })

  it('does not change the target line while typing, nudging or clearing', () => {
    const el = renderSession({
      machine: {
        state: states.AWAITING_RESULT,
        context: { session: { clubName: 'SW', mode: 'carry' }, targetDistance: 76, inputValue: null },
      },
    })
    const line = el.querySelector('.target-line')

    el.querySelector('[data-key="8"]').click()
    el.querySelector('[data-key="0"]').click()
    expect(line.textContent.replace(/\s+/g, ' ').trim()).toBe('Ziel 76 yd')
    expect(el.querySelector('.input-display').textContent).toContain('80')
    expect(el.querySelector('.input-display').getAttribute('aria-label')).toBe('Ist-Distanz 80 yd')

    el.querySelector('[data-delta="+5"]').click()
    expect(el.querySelector('.input-display').textContent).toContain('85')
    expect(line.textContent.replace(/\s+/g, ' ').trim()).toBe('Ziel 76 yd')

    el.querySelector('[data-key="back"]').click()
    expect(line.textContent.replace(/\s+/g, ' ').trim()).toBe('Ziel 76 yd')
  })

  it('names the pre-filled value and drops the hint on the first change', () => {
    const el = renderSession({
      machine: {
        state: states.AWAITING_RESULT,
        context: { session: { clubName: 'SW', mode: 'carry' }, targetDistance: 76, inputValue: null },
      },
    })
    const hint = el.querySelector('.prefill-hint')
    expect(hint).not.toBeNull()
    expect(hint.textContent).toBe('Ziel übernommen')
    expect(hint.hidden).toBe(false)
    // The hint is a sibling of the number, not part of its text.
    expect(el.querySelector('.input-display').textContent).not.toContain('Ziel übernommen')

    el.querySelector('[data-key="8"]').click()
    expect(hint.hidden).toBe(true)
  })

  it('clears only the actual input on C and keeps the target', () => {
    const el = renderSession({
      machine: {
        state: states.AWAITING_RESULT,
        context: { session: { clubName: 'SW', mode: 'carry' }, targetDistance: 114, inputValue: null },
      },
    })

    el.querySelector('[data-key="1"]').click()
    el.querySelector('[data-key="1"]').click()
    el.querySelector('[data-key="8"]').click()
    expect(el.querySelector('.input-display').textContent).toContain('118')

    el.querySelector('[data-key="clear"]').click()
    expect(el.querySelector('.input-display').textContent).toContain('0')
    expect(el.querySelector('#submit-input').disabled).toBe(true)
    expect(el.querySelector('.target-line').textContent.replace(/\s+/g, ' ').trim()).toBe(
      'Ziel 114 yd'
    )
    expect(el.querySelector('.input-display').getAttribute('aria-label')).toBe('Ist-Distanz 0 yd')
  })

  it('shows the target line in the confirm countdown', () => {
    const el = renderSession({
      machine: {
        state: states.CONFIRMING_COUNTDOWN,
        context: { session: { clubName: 'SW', mode: 'carry' }, targetDistance: 76, inputValue: '80' },
      },
      countdownRemaining: 3000,
    })

    expect(el.querySelector('.confirm-display .target-line').textContent.replace(/\s+/g, ' ').trim()).toBe(
      'Ziel 76 yd'
    )
    expect(el.querySelector('.confirm-label').textContent).toBe('Erkannte Distanz')
    expect(el.querySelector('.confirm-value').textContent).toContain('80')
  })

  it('puts the voice status in the display block as a live region', () => {
    const el = renderSession({ voiceState: VOICE_STATES.LISTENING })

    const status = el.querySelector('.session-display .voice-status')
    expect(status).not.toBeNull()
    expect(status.textContent).toContain('Hört zu')
    expect(status.getAttribute('role')).toBe('status')
    expect(status.getAttribute('aria-live')).toBe('polite')
    expect(status.querySelector('.voice-dot')).not.toBeNull()
    expect(status.classList.contains('is-listening')).toBe(true)
  })

  it('distinguishes enabled-but-idle from disabled', () => {
    const idle = renderSession({ voiceState: VOICE_STATES.IDLE, voiceEnabled: true })
    expect(idle.querySelector('.voice-status-text').textContent).toBe('Sprache bereit')
    expect(idle.querySelector('.voice-status').classList.contains('is-listening')).toBe(false)

    const disabled = renderSession({ voiceState: VOICE_STATES.IDLE, voiceEnabled: false })
    expect(disabled.querySelector('.voice-status')).toBeNull()
  })

  it('shows a starting state without claiming to listen', () => {
    const el = renderSession({ voiceState: VOICE_STATES.STARTING, voiceEnabled: true })
    const status = el.querySelector('.voice-status')
    expect(status.textContent).toContain('Sprache wird gestartet')
    expect(status.textContent).not.toContain('Hört zu')
    expect(status.classList.contains('is-listening')).toBe(false)
  })

  it('renders the verdict and Undo for the saved shot only with a saved shot', () => {
    const onUndoShot = vi.fn()
    const verdict = { within: true, text: '✓ Innerhalb · 2 yd' }
    const el = renderSession({
      lastSavedShot: { id: 'shot-1' },
      lastShotVerdict: verdict,
      onUndoShot,
    })

    const feedback = el.querySelector('.session-display .shot-feedback')
    expect(feedback).not.toBeNull()
    const line = feedback.querySelector('.shot-verdict')
    expect(line.textContent).toBe('✓ Innerhalb · 2 yd')
    expect(line.getAttribute('role')).toBe('status')

    const undo = feedback.querySelector('#undo-shot')
    expect(undo.getAttribute('aria-label')).toBe('Letzten Schlag rückgängig machen')
    expect(undo.textContent).toBe('Rückgängig')
    undo.click()
    expect(onUndoShot).toHaveBeenCalled()

    const withoutShot = renderSession({ lastShotVerdict: verdict })
    expect(withoutShot.querySelector('#undo-shot')).toBeNull()

    const countdown = renderSession({
      machine: {
        state: states.CONFIRMING_COUNTDOWN,
        context: { session: { clubName: 'SW', mode: 'carry' }, targetDistance: 76, inputValue: '80' },
      },
      lastSavedShot: { id: 'shot-1' },
      lastShotVerdict: verdict,
    })
    expect(countdown.querySelector('#undo-shot')).toBeNull()
  })
})

describe('sessionView club name (untrusted)', () => {
  it('renders a markup payload as literal text in the header, without markup', () => {
    const payload = '<img src=x onerror="window.__xss=1">'
    const el = render({
      machine: {
        state: states.AWAITING_RESULT,
        context: { session: { clubName: payload, mode: 'carry' }, targetDistance: 75, inputValue: null },
      },
    })

    const meta = el.querySelector('.session-meta')
    expect(meta.textContent).toContain(payload)
    expect(el.querySelector('img')).toBeNull()
    expect(window.__xss).toBeUndefined()
  })
})

describe('sessionView in English', () => {
  it('renders the input screen and its actions without a German string', async () => {
    await changeLanguage('en')
    const el = render()

    expect(el.textContent).toContain('Actual')
    expect(el.textContent).toContain('Next')
    expect(el.querySelector('#end-session').textContent).toBe('End')
    expect(el.querySelector('.prefill-hint').textContent).toBe('Target applied')
    expect(el.textContent).not.toContain('Weiter')
  })

  it('pluralizes the shot counter and countdown in English', async () => {
    await changeLanguage('en')
    const awaiting = render({ sessionShots: [{ id: 'a' }, { id: 'b' }] })
    expect(awaiting.querySelectorAll('.session-meta')[1].textContent).toBe('2 shots')
    expect(formatCountdownText(1500)).toBe('Saving in 2 seconds …')
    expect(formatCountdownText(0)).toBe('Announcement running …')
  })
})

describe('sessionView model badge', () => {
  function withSource(state, targetSource) {
    return render({
      machine: {
        state,
        context: {
          session: { clubName: 'SW', mode: 'carry' },
          targetDistance: 87,
          targetSource,
          inputValue: state === states.AWAITING_RESULT ? '85' : null,
        },
      },
    })
  }

  it('marks a model-guided target in the announcement view', () => {
    const el = withSource(states.ANNOUNCING, 'model')
    const badge = el.querySelector('.model-badge')
    expect(badge).not.toBeNull()
    expect(badge.textContent).toBe('Modell aktiv')
    expect(el.querySelector('.target-value').textContent).toContain('87')
  })

  it('marks a model-guided target while the actual value is entered', () => {
    const el = withSource(states.AWAITING_RESULT, 'model')
    expect(el.querySelector('.model-badge').textContent).toBe('Modell aktiv')
  })

  it('shows no badge for a uniformly random target', () => {
    expect(withSource(states.ANNOUNCING, 'random').querySelector('.model-badge')).toBeNull()
    expect(withSource(states.AWAITING_RESULT, 'random').querySelector('.model-badge')).toBeNull()
    expect(withSource(states.ANNOUNCING, null).querySelector('.model-badge')).toBeNull()
  })

  it('renders the badge in English', async () => {
    await changeLanguage('en')
    try {
      expect(withSource(states.ANNOUNCING, 'model').querySelector('.model-badge').textContent).toBe(
        'Model active'
      )
    } finally {
      await changeLanguage('de')
    }
  })
})
