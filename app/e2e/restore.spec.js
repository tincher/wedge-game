import { test, expect } from './helpers/lang.js'
import { openSync } from './helpers/voiceMocks.js'
import { readStore, writeSettings, writeStore } from './helpers/settings.js'
import {
  SESSION_TOKEN,
  SERVER_URL,
  emptySnapshot,
  expectSignedIn,
  mockAuthServer,
} from './helpers/accountMocks.js'

/**
 * App half of `pull-restore-sync`: a sign-in (fresh device or cleared local
 * data) pulls the user's snapshot from `GET /api/data`, merges it by record ID
 * and marks the restored records `synced` – without duplicating anything and
 * without dropping locally pending records.
 *
 * Everything runs against the mocked server of `helpers/accountMocks.js`, so no
 * real account, SMTP or database is needed. The German UI comes from
 * `helpers/lang.js`.
 */

const SNAPSHOT = {
  clubs: [{ id: 'club-pw', name: 'PW', minDistance: 90, maxDistance: 130, unit: 'yd' }],
  sessions: [
    {
      id: 'session-restored',
      clubId: 'club-pw',
      clubName: 'PW',
      mode: 'carry',
      rangeMin: 90,
      rangeMax: 130,
      unit: 'yd',
      toleranceMode: 'percent',
      tolerance: 10,
      toleranceUnit: 'yd',
      startedAt: '2026-12-01T10:00:00.000Z',
      endedAt: '2026-12-01T10:30:00.000Z',
    },
  ],
  shots: [
    {
      id: 'shot-restored-1',
      sessionId: 'session-restored',
      clubId: 'club-pw',
      clubName: 'PW',
      targetDistance: 110,
      actualDistance: 106,
      unit: 'yd',
      mode: 'carry',
      createdAt: '2026-12-01T10:05:00.000Z',
    },
    {
      id: 'shot-restored-2',
      sessionId: 'session-restored',
      clubId: 'club-pw',
      clubName: 'PW',
      targetDistance: 110,
      actualDistance: 102,
      unit: 'yd',
      mode: 'carry',
      createdAt: '2026-12-01T10:06:00.000Z',
    },
  ],
}

/** A locally pending session and shot the server does not know yet. */
function localPendingRecords() {
  return {
    sessions: [
      {
        id: 'session-local-pending',
        clubId: 'club-local',
        clubName: 'SW',
        mode: 'carry',
        rangeMin: 60,
        rangeMax: 110,
        unit: 'yd',
        toleranceMode: 'percent',
        tolerance: 10,
        toleranceUnit: 'yd',
        startedAt: '2026-12-02T09:00:00.000Z',
        endedAt: '2026-12-02T09:30:00.000Z',
        syncStatus: 'pending',
      },
    ],
    shots: [
      {
        id: 'shot-local-pending',
        sessionId: 'session-local-pending',
        clubId: 'club-local',
        clubName: 'SW',
        targetDistance: 80,
        actualDistance: 77,
        unit: 'yd',
        mode: 'carry',
        createdAt: '2026-12-02T09:05:00.000Z',
        syncStatus: 'pending',
      },
    ],
  }
}

/**
 * Prepares a device: one boot so the app persists its database and language,
 * then the stored sync settings for the mocked multi-mode server.
 */
async function prepareDevice(page, settings = {}) {
  await page.goto('/')
  await expect(page.locator('.setup-view')).toBeVisible()
  await writeSettings(page, {
    serverUrl: SERVER_URL,
    authMode: 'multi',
    ...settings,
  })
}

/** Opens the app with a verify fragment as a fresh document (runs boot verify). */
async function signInWithMagicLink(page, code = 'code-abc') {
  await page.goto('about:blank')
  await page.goto(`/#verify=${code}`)
}

test('a sign-in on a fresh device restores the history and marks it synced', async ({ page }) => {
  const requests = await mockAuthServer(page, { authMode: 'multi', snapshot: SNAPSHOT })
  await prepareDevice(page)

  await signInWithMagicLink(page)
  await expectSignedIn(page)

  // The pull happens on the sign-in, with the account session token.
  await expect.poll(() => requests.data.length, { timeout: 10000 }).toBeGreaterThanOrEqual(1)
  expect(requests.data[0].method).toBe('GET')
  expect(requests.data[0].headers.authorization).toBe(`Bearer ${SESSION_TOKEN}`)

  // Clubs, session and shots were merged and are marked as synced.
  await expect.poll(async () => (await readStore(page, 'sessions')).length).toBe(1)
  const sessions = await readStore(page, 'sessions')
  expect(sessions[0]).toMatchObject({ id: 'session-restored', syncStatus: 'synced' })
  const shots = await readStore(page, 'shots')
  expect(shots.map((shot) => shot.id).sort()).toEqual(['shot-restored-1', 'shot-restored-2'])
  expect(shots.every((shot) => shot.syncStatus === 'synced')).toBe(true)
  const clubs = await readStore(page, 'clubs')
  expect(clubs).toMatchObject([{ id: 'club-pw', name: 'PW', syncStatus: 'synced' }])

  // The restored history is visible in the history hub (a fresh app start, the
  // restored data comes from IndexedDB and the setup already defaults to PW).
  await page.goto('/')
  await expect(page.locator('.setup-view')).toBeVisible()
  await page.click('#open-sessions')
  await expect(page.locator('.sessions-view')).toBeVisible()
  await expect(page.locator('.session-item-title')).toHaveText('PW')
  await expect(page.locator('.session-item')).toHaveCount(1)
})

test('a pull refreshes an existing club instead of duplicating it and keeps pending records', async ({
  page,
}) => {
  await mockAuthServer(page, { authMode: 'multi', snapshot: SNAPSHOT })
  await prepareDevice(page, { syncEnabled: false })

  // The device already knows the club (synced once) and holds local work that
  // was never uploaded.
  await writeStore(page, 'clubs', [
    {
      id: 'club-pw',
      name: 'PW (alt)',
      minDistance: 80,
      maxDistance: 120,
      unit: 'yd',
      syncStatus: 'synced',
    },
  ])
  const pending = localPendingRecords()
  await writeStore(page, 'sessions', pending.sessions)
  await writeStore(page, 'shots', pending.shots)

  await signInWithMagicLink(page)
  await expectSignedIn(page)

  // Refreshed in place: still exactly one club with that id, now the server's data.
  await expect.poll(async () => (await readStore(page, 'clubs')).length).toBe(1)
  const clubs = await readStore(page, 'clubs')
  expect(clubs[0]).toMatchObject({
    id: 'club-pw',
    name: 'PW',
    minDistance: 90,
    maxDistance: 130,
    syncStatus: 'synced',
  })

  // Nothing pending was deleted or overwritten: the local session/shot survive
  // as pending, the restored ones were added.
  const sessions = await readStore(page, 'sessions')
  const localSession = sessions.find((session) => session.id === 'session-local-pending')
  expect(localSession).toMatchObject({ syncStatus: 'pending' })
  expect(sessions.find((session) => session.id === 'session-restored')).toMatchObject({
    syncStatus: 'synced',
  })
  const shots = await readStore(page, 'shots')
  expect(shots.find((shot) => shot.id === 'shot-local-pending')).toMatchObject({
    syncStatus: 'pending',
  })
})

test('a second pull restores nothing twice and pushes no restored record', async ({ page }) => {
  const requests = await mockAuthServer(page, { authMode: 'multi', snapshot: SNAPSHOT })
  await prepareDevice(page, { syncEnabled: true })

  await signInWithMagicLink(page)
  await expectSignedIn(page)
  await expect.poll(async () => (await readStore(page, 'sessions')).length).toBe(1)

  // Manual "Jetzt synchronisieren": a second pull plus the push of local
  // pending records (none here, so an empty batch).
  await openSync(page)
  await page.click('#sync-now')

  await expect.poll(() => requests.data.length, { timeout: 10000 }).toBeGreaterThanOrEqual(2)
  await expect.poll(() => requests.sync.length, { timeout: 10000 }).toBeGreaterThanOrEqual(1)

  // No duplicates: everything is still there exactly once.
  expect(await readStore(page, 'clubs')).toHaveLength(1)
  expect(await readStore(page, 'sessions')).toHaveLength(1)
  expect(await readStore(page, 'shots')).toHaveLength(2)
  // The push carried none of the restored records (they are already `synced`).
  expect(requests.sync[0].body.clubs).toEqual([])
  expect(requests.sync[0].body.sessions).toEqual([])
  expect(requests.sync[0].body.shots).toEqual([])
})

test('a plain app start never pulls the snapshot', async ({ page }) => {
  const requests = await mockAuthServer(page, { authMode: 'multi', snapshot: emptySnapshot() })
  await prepareDevice(page, { syncEnabled: true })

  // No sign-in, no connection test, no manual sync: only a sign-in pulls.
  await page.reload()
  await expect(page.locator('.setup-view')).toBeVisible()
  await page.waitForTimeout(500)

  expect(requests.data).toHaveLength(0)
})
