/**
 * Pure state machine for the practice session flow.
 *
 * States: setup, announcing, awaiting-result, confirming, confirming-countdown,
 * session-ended. Context fields: `session` (active session object),
 * `targetDistance` (currently announced target), `targetSource` (`'model'` when
 * the target came from a downloaded model, `'random'` otherwise) and
 * `inputValue` (current user input).
 */

/** All states of the session flow. */
export const states = {
  SETUP: 'setup',
  ANNOUNCING: 'announcing',
  AWAITING_RESULT: 'awaiting-result',
  CONFIRMING: 'confirming',
  CONFIRMING_COUNTDOWN: 'confirming-countdown',
  SESSION_ENDED: 'session-ended',
}
/** Creates a machine in `initialState` with `initialContext`. */
export function createMachine(initialState = states.SETUP, initialContext = {}) {
  return {
    state: initialState,
    context: initialContext,
  }
}

function ended(machine) {
  return { state: states.SESSION_ENDED, context: { ...machine.context } }
}

function announcing(machine, nextTargetDistance, nextTargetSource) {
  const hasNewTarget = nextTargetDistance != null
  return {
    state: states.ANNOUNCING,
    context: {
      ...machine.context,
      targetDistance: hasNewTarget ? nextTargetDistance : machine.context.targetDistance,
      // `'model'` marks a model-guided draw (the session shows a badge next to
      // the target); a restored target keeps the source it was drawn with.
      targetSource: hasNewTarget
        ? (nextTargetSource ?? 'random')
        : machine.context.targetSource,
      inputValue: null,
    },
  }
}

function handleSetup(machine, event) {
  if (event.type !== 'startSession') return machine

  return {
    state: states.ANNOUNCING,
    context: {
      session: event.session,
      targetDistance: event.targetDistance ?? null,
      targetSource: event.targetSource ?? null,
      inputValue: null,
    },
  }
}

function handleAnnouncing(machine, event) {
  switch (event.type) {
    case 'beginInput':
      return {
        state: states.AWAITING_RESULT,
        context: { ...machine.context, inputValue: null },
      }
    case 'endSession':
      return ended(machine)
    default:
      return machine
  }
}

function handleAwaitingResult(machine, event) {
  const { context } = machine

  switch (event.type) {
    case 'restoreShot':
      // Undo of the last saved shot: return to the exact target/value pair that
      // shot was recorded with. A new target is only drawn on the next save, so
      // screen and announcement stay in sync.
      return {
        state: states.AWAITING_RESULT,
        context: {
          ...context,
          targetDistance: event.targetDistance ?? context.targetDistance,
          inputValue: event.inputValue ?? null,
        },
      }
    case 'inputValue':
      return {
        state: states.CONFIRMING_COUNTDOWN,
        context: { ...context, inputValue: event.value },
      }
    case 'endSession':
      return ended(machine)
    default:
      return machine
  }
}

function handleConfirmingCountdown(machine, event) {
  const { context } = machine

  switch (event.type) {
    case 'inputValue':
      return {
        state: states.CONFIRMING_COUNTDOWN,
        context: { ...context, inputValue: event.value },
      }
    case 'timeout':
      return announcing(machine, event.nextTargetDistance, event.nextTargetSource)
    case 'correctShot':
      return {
        state: states.AWAITING_RESULT,
        context: { ...context, inputValue: null },
      }
    case 'endSession':
      return ended(machine)
    default:
      return machine
  }
}

function handleConfirming(machine, event) {
  const { context } = machine

  switch (event.type) {
    case 'confirmShot':
      return announcing(machine, event.nextTargetDistance, event.nextTargetSource)
    case 'correctShot':
      return {
        state: states.AWAITING_RESULT,
        context: { ...context, inputValue: null },
      }
    case 'endSession':
      return ended(machine)
    default:
      return machine
  }
}

function handleSessionEnded(machine, event) {
  if (event.type !== 'newSession') return machine
  return createMachine()
}

const STATE_HANDLERS = {
  [states.SETUP]: handleSetup,
  [states.ANNOUNCING]: handleAnnouncing,
  [states.AWAITING_RESULT]: handleAwaitingResult,
  [states.CONFIRMING_COUNTDOWN]: handleConfirmingCountdown,
  [states.CONFIRMING]: handleConfirming,
  [states.SESSION_ENDED]: handleSessionEnded,
}

/**
 * Applies `event` to `machine`. Unhandled events return the machine unchanged,
 * so callers may re-render unconditionally.
 */
export function transition(machine, event) {
  const handler = STATE_HANDLERS[machine.state]
  return handler ? handler(machine, event) : machine
}
