/**
 * Model archive cache and download helpers.
 *
 * The archive normally comes from the service worker's runtime cache: the user
 * downloads it explicitly in the settings model list, and the Vosk worker then
 * re-fetches the same URL (served from that cache) and extracts it.
 * Recognition never downloads implicitly – `preloadModelArchive` can be told to
 * read the cache only.
 *
 * Errors are English in every UI language (see `server-message-localization`).
 */

import { t } from '../i18n/index.js'

/** Cache name shared with the service worker's `/models/` runtime route. */
export const MODEL_CACHE_NAME = 'vosk-models'

/** Opens the shared model cache, or `null` where the Cache API is missing. */
export function openModelCache() {
  if (typeof caches === 'undefined' || typeof caches.open !== 'function') {
    return Promise.resolve(null)
  }
  return caches.open(MODEL_CACHE_NAME).catch(() => null)
}

/** Whether `url` is present in the shared model cache (no network access). */
export async function isArchiveCached(url) {
  const cache = await openModelCache()
  if (!cache) return false
  try {
    return Boolean(await cache.match(url))
  } catch {
    return false
  }
}

/**
 * Fetches `archiveUrl` with byte-level progress.
 *
 * @param {string} archiveUrl
 * @param {(progress: number) => void} [onProgress] receives values in [0, 1]
 * @param {{ offlineOnly?: boolean }} [options] offlineOnly reads the cache only
 *   and never touches the network (the recognition path).
 * @returns {Promise<void>}
 */
export async function preloadModelArchive(archiveUrl, onProgress, { offlineOnly = false } = {}) {
  let response
  if (offlineOnly) {
    const cache = await openModelCache()
    response = cache ? await cache.match(archiveUrl) : null
    if (!response || !response.ok) {
      const error = new Error(t('errors.voice.modelMissingArchive'))
      error.code = 'model-missing'
      throw error
    }
  } else {
    try {
      response = await fetch(archiveUrl)
    } catch {
      // Network error (server unreachable) AND no cached copy – without a
      // cached archive there is no offline fallback. Explain the way out
      // instead of leaking the raw Workbox "no-response" error.
      const error = new Error(t('errors.voice.archiveUnreachable'))
      error.code = 'model-missing'
      throw error
    }
  }
  if (!response.ok) {
    throw new Error(t('errors.voice.archiveHttp', { status: response.status }))
  }

  const total = Number(response.headers.get('content-length')) || 0
  if (!response.body || total === 0) {
    // No streaming progress available – just drain the body.
    await response.arrayBuffer()
    onProgress?.(1)
    return
  }

  const reader = response.body.getReader()
  let received = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    received += value.length
    onProgress?.(Math.min(1, received / total))
  }
}

/**
 * Explicit download into the shared cache (user action in the settings).
 * Stores a clone while the original stream reports progress, so no second
 * archive-sized buffer is kept in memory.
 *
 * @param {string} archiveUrl
 * @param {(progress: number) => void} [onProgress]
 * @returns {Promise<void>}
 */
export async function downloadArchive(archiveUrl, onProgress) {
  let response
  try {
    response = await fetch(archiveUrl)
  } catch {
    throw new Error(t('errors.voice.downloadFailed'))
  }
  if (!response.ok) {
    throw new Error(t('errors.voice.downloadHttp', { status: response.status }))
  }

  const total = Number(response.headers.get('content-length')) || 0
  const cache = await openModelCache()
  // A cache failure must not fail the download – the service worker's
  // `/models/` runtime route still caches the request.
  const cacheWrite =
    cache && typeof response.clone === 'function'
      ? cache.put(archiveUrl, response.clone()).catch(() => {})
      : null

  if (!response.body || total === 0) {
    await response.arrayBuffer()
    onProgress?.(1)
  } else {
    const reader = response.body.getReader()
    let received = 0
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      received += value.length
      onProgress?.(Math.min(1, received / total))
    }
  }
  if (cacheWrite) await cacheWrite
  onProgress?.(1)
}

/** Deletes a cached archive; a cache miss is not an error. */
export async function deleteArchive(archiveUrl) {
  const cache = await openModelCache()
  if (!cache) return
  try {
    await cache.delete(archiveUrl)
  } catch {
    // Nothing to delete is not an error.
  }
}
