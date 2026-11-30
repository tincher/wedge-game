/**
 * Downloads the Vosk model archive.
 *
 * The archive is normally served instantly from the service worker's
 * precache, so this also works without network. The Vosk worker then re-fetches
 * the same URL (again served from the SW cache) and extracts it.
 */

/**
 * Fetches the archive while reporting byte-level progress.
 * @param {string} archiveUrl
 * @param {(progress: number) => void} [onProgress] receives values in [0, 1]
 * @returns {Promise<void>}
 */
export async function preloadModelArchive(archiveUrl, onProgress) {
  let response
  try {
    response = await fetch(archiveUrl)
  } catch {
    // Network error (server unreachable) AND no precached copy – without a
    // cached archive there is no offline fallback. Explain the way out
    // instead of leaking the raw Workbox "no-response" error.
    throw new Error(
      'Sprachmodell nicht offline verfügbar und Server nicht erreichbar. ' +
        'App einmal im Heimnetz öffnen, damit das Modell geladen wird.'
    )
  }
  if (!response.ok) {
    throw new Error(`Modell-Download fehlgeschlagen (HTTP ${response.status})`)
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
