/**
 * Maps sync failures to the English error text shown to the user.
 *
 * Error and diagnostic messages are English in every UI language (see
 * `server-message-localization`), so the text comes from the `errors` catalog
 * instead of the localized UI catalogs. Every message states that the local
 * data is kept, because a failed sync never drops it.
 */

import { t } from '../i18n/index.js'

/**
 * User-facing text for a failed sync.
 *
 * @param {Error|null} error - The thrown network/parse error, if any.
 * @param {number} [responseStatus] - HTTP status of an unsuccessful response.
 */
export function describeError(error, responseStatus) {
  if (responseStatus === 401 || responseStatus === 403) {
    // No HTTP code in the lead: the action is the message.
    return t('errors.sync.rejected')
  }
  if (responseStatus) {
    return t('errors.sync.serverError', { status: responseStatus })
  }
  if (error?.name === 'AbortError') {
    return t('errors.sync.syncTimeout')
  }
  if (error instanceof TypeError) {
    return t('errors.sync.syncUnreachable')
  }
  if (error instanceof Error && error.message) {
    return t('errors.sync.withDetail', { message: error.message })
  }
  return t('errors.sync.failed')
}
