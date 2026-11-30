import { test, expect } from './helpers/lang.js'
import {
  installVoiceMocks,
  enableVoice,
  startSession,
} from './helpers/voiceMocks.js'
import { openSettings, addClub, readStore } from './helpers/settings.js'

// The running session is the most used surface: a target, a numpad, one action
// in the thumb zone. This spec proves the two permanent slots (target line +
// actual number), the named pre-fill, the persistent per-shot verdict with its
// undo, the voice status inside the display block and the layout contract at
// 375×667, 320×568 and 200 % text.
test.use({ viewport: { width: 390, height: 844 } })

/** Creates the club the session start needs and leaves the app on the setup. */
async function prepareWithClub(page) {
  await openSettings(page)
  await addClub(page)
}

/** Reads the target line as " Ziel 76 yd " -> { text, value }. */
async function readTargetLine(page) {
  const text = (await page.locator('.target-line').innerText()).replace(/\s+/g, ' ').trim()
  const match = text.match(/^Ziel (\d+) yd$/)
  expect(match, text).not.toBeNull()
  return { text, value: Number(match[1]) }
}

/** Confirms the pre-filled value and waits until the loop is back. */
async function confirmCurrentShot(page) {
  await page.click('#submit-input')
  await expect(page.locator('.confirm-value')).toBeVisible()
  await page.click('#confirm-shot')
  await expect(page.locator('.numpad')).toBeVisible({ timeout: 5000 })
}

test.beforeEach(async ({ page }) => {
  await installVoiceMocks(page)
})

test('keeps the target line while the user types the actual distance', async ({ page }) => {
  await prepareWithClub(page)
  await startSession(page)

  const target = await readTargetLine(page)
  await expect(page.locator('.display-label')).toHaveText('Ist')

  await page.click('.numpad-key[data-key="8"]')
  await page.click('.numpad-key[data-key="0"]')

  await expect(page.locator('.input-display')).toContainText('80')
  await expect(page.locator('.display-label')).toHaveText('Ist')
  // The target is a separate slot and never becomes the input.
  await expect(page.locator('.target-line')).toHaveText(target.text)
})

test('names the pre-filled actual value as taken from the target', async ({ page }) => {
  await prepareWithClub(page)
  await startSession(page)

  const target = await readTargetLine(page)
  await expect(page.locator('.input-display')).toContainText(String(target.value))
  await expect(page.locator('.display-label')).toHaveText('Ist')
  await expect(page.locator('.prefill-hint')).toBeVisible()
  await expect(page.locator('.prefill-hint')).toHaveText('Ziel übernommen')

  // The first digit ends the "taken" state, the target line stays.
  await page.click('.numpad-key[data-key="8"]')
  await expect(page.locator('.prefill-hint')).toBeHidden()
  await expect(page.locator('.target-line')).toHaveText(target.text)
})

test('keeps the target visible in the confirm countdown', async ({ page }) => {
  await installVoiceMocks(page, ['dreiundsiebzig'])
  await prepareWithClub(page)
  await enableVoice(page)
  await startSession(page)

  const target = await readTargetLine(page)
  await expect(page.locator('.confirm-value')).toContainText('73', { timeout: 10000 })
  await expect(page.locator('.confirm-label')).toHaveText('Erkannte Distanz')
  await expect(page.locator('.target-line')).toHaveText(target.text)
})

test('shows a verdict and a persistent undo after saving', async ({ page }) => {
  await prepareWithClub(page)
  await startSession(page)

  // The pre-filled value equals the target: a hit with deviation 0.
  await confirmCurrentShot(page)

  await expect(page.locator('.shot-verdict')).toHaveText('✓ Innerhalb · genau')
  await expect(page.locator('.session-meta').nth(1)).toHaveText('1 Schläge')

  const undo = page.locator('.shot-feedback #undo-shot')
  await expect(undo).toBeVisible()
  await expect(undo).toHaveAttribute('aria-label', 'Letzten Schlag rückgängig machen')
  const box = await undo.boundingBox()
  expect(box.height).toBeGreaterThanOrEqual(44)

  // Persistent, not a snackbar: it is still there after five seconds.
  await page.waitForTimeout(5000)
  await expect(page.locator('.shot-verdict')).toHaveText('✓ Innerhalb · genau')
  await expect(undo).toBeVisible()
})

test('undo removes exactly one shot from the store and keeps the session open', async ({
  page,
}) => {
  await prepareWithClub(page)
  await startSession(page)

  await confirmCurrentShot(page)
  await confirmCurrentShot(page)
  await expect(page.locator('.session-meta').nth(1)).toHaveText('2 Schläge')
  expect(await readStore(page, 'shots')).toHaveLength(2)

  const sessionHash = await page.evaluate(() => location.hash)
  expect(sessionHash).toMatch(/^#\/session\/.+/)

  await page.click('#undo-shot')

  await expect(page.locator('.session-meta').nth(1)).toHaveText('1 Schläge')
  await expect(page.locator('.shot-verdict')).toHaveCount(0)
  await expect(page.locator('#undo-shot')).toHaveCount(0)
  expect(await page.evaluate(() => location.hash)).toBe(sessionHash)
  expect(await readStore(page, 'shots')).toHaveLength(1)
})

test('undo restores the deleted shot target and its actual value', async ({ page }) => {
  await prepareWithClub(page)
  await startSession(page)

  const target = await readTargetLine(page)
  // Always differ from the target so the restored value is visibly not the
  // "taken from target" pre-fill.
  await page.click('.quick-actions [data-delta="+5"]')
  const actual = target.value + 5
  await expect(page.locator('.input-display')).toContainText(String(actual))

  await confirmCurrentShot(page)
  await expect(page.locator('.shot-feedback #undo-shot')).toBeVisible()

  await page.click('#undo-shot')

  await expect(page.locator('.target-line')).toHaveText(`Ziel ${target.value} yd`)
  await expect(page.locator('.input-display')).toContainText(String(actual))
  await expect(page.locator('.display-label')).toHaveText('Ist')
  await expect(page.locator('.prefill-hint')).toBeHidden()
  await expect(page.locator('#undo-shot')).toHaveCount(0)
})

test('offers no undo before the first shot or in the countdown', async ({ page }) => {
  await prepareWithClub(page)
  await startSession(page)

  await expect(page.locator('#undo-shot')).toHaveCount(0)

  await page.click('#submit-input')
  await expect(page.locator('.confirm-value')).toBeVisible()
  await expect(page.locator('#undo-shot')).toHaveCount(0)
})

test('keeps the voice status in the display block and above the fold', async ({ page }) => {
  await prepareWithClub(page)
  await enableVoice(page)
  await startSession(page)

  await expect(page.locator('.voice-status')).toContainText('Hört zu')
  await expect(page.locator('.voice-status')).toHaveAttribute('role', 'status')
  await expect(page.locator('.voice-status')).toHaveAttribute('aria-live', 'polite')
  await expect(page.locator('.voice-status .voice-dot')).toHaveCount(1)

  for (const [width, height] of [
    [390, 844],
    [375, 667],
    [320, 568],
  ]) {
    await page.setViewportSize({ width, height })

    const geometry = await page.evaluate(() => {
      const number = document.querySelector('.input-display').getBoundingClientRect()
      const status = document.querySelector('.voice-status').getBoundingClientRect()
      const submit = document.querySelector('#submit-input').getBoundingClientRect()
      return {
        numberBottom: number.bottom,
        statusTop: status.top,
        statusBottom: status.bottom,
        submitTop: submit.top,
        viewportHeight: innerHeight,
      }
    })

    // Inside the display block: below the number, above the primary action.
    expect(geometry.statusTop).toBeGreaterThanOrEqual(geometry.numberBottom - 1)
    expect(geometry.statusBottom).toBeLessThanOrEqual(geometry.submitTop + 1)
    // Completely visible without scrolling.
    expect(geometry.statusBottom).toBeLessThanOrEqual(geometry.viewportHeight)
  }
})

test('shows no voice status when voice is disabled', async ({ page }) => {
  await prepareWithClub(page)
  await startSession(page)

  await expect(page.locator('.numpad')).toBeVisible()
  await expect(page.locator('.voice-status')).toHaveCount(0)
})

test('keeps the primary action visible at 375, 320 and 200 % text', async ({ page }) => {
  await prepareWithClub(page)
  await startSession(page)

  for (const [width, height] of [
    [375, 667],
    [320, 568],
  ]) {
    await page.setViewportSize({ width, height })

    const geometry = await page.evaluate(() => {
      const box = document.querySelector('#submit-input').getBoundingClientRect()
      return {
        top: box.top,
        bottom: box.bottom,
        height: box.height,
        viewportHeight: innerHeight,
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      }
    })

    expect(geometry.bottom).toBeLessThanOrEqual(geometry.viewportHeight)
    expect(geometry.top).toBeGreaterThanOrEqual(0)
    expect(geometry.height).toBeGreaterThanOrEqual(44)
    expect(geometry.scrollWidth).toBe(geometry.clientWidth)
  }

  // 200 % root text: the number yields, the action does not.
  for (const [width, height] of [
    [390, 844],
    [320, 568],
  ]) {
    await page.setViewportSize({ width, height })
    await page.evaluate(() => {
      document.documentElement.style.fontSize = '32px'
    })

    const large = await page.evaluate(() => {
      const box = document.querySelector('#submit-input').getBoundingClientRect()
      return {
        top: box.top,
        bottom: box.bottom,
        height: box.height,
        viewportHeight: innerHeight,
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      }
    })

    expect(large.bottom).toBeLessThanOrEqual(large.viewportHeight)
    expect(large.top).toBeGreaterThanOrEqual(0)
    expect(large.height).toBeGreaterThanOrEqual(44)
    expect(large.scrollWidth).toBe(large.clientWidth)
  }
})

test('keeps both countdown actions reachable at 320×568', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await prepareWithClub(page)
  await startSession(page)

  const target = await readTargetLine(page)
  await page.click('#submit-input')
  await expect(page.locator('.confirm-value')).toBeVisible()

  const geometry = await page.evaluate(() => {
    const box = (selector) => document.querySelector(selector).getBoundingClientRect()
    const viewport = innerHeight
    return {
      confirm: box('#confirm-shot'),
      correct: box('#correct-shot'),
      viewport,
    }
  })

  expect(geometry.confirm.bottom).toBeLessThanOrEqual(geometry.viewport)
  expect(geometry.confirm.height).toBeGreaterThanOrEqual(44)
  expect(geometry.correct.bottom).toBeLessThanOrEqual(geometry.viewport)
  expect(geometry.correct.height).toBeGreaterThanOrEqual(44)
  await expect(page.locator('.target-line')).toHaveText(target.text)
})
