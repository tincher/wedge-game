import { describe, it, expect, vi } from 'vitest'
import { renderSessionView, formatCountdownText } from './sessionView.js'
import { states } from '../state/sessionMachine.js'
import { VOICE_STATES } from '../voice/voiceStates.js'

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
