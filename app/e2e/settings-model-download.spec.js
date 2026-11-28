import { test, expect } from '@playwright/test'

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

test('other settings stay editable while the speech model downloads', async ({ page }) => {
  await installSlowModelDownload(page)
  await page.goto('/')
  await page.click('text=Einstellungen')

  // Enabling voice starts the (slow) model download.
  await page.check('#settings-voice-enabled')
  await expect(page.locator('#voice-status')).toContainText('Wird geladen …')

  // The user works on unrelated settings while the download runs.
  await page.fill('#club-name', 'Eisen 7')
  await page.fill('#settings-threshold', '7')
  await page.focus('#club-name')

  await pushProgress(page, 5)

  // Only the download line reflects the download state …
  await expect(page.locator('#voice-status')).toContainText(/Wird geladen … \d+%/)
  // … the rest of the form keeps focus and the pending input.
  const focusedId = await page.evaluate(() => document.activeElement?.id ?? '')
  expect(focusedId).toBe('club-name')
  await expect(page.locator('#club-name')).toHaveValue('Eisen 7')
  await expect(page.locator('#settings-threshold')).toHaveValue('7')
  await expect(page.locator('#settings-voice-enabled')).toBeChecked()

  // And the settings can actually be saved during the download.
  await page.selectOption('#settings-unit', 'm')
  await page.click('text=Einstellungen speichern')
  await expect(page.locator('#settings-unit')).toHaveValue('m')
})

test('download progress updates only the voice status line', async ({ page }) => {
  await installSlowModelDownload(page)
  await page.goto('/')
  await page.click('text=Einstellungen')

  await page.check('#settings-voice-enabled')
  await expect(page.locator('#voice-status')).toContainText('Wird geladen …')

  // Tag the status line and the settings form; progress must not replace them.
  await page.evaluate(() => {
    window.__voiceStatusNode = document.querySelector('#voice-status')
    window.__settingsFormNode = document.querySelector('#settings-form')
    window.__voiceStatusTexts = new Set()
    window.__voiceStatusTexts.add(window.__voiceStatusNode.textContent)
  })

  await pushProgress(page, 4)

  const observed = await page.evaluate(() => ({
    sameStatusNode: document.querySelector('#voice-status') === window.__voiceStatusNode,
    sameFormNode: document.querySelector('#settings-form') === window.__settingsFormNode,
    statusText: document.querySelector('#voice-status')?.textContent ?? '',
    previousTexts: [...window.__voiceStatusTexts],
  }))

  expect(observed.sameFormNode).toBe(true)
  expect(observed.sameStatusNode).toBe(true)
  expect(observed.statusText).toContain('Wird geladen …')
  expect(observed.previousTexts[0]).not.toBe(observed.statusText)
})
