import { describe, it, expect } from 'vitest'
import { createMachine, transition, states } from './sessionMachine.js'

describe('sessionMachine', () => {
  it('starts in setup', () => {
    const machine = createMachine()
    expect(machine.state).toBe(states.SETUP)
  })

  it('transitions setup -> announcing on startSession', () => {
    const session = { id: 's1', clubName: 'SW' }
    const machine = transition(createMachine(), {
      type: 'startSession',
      session,
      targetDistance: 75,
    })
    expect(machine.state).toBe(states.ANNOUNCING)
    expect(machine.context.session).toBe(session)
    expect(machine.context.targetDistance).toBe(75)
  })

  it('transitions announcing -> awaiting-result on beginInput', () => {
    let machine = transition(createMachine(), {
      type: 'startSession',
      session: { id: 's1' },
      targetDistance: 75,
    })
    machine = transition(machine, { type: 'beginInput' })
    expect(machine.state).toBe(states.AWAITING_RESULT)
  })

  it('transitions awaiting-result -> confirming-countdown on inputValue', () => {
    let machine = transition(createMachine(), {
      type: 'startSession',
      session: { id: 's1' },
      targetDistance: 75,
    })
    machine = transition(machine, { type: 'beginInput' })
    machine = transition(machine, { type: 'inputValue', value: '73' })
    expect(machine.state).toBe(states.CONFIRMING_COUNTDOWN)
    expect(machine.context.inputValue).toBe('73')
  })

  it('transitions confirming -> announcing on confirmShot', () => {
    let machine = createMachine(states.CONFIRMING, {
      session: { id: 's1' },
      targetDistance: 75,
      inputValue: '73',
    })
    machine = transition(machine, {
      type: 'confirmShot',
      shot: { id: 'shot1' },
      nextTargetDistance: 80,
    })
    expect(machine.state).toBe(states.ANNOUNCING)
    expect(machine.context.targetDistance).toBe(80)
    expect(machine.context.inputValue).toBeNull()
  })

  it('transitions confirming-countdown -> awaiting-result on correctShot', () => {
    let machine = transition(createMachine(), {
      type: 'startSession',
      session: { id: 's1' },
      targetDistance: 75,
    })
    machine = transition(machine, { type: 'beginInput' })
    machine = transition(machine, { type: 'inputValue', value: '73' })
    machine = transition(machine, { type: 'correctShot' })
    expect(machine.state).toBe(states.AWAITING_RESULT)
  })

  it('resets timer on new inputValue in confirming-countdown', () => {
    let machine = transition(createMachine(), {
      type: 'startSession',
      session: { id: 's1' },
      targetDistance: 75,
    })
    machine = transition(machine, { type: 'beginInput' })
    machine = transition(machine, { type: 'inputValue', value: '73' })
    machine = transition(machine, { type: 'inputValue', value: '85' })
    expect(machine.state).toBe(states.CONFIRMING_COUNTDOWN)
    expect(machine.context.inputValue).toBe('85')
  })

  it('transitions confirming-countdown -> announcing on timeout', () => {
    let machine = transition(createMachine(), {
      type: 'startSession',
      session: { id: 's1' },
      targetDistance: 75,
    })
    machine = transition(machine, { type: 'beginInput' })
    machine = transition(machine, { type: 'inputValue', value: '73' })
    machine = transition(machine, {
      type: 'timeout',
      shot: { id: 'shot1' },
      nextTargetDistance: 80,
    })
    expect(machine.state).toBe(states.ANNOUNCING)
    expect(machine.context.targetDistance).toBe(80)
    expect(machine.context.inputValue).toBeNull()
    expect(machine.context).not.toHaveProperty('lastShot')
  })

  it('restores the last saved shot with restoreShot in awaiting-result', () => {
    let machine = transition(createMachine(), {
      type: 'startSession',
      session: { id: 's1' },
      targetDistance: 80,
    })
    machine = transition(machine, { type: 'beginInput' })
    machine = transition(machine, {
      type: 'restoreShot',
      targetDistance: 76,
      inputValue: '80',
    })
    expect(machine.state).toBe(states.AWAITING_RESULT)
    expect(machine.context.targetDistance).toBe(76)
    expect(machine.context.inputValue).toBe('80')
    // Undo never draws a new target; the next save does.
    expect(machine.context.session).toEqual({ id: 's1' })
  })

  it('transitions confirming-countdown -> session-ended on endSession', () => {
    let machine = transition(createMachine(), {
      type: 'startSession',
      session: { id: 's1' },
      targetDistance: 75,
    })
    machine = transition(machine, { type: 'beginInput' })
    machine = transition(machine, { type: 'inputValue', value: '73' })
    machine = transition(machine, { type: 'endSession' })
    expect(machine.state).toBe(states.SESSION_ENDED)
  })

  it('transitions announcing -> session-ended on endSession', () => {
    let machine = transition(createMachine(), {
      type: 'startSession',
      session: { id: 's1' },
      targetDistance: 75,
    })
    machine = transition(machine, { type: 'endSession' })
    expect(machine.state).toBe(states.SESSION_ENDED)
  })

  it('resets from session-ended on newSession', () => {
    let machine = transition(createMachine(), {
      type: 'startSession',
      session: { id: 's1' },
      targetDistance: 75,
    })
    machine = transition(machine, { type: 'endSession' })
    machine = transition(machine, { type: 'newSession' })
    expect(machine.state).toBe(states.SETUP)
  })
})

describe('sessionMachine target source', () => {
  it('keeps the source of a model-guided first target', () => {
    const machine = transition(createMachine(), {
      type: 'startSession',
      session: { id: 's1' },
      targetDistance: 87,
      targetSource: 'model',
    })
    expect(machine.context).toMatchObject({ targetDistance: 87, targetSource: 'model' })
  })

  it('has no source when the event carries none', () => {
    const machine = transition(createMachine(), {
      type: 'startSession',
      session: { id: 's1' },
      targetDistance: 80,
    })
    expect(machine.context.targetSource).toBeNull()
  })

  it('takes the source of every newly drawn target', () => {
    let machine = createMachine(states.CONFIRMING, {
      session: { id: 's1' },
      targetDistance: 80,
      targetSource: 'model',
      inputValue: '78',
    })
    machine = transition(machine, {
      type: 'confirmShot',
      nextTargetDistance: 92,
      nextTargetSource: 'model',
    })
    expect(machine.context).toMatchObject({ targetDistance: 92, targetSource: 'model' })

    // A draw without an explicit source is the uniform fallback.
    machine = transition(
      { ...machine, state: states.CONFIRMING_COUNTDOWN },
      { type: 'timeout', nextTargetDistance: 70 }
    )
    expect(machine.context).toMatchObject({ targetDistance: 70, targetSource: 'random' })
  })

  it('keeps target and source while a shot is undone', () => {
    let machine = createMachine(states.AWAITING_RESULT, {
      session: { id: 's1' },
      targetDistance: 87,
      targetSource: 'model',
      inputValue: null,
    })
    machine = transition(machine, {
      type: 'restoreShot',
      targetDistance: 87,
      inputValue: '85',
    })
    expect(machine.context).toMatchObject({
      targetDistance: 87,
      targetSource: 'model',
      inputValue: '85',
    })
  })

  it('keeps the source when a next target is announced without one', () => {
    // A countdown timeout always carries a freshly drawn target.
    const machine = transition(
      createMachine(states.CONFIRMING_COUNTDOWN, {
        session: { id: 's1' },
        targetDistance: 80,
        targetSource: 'model',
        inputValue: '78',
      }),
      { type: 'timeout' }
    )
    expect(machine.context).toMatchObject({ targetDistance: 80, targetSource: 'model' })
  })
})
