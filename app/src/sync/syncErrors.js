/**
 * Maps sync failures to the German message shown to the user. Every message
 * states that the local data is kept, because a failed sync never drops it.
 */

/**
 * User-facing text for a failed sync.
 *
 * @param {Error|null} error - The thrown network/parse error, if any.
 * @param {number} [responseStatus] - HTTP status of an unsuccessful response.
 */
export function describeError(error, responseStatus) {
  if (responseStatus === 401 || responseStatus === 403) {
    // No HTTP code in the lead: the action is the message.
    return 'Sync abgelehnt: Server-URL und Secret prüfen. Daten bleiben lokal.'
  }
  if (responseStatus) {
    return `Serverfehler (HTTP ${responseStatus}). Daten bleiben lokal.`
  }
  if (error?.name === 'AbortError') {
    return 'Zeitüberschreitung beim Sync. Daten bleiben lokal.'
  }
  if (error instanceof TypeError) {
    return 'Server nicht erreichbar. Daten bleiben lokal.'
  }
  if (error instanceof Error && error.message) {
    return `${error.message} Daten bleiben lokal.`
  }
  return 'Sync fehlgeschlagen. Daten bleiben lokal.'
}
