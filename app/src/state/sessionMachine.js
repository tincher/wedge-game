/**
 * Pure state machine for the practice session flow.
 *
 * States:
 *   setup
 *   announcing
 *   awaiting-result
 *   confirming
 *   session-ended
 *
 * Context fields:
 *   session  – the active session object
 *   targetDistance – currently announced target (number)
 *   inputValue     – current user input (string)
 */

export const states = {
  SETUP: 'setup',
  ANNOUNCING: 'announcing',
  AWAITING_RESULT: 'awaiting-result',
  CONFIRMING: 'confirming',
  CONFIRMING_COUNTDOWN: 'confirming-countdown',
  SESSION_ENDED: 'session-ended',
}

export function createMachine(initialState = states.SETUP, initialContext = {}) {
  return {
    state: initialState,
    context: initialContext,
  }
}

export function transition(machine, event) {
  const { state, context } = machine

  switch (state) {
    case states.SETUP: {
      if (event.type === 'startSession') {
        return {
          state: states.ANNOUNCING,
          context: {
            session: event.session,
            targetDistance: event.targetDistance ?? null,
            inputValue: null,
          },
        }
      }
      break
    }

    case states.ANNOUNCING: {
      if (event.type === 'beginInput') {
        return {
          state: states.AWAITING_RESULT,
          context: { ...context, inputValue: null },
        }
      }
      if (event.type === 'endSession') {
        return {
          state: states.SESSION_ENDED,
          context: { ...context },
        }
      }
      break
    }

    case states.AWAITING_RESULT: {
      if (event.type === 'restoreShot') {
        // Undo of the last saved shot: return to the exact target/value pair
        // that shot was recorded with. A new target is only drawn on the next
        // save, so screen and announcement stay in sync.
        return {
          state: states.AWAITING_RESULT,
          context: {
            ...context,
            targetDistance: event.targetDistance ?? context.targetDistance,
            inputValue: event.inputValue ?? null,
          },
        }
      }
      if (event.type === 'inputValue') {
        return {
          state: states.CONFIRMING_COUNTDOWN,
          context: { ...context, inputValue: event.value },
        }
      }
      if (event.type === 'endSession') {
        return {
          state: states.SESSION_ENDED,
          context: { ...context },
        }
      }
      break
    }

    case states.CONFIRMING_COUNTDOWN: {
      if (event.type === 'inputValue') {
        return {
          state: states.CONFIRMING_COUNTDOWN,
          context: { ...context, inputValue: event.value },
        }
      }
      if (event.type === 'timeout') {
        return {
          state: states.ANNOUNCING,
          context: {
            ...context,
            targetDistance: event.nextTargetDistance ?? context.targetDistance,
            inputValue: null,
          },
        }
      }
      if (event.type === 'correctShot') {
        return {
          state: states.AWAITING_RESULT,
          context: { ...context, inputValue: null },
        }
      }
      if (event.type === 'endSession') {
        return {
          state: states.SESSION_ENDED,
          context: { ...context },
        }
      }
      break
    }

    case states.CONFIRMING: {
      if (event.type === 'confirmShot') {
        return {
          state: states.ANNOUNCING,
          context: {
            ...context,
            targetDistance: event.nextTargetDistance ?? context.targetDistance,
            inputValue: null,
          },
        }
      }
      if (event.type === 'correctShot') {
        return {
          state: states.AWAITING_RESULT,
          context: { ...context, inputValue: null },
        }
      }
      if (event.type === 'endSession') {
        return {
          state: states.SESSION_ENDED,
          context: { ...context },
        }
      }
      break
    }

    case states.SESSION_ENDED: {
      if (event.type === 'newSession') {
        return createMachine()
      }
      break
    }
  }

  return machine
}
