/**
 * Downloads a club's distance model from the configured server and caches it
 * locally.
 *
 * The download is always an explicit user action (the setup button) and needs
 * the network; using the model afterwards does not. The server trains the model
 * per user – the app never trains or adapts anything itself.
 *
 * Error handling distinguishes the functional "nothing trained yet" (HTTP 404)
 * from technical failures (unreachable, timeout, HTTP error, invalid body). In
 * every case the previously cached model stays untouched: only a successful,
 * valid download replaces it.
 */

import { getSettings } from '../repos/settingsRepo.js'
import { getAccount } from '../repos/accountRepo.js'
import { saveModel } from '../repos/modelsRepo.js'
import { authCredentials } from '../auth/credentials.js'
import { authHeaders, fetchWithTimeout, normalizeServerUrl } from '../sync/httpClient.js'
import { t } from '../i18n/index.js'

const MODEL_TIMEOUT_MS = 10000

/**
 * Minimal validation of the model contract (`training-pipeline`): the payload
 * names the requested club and carries at least one usable distance bin. A
 * model that fails this is discarded, the cached one stays active.
 *
 * The range/contiguity of the bins is the server's contract and is not
 * re-validated here (design decision 2: minimal client-side validation).
 *
 * @param {unknown} payload
 * @param {string} clubId
 * @returns {boolean}
 */
export function isValidModel(payload, clubId) {
  if (!payload || typeof payload !== 'object') return false
  if (typeof clubId !== 'string' || clubId === '') return false
  // A payload for a different club must never be stored under this club's key.
  if (payload.club_id !== clubId) return false
  const { weights } = payload
  if (!Array.isArray(weights) || weights.length === 0) return false
  return weights.every(
    (bin) =>
      Number.isFinite(bin?.distance) && Number.isFinite(bin?.weight) && bin.weight >= 0
  )
}

/** The URL of one club's model endpoint, or `null` without a server URL. */
export function modelEndpoint(serverUrl, clubId) {
  const baseUrl = normalizeServerUrl(serverUrl)
  if (!baseUrl) return null
  return `${baseUrl}/api/model/${encodeURIComponent(clubId)}`
}

/**
 * Why the download cannot run, as the returned error result, or `null`.
 *
 * @param {string|null} baseUrl
 * @param {{ mode: string, secret: string, token: string|null }} credentials
 */
function blockedModelResult(baseUrl, credentials) {
  if (!baseUrl) {
    return { status: 'error', message: t('errors.model.noServerUrl') }
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { status: 'error', message: t('errors.model.offline') }
  }
  if (credentials.mode === 'multi' && !credentials.token) {
    return { status: 'error', message: t('errors.model.signedOut') }
  }
  return null
}

/** Parses the response body, or `null` when it is not JSON. */
async function readPayload(response) {
  try {
    return await response.json()
  } catch {
    return null
  }
}

/**
 * Fetches `GET /api/model/{club_id}` and caches a valid answer.
 *
 * @param {string} clubId
 * @param {{
 *   serverUrl?: string,
 *   syncSecret?: string,
 *   authMode?: string,
 *   sessionToken?: string|null,
 *   timeoutMs?: number,
 * }} [options] - Overrides of the stored settings (the stored values win when
 *   absent; the setup passes nothing).
 * @returns {Promise<
 *   | { status: 'loaded', model: { clubId: string, payload: object, fetchedAt: string } }
 *   | { status: 'not-found' }
 *   | { status: 'error', code?: number, message: string }
 * >}
 */
export async function loadModelForClub(
  clubId,
  { serverUrl, syncSecret, authMode, sessionToken, timeoutMs = MODEL_TIMEOUT_MS } = {}
) {
  const [settings, account] = await Promise.all([getSettings(), getAccount()])
  const credentials = authCredentials(
    {
      authMode: authMode ?? settings?.authMode,
      syncSecret: syncSecret ?? settings?.syncSecret,
    },
    { token: sessionToken ?? account?.token ?? null }
  )
  const url = modelEndpoint(serverUrl ?? settings?.serverUrl, clubId)
  const blocked = blockedModelResult(url, credentials)
  if (blocked) return blocked

  let response
  try {
    response = await fetchWithTimeout(
      url,
      { method: 'GET', headers: authHeaders(credentials) },
      timeoutMs
    )
  } catch (error) {
    if (error?.name === 'AbortError') {
      return { status: 'error', message: t('errors.model.timeout') }
    }
    if (error instanceof TypeError) {
      return { status: 'error', message: t('errors.model.unreachable') }
    }
    const message = error instanceof Error && error.message ? error.message : ''
    return {
      status: 'error',
      message: message
        ? t('errors.model.withDetail', { message })
        : t('errors.model.failed'),
    }
  }

  // Nothing trained for this club yet (or a foreign club): functional answer.
  if (response.status === 404) return { status: 'not-found' }

  if (!response.ok) {
    return {
      status: 'error',
      code: response.status,
      message: t('errors.model.httpStatus', { status: response.status }),
    }
  }

  const payload = await readPayload(response)
  if (!isValidModel(payload, clubId)) {
    return { status: 'error', message: t('errors.model.invalid') }
  }

  return { status: 'loaded', model: await saveModel(payload) }
}
