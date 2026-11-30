import { test, expect } from './helpers/lang.js'
import { installVoiceMocks, openSettings, addClub, startSession, openUnit, openData } from './helpers/voiceMocks.js'

const HEADER =
  'session_started,session_ended,club,mode,range_min,range_max,tolerance_mode,' +
  'session_tolerance,tolerance_unit,shot_nr,target,actual,deviation,unit,within_threshold,synced'

// crypto.getRandomValues drives the random target. Pin it so a club range
// [min, max] yields `min + offset % (max - min + 1)` (here 70–90 -> 80).
async function pinRandomTarget(page, offset) {
  await page.addInitScript((value) => {
    const original = crypto.getRandomValues.bind(crypto)
    crypto.getRandomValues = (array) => {
      if (array instanceof Uint32Array && array.length === 1) {
        array[0] = value
        return array
      }
      return original(array)
    }
  }, offset)
}

async function readDownloadText(download) {
  const stream = await download.createReadStream()
  const chunks = []
  for await (const chunk of stream) {
    chunks.push(chunk)
  }
  return Buffer.concat(chunks).toString('utf8')
}

function parseCsv(text) {
  return text
    .replace(/\r\n$/, '')
    .split('\r\n')
    .map((line) => line.split(','))
}

async function enablePercentTolerance(page, value) {
  await openUnit(page)
  await page.selectOption('#settings-threshold-mode', 'percent')
  await page.fill('#settings-threshold', String(value))
  await expect(page.locator('#unit-saved')).toHaveText('Gespeichert', { timeout: 5000 })
}

async function enterShot(page, value) {
  for (const digit of String(value)) {
    await page.click(`.numpad-key[data-key="${digit}"]`)
  }
  await page.click('#submit-input')
  await expect(page.locator('.confirm-value')).toContainText(String(value))
  await page.click('#confirm-shot')
  await expect(page.locator('.numpad')).toBeVisible({ timeout: 5000 })
}

async function endSessionAndWaitForStats(page) {
  await page.click('text=Beenden')
  await expect(page.locator('h1')).toHaveText('Session-Zusammenfassung')
}

test('single export downloads the shown session as CSV', async ({ page }) => {
  await installVoiceMocks(page)
  await pinRandomTarget(page, 10) // club range 70–90 -> target 80
  await openSettings(page)
  await addClub(page, { min: '70', max: '90' })
  await enablePercentTolerance(page, 10)
  await startSession(page)

  // Target 80, 10 % = 8: 74 (deviation 6) is a hit, 70 (deviation 10) is not.
  await enterShot(page, 74)
  await enterShot(page, 70)
  await endSessionAndWaitForStats(page)

  const downloadPromise = page.waitForEvent('download')
  await page.click('#export-session-csv')
  const download = await downloadPromise

  expect(download.suggestedFilename()).toMatch(/^wedge-session-\d{4}-\d{2}-\d{2}\.csv$/)
  const csv = await readDownloadText(download)
  const rows = parseCsv(csv)

  expect(rows[0].join(',')).toBe(HEADER)
  expect(rows).toHaveLength(3)

  const data = rows.slice(1)
  expect(data.map((row) => row[9])).toEqual(['1', '2'])
  for (const row of data) {
    expect(row[2]).toBe('SW')
    expect(row[3]).toBe('carry')
    expect(row[4]).toBe('70')
    expect(row[5]).toBe('90')
    expect(row[6]).toBe('percent')
    expect(row[7]).toBe('10')
    expect(row[8]).toBe('yd')
    expect(row[10]).toBe('80')
    expect(row[13]).toBe('yd')
    expect(row[15]).toBe('no')
    expect(row[0]).not.toBe('')
  }
  expect(data.map((row) => [row[11], row[12], row[14]])).toEqual([
    ['74', '6', 'yes'],
    ['70', '10', 'no'],
  ])
})

test('all export downloads every local session as one CSV', async ({ page }) => {
  await installVoiceMocks(page)
  await pinRandomTarget(page, 10) // target 80
  await openSettings(page)
  await addClub(page, { min: '70', max: '90' })
  await enablePercentTolerance(page, 10)
  await startSession(page)

  await enterShot(page, 76)
  await enterShot(page, 74)
  await endSessionAndWaitForStats(page)

  await page.click('#open-config')
  await openData(page)
  await expect(page.locator('#export-all-csv')).toBeVisible()

  const downloadPromise = page.waitForEvent('download')
  await page.click('#export-all-csv')
  const download = await downloadPromise

  expect(download.suggestedFilename()).toMatch(/^wedge-all-sessions-\d{4}-\d{2}-\d{2}\.csv$/)
  const rows = parseCsv(await readDownloadText(download))

  expect(rows[0].join(',')).toBe(HEADER)
  expect(rows).toHaveLength(3)
  expect(rows.slice(1).map((row) => row[11])).toEqual(['76', '74'])
  expect(rows.slice(1).every((row) => row[14] === 'yes')).toBe(true)

  await expect(page.locator('#export-all-notice')).toContainText('2 Zeilen exportiert')
})

test('export works offline with the service worker active', async ({ page, context }) => {
  await installVoiceMocks(page)
  await pinRandomTarget(page, 10) // target 80
  await openSettings(page)
  await addClub(page, { min: '70', max: '90' })
  await enablePercentTolerance(page, 10)
  await startSession(page)

  await enterShot(page, 74)
  await endSessionAndWaitForStats(page)

  // Wait until the generated worker precached the shell, then reopen the app
  // with a fresh navigation so the worker controls the document.
  await page.waitForFunction(
    async () => {
      const registration = await navigator.serviceWorker.getRegistration()
      return registration?.active?.state === 'activated'
    },
    { timeout: 60000 }
  )
  await page.goto('/?relaunch=1')
  await expect(page.getByRole('button', { name: 'Session starten' })).toBeVisible()
  await page.waitForTimeout(1000)

  await context.setOffline(true)
  await page.reload()
  await expect(page.locator('.status-bar')).toContainText('Offline')

  // The export must come entirely from IndexedDB – no network involved.
  await page.getByRole('button', { name: 'Einstellungen' }).click()
  await openData(page)
  const downloadPromise = page.waitForEvent('download')
  await page.click('#export-all-csv')
  const download = await downloadPromise

  const rows = parseCsv(await readDownloadText(download))
  expect(rows[0].join(',')).toBe(HEADER)
  expect(rows).toHaveLength(2)
  expect(rows[1][11]).toBe('74')
})

test('all export shows a hint instead of a download when no session exists', async ({ page }) => {
  const downloads = []
  page.on('download', (download) => downloads.push(download))

  await page.goto('/')
  await page.getByRole('button', { name: 'Einstellungen' }).click()
  await openData(page)
  await expect(page.locator('#export-all-csv')).toBeVisible()

  await page.click('#export-all-csv')

  const notice = page.locator('#export-all-notice')
  await expect(notice).toBeVisible()
  await expect(notice).toContainText('Keine Sessions vorhanden')

  await page.waitForTimeout(500)
  expect(downloads).toHaveLength(0)
})
