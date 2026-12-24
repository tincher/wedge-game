import { test, expect } from './helpers/lang.js'
import { openSettings, openSync, openData } from './helpers/voiceMocks.js'
import { mockAuthMode } from './helpers/accountMocks.js'

// Typing a server URL probes the public auth mode (single here); answer it so
// no request leaves the browser.
test.beforeEach(async ({ page }) => {
  await mockAuthMode(page)
})

const SERVER_URL = 'https://sync.example.test'
const SECRET = 's3cret'
const HEADER =
  'session_started,session_ended,club,mode,range_min,range_max,tolerance_mode,' +
  'session_tolerance,tolerance_unit,shot_nr,target,actual,deviation,unit,within_threshold,synced'
const CSV_BODY =
  `${HEADER}\r\n` +
  '2026-11-27T10:00:00.000Z,2026-11-27T10:30:00.000Z,SW,carry,60,110,percent,10,yd,1,80,74,6,yd,yes,yes\r\n' +
  '2026-11-27T10:00:00.000Z,2026-11-27T10:30:00.000Z,SW,carry,60,110,percent,10,yd,2,80,70,10,yd,no,yes\r\n'

async function enableSync(page) {
  await openSync(page)
  await page.check('#settings-sync-enabled')
  await page.fill('#settings-server', SERVER_URL)
  await expect(page.locator('#settings-sync-secret')).toBeVisible()
  await page.fill('#settings-sync-secret', SECRET)
  await expect(page.locator('#save-sync')).toBeVisible()
  await page.click('#save-sync')
  await expect(page.locator('#config-back')).toBeVisible()
}

async function readDownloadText(download) {
  const stream = await download.createReadStream()
  const chunks = []
  for await (const chunk of stream) {
    chunks.push(chunk)
  }
  return Buffer.concat(chunks).toString('utf8')
}

test('server export button is only visible with configured sync', async ({ page }) => {
  await openSettings(page)
  await openData(page)
  await expect(page.locator('#export-all-csv')).toBeVisible()
  await expect(page.locator('#export-server-csv')).toHaveCount(0)

  await enableSync(page)
  await openData(page)

  await expect(page.locator('#export-server-csv')).toBeVisible()
  await expect(page.locator('#export-server-csv')).toHaveText('Vom Server exportieren')
})

test('server export requests /api/export with the bearer secret and downloads the CSV', async ({ page }) => {
  const requests = []
  await page.route('**/api/export', async (route) => {
    requests.push({ url: route.request().url(), headers: route.request().headers() })
    await route.fulfill({
      status: 200,
      contentType: 'text/csv; charset=utf-8',
      headers: {
        'Content-Disposition': 'attachment; filename="wedge-server-all-sessions-2026-11-28.csv"',
      },
      body: CSV_BODY,
    })
  })

  await openSettings(page)
  await enableSync(page)
  await openData(page)

  const downloadPromise = page.waitForEvent('download')
  await page.click('#export-server-csv')
  const download = await downloadPromise

  // The cross-origin response header is not exposed to the page, so the app
  // falls back to the local date in the file name (see serverCsvExportService).
  const now = new Date()
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`
  expect(download.suggestedFilename()).toBe(`wedge-server-all-sessions-${today}.csv`)
  expect(await readDownloadText(download)).toBe(CSV_BODY)

  expect(requests).toHaveLength(1)
  expect(requests[0].url).toBe(`${SERVER_URL}/api/export`)
  expect(requests[0].headers.authorization).toBe(`Bearer ${SECRET}`)

  await expect(page.locator('#export-server-notice')).toContainText(
    'CSV vom Server exportiert'
  )
})

test('server export 401 shows a readable error and downloads nothing', async ({ page }) => {
  const downloads = []
  page.on('download', (download) => downloads.push(download))

  await page.route('**/api/export', (route) =>
    route.fulfill({
      status: 401,
      contentType: 'application/json',
      body: '{"detail":"Sync nicht autorisiert: Secret ist falsch."}',
    })
  )

  await openSettings(page)
  await enableSync(page)
  await openData(page)
  await page.click('#export-server-csv')

  const notice = page.locator('#export-server-notice')
  await expect(notice).toBeVisible()
  await expect(notice).toContainText('not authorized')

  await page.waitForTimeout(500)
  expect(downloads).toHaveLength(0)
})

test('server export while offline shows a readable error and downloads nothing', async ({ page, context }) => {
  const downloads = []
  page.on('download', (download) => downloads.push(download))

  await openSettings(page)
  await enableSync(page)
  await openData(page)

  await context.setOffline(true)
  await page.click('#export-server-csv')

  const notice = page.locator('#export-server-notice')
  await expect(notice).toBeVisible()
  // The UI is German (pinned) but error copy is always English.
  await expect(page.getByRole('button', { name: 'Vom Server exportieren' })).toBeVisible()
  await expect(notice).toContainText('Export failed')
  await expect(notice).toContainText('unreachable')
  await expect(notice).not.toContainText('nicht erreichbar')
  await expect(notice).not.toContainText('fehlgeschlagen')

  await page.waitForTimeout(500)
  expect(downloads).toHaveLength(0)
})
