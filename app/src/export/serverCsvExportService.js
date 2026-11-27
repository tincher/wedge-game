import { normalizeServerUrl } from '../sync/syncService.js'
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

function localDateStamp(input = new Date()) {
  const date = input instanceof Date ? input : new Date(input)
  const safe = Number.isNaN(date.getTime()) ? new Date() : date
  const year = safe.getFullYear()
  const month = String(safe.getMonth() + 1).padStart(2, '0')
  const day = String(safe.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function fileNameFromResponse(response) {
  const header = response?.headers?.get?.('content-disposition') ?? ''
  const match = /filename="?([^";]+)"?/i.exec(header)
  return match ? match[1].trim() : null
}

/**
 * Loads the all-sessions export from `GET /api/export` with the shared secret
 * as Bearer header. No local data is involved; the server owns the content.
 *
 * @param {Object} [options]
 * @param {string} [options.serverUrl] configured sync URL
 * @param {string} [options.syncSecret] shared secret (Bearer)
 * @param {typeof fetch} [options.fetchImpl] injectable for tests
 * @returns {Promise<{csv: string, fileName: string}>}
 * @throws {ServerExportError} with code 'unconfigured' | 'offline' | 'timeout'
 *   | 'unauthorized' | 'not-found' | 'server'
 */
export async function fetchServerCsv({
  serverUrl,
  syncSecret,
  fetchImpl = globalThis.fetch,
} = {}) {
  const baseUrl = normalizeServerUrl(serverUrl)
  if (!baseUrl) {
    throw new ServerExportError(
      'Keine Server-URL konfiguriert – Server-Export nicht möglich.',
      'unconfigured'
    )
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new ServerExportError('Offline – Server nicht erreichbar.', 'offline')
  }

  const headers = syncSecret ? { Authorization: `Bearer ${syncSecret}` } : {}
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), EXPORT_TIMEOUT_MS)

  let response
  try {
    response = await fetchImpl(`${baseUrl}/api/export`, {
      method: 'GET',
      headers,
      signal: controller.signal,
    })
  } catch (error) {
    if (error?.name === 'AbortError') {
      throw new ServerExportError('Zeitüberschreitung – Server nicht erreichbar.', 'timeout')
    }
    throw new ServerExportError('Server nicht erreichbar – Export nicht möglich.', 'offline')
  } finally {
    clearTimeout(timer)
  }

  if (response.status === 401 || response.status === 403) {
    throw new ServerExportError(
      'Export nicht autorisiert (401) – Shared Secret prüfen.',
      'unauthorized'
    )
  }
  if (response.status === 404) {
    throw new ServerExportError('Session auf dem Server nicht gefunden (404).', 'not-found')
  }
  if (!response.ok) {
    throw new ServerExportError(
      `Serverfehler (HTTP ${response.status}) – Export nicht möglich.`,
      'server'
    )
  }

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
 * @param {typeof downloadCsv} [options.download]
 * @param {typeof fetch} [options.fetchImpl]
 * @returns {Promise<{ok: true, fileName: string, csv: string}>}
 */
export async function exportServerCsv({
  serverUrl,
  syncSecret,
  download = downloadCsv,
  fetchImpl,
} = {}) {
  const { csv, fileName } = await fetchServerCsv({ serverUrl, syncSecret, fetchImpl })
  download(csv, fileName)
  return { ok: true, fileName, csv }
}
