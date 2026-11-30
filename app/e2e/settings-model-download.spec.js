import { test, expect } from './helpers/lang.js'
import { openSettings, openVoice, addClub } from './helpers/settings.js'
import { VOICE_MODEL_KEYS } from './helpers/voiceMocks.js'

const MODEL_CHUNK_BYTES = 1024
const MODEL_TOTAL_BYTES = 100 * 1024

/**
 * Replaces the model archive request with a stream the test can feed chunk by
 * chunk. Every chunk is one progress callback of the download – exactly the
 * event that used to re-render (and reset) the whole settings view.
 */
async function installSlowModelDownload(page) {
  await page.addInitScript(
    ({ chunkSize, total }) => {
      const originalFetch = window.fetch.bind(window)
      window.__modelDownload = { started: false, sent: chunkSize }

      window.fetch = (input, init) => {
        const url = typeof input === 'string' ? input : input?.url ?? ''
        if (!url.includes('/models/') || !url.endsWith('.zip')) {
          return originalFetch(input, init)
        }
        if (window.__modelDownload.started) {
          // The Vosk worker re-fetches the archive after the preload. The test
          // never closes the first stream, but if it did this keeps the page
          // from hanging on a second endless download.
          return Promise.resolve(new Response('', { status: 500 }))
        }
        window.__modelDownload.started = true

        let controller
        const stream = new ReadableStream({
          start(c) {
            controller = c
            c.enqueue(new Uint8Array(chunkSize))
          },
        })
        window.__pushModelChunk = () => {
          controller.enqueue(new Uint8Array(chunkSize))
          window.__modelDownload.sent += chunkSize
        }

        return Promise.resolve(
          new Response(stream, {
            status: 200,
            headers: { 'content-length': String(total) },
          })
        )
      }
    },
    { chunkSize: MODEL_CHUNK_BYTES, total: MODEL_TOTAL_BYTES }
  )
}

async function pushProgress(page, times) {
  for (let i = 0; i < times; i += 1) {
    await page.evaluate(() => window.__pushModelChunk())
    await page.waitForTimeout(60)
  }
}

function modelRow(page) {
  return page.locator(`[data-voice-model="${VOICE_MODEL_KEYS.en}"]`)
}

test('other settings stay editable while a speech model downloads', async ({ page }) => {
  await installSlowModelDownload(page)
  await openSettings(page)
  await openVoice(page)

  // The download starts only from the model row's button (never on enable).
  await modelRow(page).locator('[data-voice-action="download"]').click()
  await expect(modelRow(page).locator('[data-voice-status]')).toContainText('Wird geladen …')

  // Tag the voice screen structure; progress must not replace it.
  await page.evaluate(() => {
    window.__voiceFormNode = document.querySelector('#voice-form')
    window.__voiceToggleNode = document.querySelector('#settings-voice-enabled')
    window.__voiceRowNode = document.querySelector('[data-voice-model="vosk-model-small-en-us-0.15"]')
  })

  await pushProgress(page, 5)

  // Only the download row reflects the download state …
  await expect(modelRow(page).locator('[data-voice-status]')).toContainText(/Wird geladen … \d+ %/)
  // … the rest of the voice screen keeps its nodes and the toggle state.
  const observed = await page.evaluate(() => ({
    sameForm: document.querySelector('#voice-form') === window.__voiceFormNode,
    sameToggle: document.querySelector('#settings-voice-enabled') === window.__voiceToggleNode,
    sameRow: document.querySelector('[data-voice-model="vosk-model-small-en-us-0.15"]') === window.__voiceRowNode,
  }))
  expect(observed.sameForm).toBe(true)
  expect(observed.sameToggle).toBe(true)
  expect(observed.sameRow).toBe(true)

  // The rest of the app stays usable during the download: navigate away and
  // add a club (the download progress must not block or rebuild other screens).
  await addClub(page, { name: 'Eisen 7', min: '60', max: '110' })
  await expect(page.locator('.club-list li')).toContainText('Eisen 7')
})

test('download progress updates only the model row', async ({ page }) => {
  await installSlowModelDownload(page)
  await openSettings(page)
  await openVoice(page)

  await modelRow(page).locator('[data-voice-action="download"]').click()
  await expect(modelRow(page).locator('[data-voice-status]')).toContainText('Wird geladen …')

  // Tag the status line and the voice screen; progress must not replace them.
  await page.evaluate(() => {
    window.__voiceStatusNode = document.querySelector('[data-voice-model="vosk-model-small-en-us-0.15"] [data-voice-status]')
    window.__voiceFormNode = document.querySelector('#voice-form')
    window.__voiceStatusTexts = new Set()
    window.__voiceStatusTexts.add(window.__voiceStatusNode.textContent)
  })

  await pushProgress(page, 4)

  const observed = await page.evaluate(() => ({
    sameStatusNode: document.querySelector('[data-voice-model="vosk-model-small-en-us-0.15"] [data-voice-status]') === window.__voiceStatusNode,
    sameFormNode: document.querySelector('#voice-form') === window.__voiceFormNode,
    statusText: document.querySelector('[data-voice-model="vosk-model-small-en-us-0.15"] [data-voice-status]')?.textContent ?? '',
    previousTexts: [...window.__voiceStatusTexts],
  }))

  expect(observed.sameFormNode).toBe(true)
  expect(observed.sameStatusNode).toBe(true)
  expect(observed.statusText).toContain('Wird geladen …')
  expect(observed.previousTexts[0]).not.toBe(observed.statusText)
})
