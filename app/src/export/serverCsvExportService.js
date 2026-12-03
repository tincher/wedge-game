/**
 * Server CSV export: loads the all-sessions export from the configured server
 * and downloads it like the local export. No local data is involved; the server
 * owns the content.
 */

import { authHeaders, normalizeServerUrl } from '../sync/httpClient.js'
import { authCredentials } from '../auth/credentials.js'
import { localDateStamp } from '../logic/localDate.js'
import { t } from '../i18n/index.js'
import { downloadCsv } from './download.js'

const EXPORT_TIMEOUT_MS = 15000

/**
 * Error with a machine-readable `code` so the UI can react (and tests can
 * assert) on the failure class without parsing messages.
 */
export class ServerExportError extends Error {
  constructor(message, code) {
    super(message)
    this.name = 'ServerExportError'
    this.code = code
  }
}

function fileNameFromResponse(response) {
  const header = response?.headers?.get?.('content-disposition') ?? ''
  const match = /filename="?([^";]+)"?/i.exec(header)
  return match ? match[1].trim() : null
}

/** Maps a non-ok export response to its error, or `null` when it is ok. */
function statusError(response) {
  if (response.status === 401 || response.status === 403) {
    return new ServerExportError(t('errors.export.serverUnauthorized'), 'unauthorized')
  }
  if (response.status === 404) {
    return new ServerExportError(t('errors.export.serverNotFound'), 'not-found')
  }
  if (!response.ok) {
    return new ServerExportError(
      t('errors.export.serverError', { status: response.status }),
      'server'
    )
  }
  return null
}

/** `GET /api/export` with an abort timeout; network failures map to errors. */
async function requestExport(fetchImpl, baseUrl, credentials) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), EXPORT_TIMEOUT_MS)

  try {
    return await fetchImpl(`${baseUrl}/api/export`, {
      method: 'GET',
      headers: authHeaders(credentials),
      signal: controller.signal,
    })
  } catch (error) {
    if (error?.name === 'AbortError') {
      throw new ServerExportError(t('errors.export.serverTimeout'), 'timeout')
    }
    throw new ServerExportError(t('errors.export.serverUnreachable'), 'offline')
  } finally {
    clearTimeout(timer)
  }
}

/**
 * Loads the all-sessions export from `GET /api/export` with the shared secret
 * as Bearer header.
 *
 * @param {Object} [options]
 * @param {string} [options.serverUrl] configured sync URL
 * @param {string} [options.syncSecret] shared secret (single-mode Bearer)
 * @param {string} [options.authMode] `single` (default) or `multi`
 * @param {string} [options.sessionToken] account session token (multi-mode Bearer)
 * @param {typeof fetch} [options.fetchImpl] injectable for tests
 * @returns {Promise<{csv: string, fileName: string}>}
 * @throws {ServerExportError} with code 'unconfigured' | 'offline' | 'timeout'
 *   | 'unauthorized' | 'not-found' | 'server'
 */
export async function fetchServerCsv({
  serverUrl,
  syncSecret,
  authMode,
  sessionToken,
  fetchImpl = globalThis.fetch,
} = {}) {
  const baseUrl = normalizeServerUrl(serverUrl)
  if (!baseUrl) {
    throw new ServerExportError(t('errors.export.serverUnconfigured'), 'unconfigured')
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new ServerExportError(t('errors.export.serverOffline'), 'offline')
  }

  const response = await requestExport(
    fetchImpl,
    baseUrl,
    authCredentials({ authMode, syncSecret }, { token: sessionToken })
  )
  const error = statusError(response)
  if (error) throw error

  const csv = await response.text()
  const fileName =
    fileNameFromResponse(response) ?? `wedge-server-all-sessions-${localDateStamp()}.csv`

  return { csv, fileName }
}

/**
 * Loads the server's all-sessions CSV and downloads it like the local export
 * (Blob + anchor, see `download.js`).
 *
 * @param {Object} [options]
 * @param {string} [options.serverUrl]
 * @param {string} [options.syncSecret]
 * @param {string} [options.authMode]
 * @param {string} [options.sessionToken]
 * @param {typeof downloadCsv} [options.download]
 * @param {typeof fetch} [options.fetchImpl]
 * @returns {Promise<{ok: true, fileName: string, csv: string}>}
 */
export async function exportServerCsv({
  serverUrl,
  syncSecret,
  authMode,
  sessionToken,
  download = downloadCsv,
  fetchImpl,
} = {}) {
  const { csv, fileName } = await fetchServerCsv({
    serverUrl,
    syncSecret,
    authMode,
    sessionToken,
    fetchImpl,
  })
  download(csv, fileName)
  return { ok: true, fileName, csv }
}
