/**
 * Event helpers for the Vosk recognizer bridge.
 *
 * vosk-browser dispatches CustomEvents, whereas unit tests pass plain objects.
 */

/**
 * Returns the payload of a vosk-browser event.
 * @param {CustomEvent | Object} event
 * @returns {any}
 */
export function readEventDetail(event) {
  return event?.detail ?? event
}
