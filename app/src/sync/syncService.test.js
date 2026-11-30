import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { createClub } from '../repos/clubsRepo.js'
import { createSession, endSession, getAllSessions } from '../repos/sessionsRepo.js'
import { createShot, getAllShots } from '../repos/shotsRepo.js'
import { getSettings, updateSettings } from '../repos/settingsRepo.js'
import { getDB } from '../db/database.js'
import { changeLanguage } from '../i18n/index.js'
import {
  acceptLanguage,
  buildSnapshot,
  isPending,
  isSyncInflight,
  normalizeServerUrl,
  serverHeaders,
  shortLanguage,
  syncNow,
  testConnection,
} from './syncService.js'

const ACK_ALL = (batch) => ({
  ackedClubIds: batch.clubs.map((club) => club.id),
  ackedSessionIds: batch.sessions.map((session) => session.id),
  ackedShotIds: batch.shots.map((shot) => shot.id),
})

function jsonResponse(data, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(data),
  }
}

async function seed({ shots = 2 } = {}) {
  const club = await createClub({ name: 'SW', minDistance: 60, maxDistance: 110, unit: 'yd' })
  const session = await createSession({
    clubId: club.id,
    clubName: club.name,
    mode: 'carry',
    rangeMin: 60,
    rangeMax: 110,
    unit: 'yd',
    toleranceMode: 'percent',
    tolerance: 10,
    toleranceUnit: 'yd',
  })
  await endSession(session.id)
  for (let index = 0; index < shots; index += 1) {
    await createShot({
      sessionId: session.id,
      clubId: club.id,
      clubName: club.name,
      targetDistance: 80,
      actualDistance: 76 + index,
      unit: 'yd',
      mode: 'carry',
    })
  }
  return { club, session }
}

async function enableSync(overrides = {}) {
  return updateSettings({
    syncEnabled: true,
    serverUrl: 'https://sync.example.test/',
    syncSecret: 'secret',
    ...overrides,
  })
}

describe('syncService', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn())
    Object.defineProperty(navigator, 'onLine', { value: true, configurable: true })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('normalizes explicit http(s) URLs and treats empty/invalid ones as not configured', () => {
    expect(normalizeServerUrl(' https://sync.example.test/ ')).toBe('https://sync.example.test')
    expect(normalizeServerUrl('http://localhost:8080//')).toBe('http://localhost:8080')
    expect(normalizeServerUrl('')).toBeNull()
    expect(normalizeServerUrl('   ')).toBeNull()
    expect(normalizeServerUrl('ftp://example.test')).toBeNull()
    expect(normalizeServerUrl('not a url')).toBeNull()
  })

  it('derives a short Accept-Language from the UI language or the browser', () => {
    expect(shortLanguage('en-US')).toBe('en')
    expect(shortLanguage(' DE-de ')).toBe('de')
    expect(shortLanguage(undefined)).toBe('')

    expect(acceptLanguage('en')).toBe('en')
    expect(acceptLanguage('de')).toBe('de')
    // No resolved UI language: the browser's short tag wins, then English.
    expect(acceptLanguage('', 'fr-CH')).toBe('fr')
    expect(acceptLanguage('', 'en-GB')).toBe('en')
    expect(acceptLanguage('', '')).toBe('en')

    // The header carries the language and nothing else.
    expect(serverHeaders()).toEqual({ 'Accept-Language': 'de' })
    expect(serverHeaders('secret')).toEqual({
      'Accept-Language': 'de',
      Authorization: 'Bearer secret',
    })
  })

  it.each([
    ['de', 'de'],
    ['en', 'en'],
  ])('sends Accept-Language %s with the sync request', async (language, expected) => {
    await seed({ shots: 1 })
    await enableSync()
    await changeLanguage(language)
    fetch.mockImplementation(async (url, options) => jsonResponse(ACK_ALL(JSON.parse(options.body))))

    await syncNow()

    expect(fetch.mock.calls[0][1].headers['Accept-Language']).toBe(expected)
  })

  it('builds a pending snapshot in clubs → sessions → shots order', async () => {
    const { club, session } = await seed({ shots: 2 })

    const batch = await buildSnapshot()

    expect(batch.clubs).toEqual([
      { id: club.id, name: 'SW', minDistance: 60, maxDistance: 110, unit: 'yd' },
    ])
    expect(batch.sessions).toHaveLength(1)
    expect(batch.sessions[0]).toMatchObject({
      id: session.id,
      toleranceMode: 'percent',
      tolerance: 10,
      toleranceUnit: 'yd',
    })
    expect(batch.shots).toHaveLength(2)
    expect(batch.shots[0]).not.toHaveProperty('syncStatus')
  })

  it('sends the device language in the push-only settings payload', async () => {
    await seed({ shots: 1 })
    await updateSettings({ language: 'en' })

    const batch = await buildSnapshot()
    expect(batch.settings).toEqual({ language: 'en' })
  })

  it('never lets an incoming settings payload overwrite the device language', async () => {
    await seed({ shots: 1 })
    await enableSync()
    await updateSettings({ language: 'en' })

    fetch.mockImplementation(async (url, options) => ({
      ...jsonResponse({
        ...ACK_ALL(JSON.parse(options.body)),
        settings: { language: 'de' },
      }),
    }))

    const result = await syncNow()
    expect(result.status).toBe('success')
    expect((await getSettings()).language).toBe('en')
  })

  it('posts the batch with bearer secret and marks exactly the acked IDs as synced', async () => {
    const { session } = await seed({ shots: 2 })
    await enableSync()

    fetch.mockImplementation(async (url, options) => {
      return jsonResponse(ACK_ALL(JSON.parse(options.body)))
    })

    const result = await syncNow()

    expect(result.status).toBe('success')
    expect(result.count).toBe(4)
    expect(fetch).toHaveBeenCalledTimes(1)
    const [url, options] = fetch.mock.calls[0]
    expect(url).toBe('https://sync.example.test/api/sync')
    expect(options.method).toBe('POST')
    expect(options.headers.Authorization).toBe('Bearer secret')
    expect(options.headers['Content-Type']).toBe('application/json')

    const body = JSON.parse(options.body)
    expect(body.clubs).toHaveLength(1)
    expect(body.sessions).toHaveLength(1)
    expect(body.shots).toHaveLength(2)

    // Keep-and-Mark: records stay stored, only the status changes.
    const sessions = await getAllSessions()
    const shots = await getAllShots()
    expect(sessions).toHaveLength(1)
    expect(sessions[0].id).toBe(session.id)
    expect(sessions[0].syncStatus).toBe('synced')
    expect(shots).toHaveLength(2)
    expect(shots.every((shot) => shot.syncStatus === 'synced')).toBe(true)

    const settings = await getSettings()
    expect(settings.lastSyncCount).toBe(4)
    expect(settings.lastSyncAt).toBeTruthy()

    // A second run has no pending records but still successfully contacts the
    // server with an empty batch (needed by the retention cleanup).
    fetch.mockImplementation(async (url, options) => jsonResponse(ACK_ALL(JSON.parse(options.body))))
    const second = await syncNow()
    expect(second.count).toBe(0)
    expect(JSON.parse(fetch.mock.calls[1][1].body)).toEqual({
      settings: { language: null },
      clubs: [],
      sessions: [],
      shots: [],
    })
  })

  it('marks only the acked subset and leaves the rest pending', async () => {
    await seed({ shots: 2 })
    await enableSync()

    fetch.mockImplementation(async (url, options) => {
      const body = JSON.parse(options.body)
      return jsonResponse({
        ackedClubIds: body.clubs.map((club) => club.id),
        ackedSessionIds: body.sessions.map((session) => session.id),
        ackedShotIds: [body.shots[0].id],
      })
    })

    await syncNow()

    const shots = await getAllShots()
    expect(shots.filter((shot) => shot.syncStatus === 'synced')).toHaveLength(1)
    expect(shots.filter((shot) => shot.syncStatus === 'pending')).toHaveLength(1)
  })

  it('never marks IDs that were not part of the sent snapshot', async () => {
    await seed({ shots: 1 })
    await enableSync()

    fetch.mockImplementation(async () =>
      jsonResponse({
        ackedClubIds: ['foreign-club'],
        ackedSessionIds: ['foreign-session'],
        ackedShotIds: ['foreign-shot'],
      })
    )

    const result = await syncNow()

    expect(result.count).toBe(0)
    expect((await getAllSessions())[0].syncStatus).toBe('pending')
    expect((await getAllShots())[0].syncStatus).toBe('pending')
  })

  it('keeps everything pending on 401 and explains the URL/secret hint', async () => {
    await seed({ shots: 2 })
    await enableSync()
    fetch.mockImplementation(async () => jsonResponse({ detail: 'no' }, 401))

    const result = await syncNow()

    expect(result.status).toBe('error')
    expect(result.code).toBe(401)
    // The HTTP code stays in `code`, not in the visible message.
    expect(result.message).not.toContain('401')
    expect(result.message).toContain('Sync abgelehnt')
    expect(result.message).toContain('Secret')
    expect(result.message).toContain('Daten bleiben lokal')
    expect((await getAllSessions())[0].syncStatus).toBe('pending')
    expect((await getAllShots()).every((shot) => shot.syncStatus === 'pending')).toBe(true)
    const settings = await getSettings()
    expect(settings.lastSyncAt).toBeNull()
  })

  it('keeps everything pending when the server is unreachable', async () => {
    await seed({ shots: 1 })
    await enableSync()
    fetch.mockRejectedValue(new TypeError('Failed to fetch'))

    const result = await syncNow()

    expect(result.status).toBe('error')
    expect(result.message).toContain('Daten bleiben lokal')
    expect((await getAllShots())[0].syncStatus).toBe('pending')
  })

  it('rejects an invalid server response', async () => {
    await seed({ shots: 1 })
    await enableSync()
    fetch.mockImplementation(async () => jsonResponse({ ackedShotIds: 'nope' }))

    const result = await syncNow()

    expect(result.status).toBe('error')
    expect(result.message).toContain('Ungültige Server-Antwort')
    expect((await getAllShots())[0].syncStatus).toBe('pending')
  })

  it('does nothing when sync is disabled, offline or has no URL', async () => {
    await seed({ shots: 1 })

    expect((await syncNow()).status).toBe('disabled')
    expect(fetch).not.toHaveBeenCalled()

    await enableSync({ serverUrl: '' })
    expect((await syncNow()).status).toBe('unconfigured')
    expect(fetch).not.toHaveBeenCalled()

    await enableSync()
    Object.defineProperty(navigator, 'onLine', { value: false, configurable: true })
    expect((await syncNow()).status).toBe('offline')
    expect(fetch).not.toHaveBeenCalled()
    expect(isPending((await getAllShots())[0])).toBe(true)
  })

  it('guards against concurrent runs', async () => {
    await seed({ shots: 1 })
    await enableSync()

    let resolveFetch
    fetch.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveFetch = resolve
        })
    )

    const first = syncNow()
    const second = syncNow()
    expect(second).toBe(first)
    expect(isSyncInflight()).toBe(true)

    await vi.waitFor(() => {
      if (!resolveFetch) throw new Error('fetch not started')
    })
    const body = JSON.parse(fetch.mock.calls[0][1].body)
    resolveFetch(jsonResponse(ACK_ALL(body)))

    await first
    expect(fetch).toHaveBeenCalledTimes(1)
    expect(isSyncInflight()).toBe(false)
  })

  it('removes a synced session beyond the retention window after a successful sync', async () => {
    const { session } = await seed({ shots: 1 })
    await enableSync({ storageMode: 'minimal-local', retentionDays: 0 })
    const database = await getDB()
    const stored = await database.get('sessions', session.id)
    await database.put('sessions', {
      ...stored,
      startedAt: new Date(Date.now() - 40 * 24 * 60 * 60 * 1000).toISOString(),
    })

    fetch.mockImplementation(async (url, options) =>
      jsonResponse(ACK_ALL(JSON.parse(options.body)))
    )
    const result = await syncNow()

    expect(result.status).toBe('success')
    expect(result.cleanup).toEqual({ removed: 1 })
    expect(await getAllSessions()).toHaveLength(0)
    expect(await getAllShots()).toHaveLength(0)
  })

  it('removes nothing when the sync fails in "minimal-local"', async () => {
    const { session } = await seed({ shots: 1 })
    await enableSync({ storageMode: 'minimal-local', retentionDays: 0 })
    const database = await getDB()
    const stored = await database.get('sessions', session.id)
    await database.put('sessions', {
      ...stored,
      startedAt: new Date(Date.now() - 40 * 24 * 60 * 60 * 1000).toISOString(),
      syncStatus: 'synced',
    })

    fetch.mockImplementation(async () => jsonResponse({ detail: 'no' }, 401))
    await syncNow()

    expect(await getAllSessions()).toHaveLength(1)
    expect(await getAllShots()).toHaveLength(1)
  })

  it.each([
    ['de', 'de'],
    ['en', 'en'],
  ])('sends Accept-Language %s with the health request', async (language, expected) => {
    await changeLanguage(language)
    fetch.mockImplementation(async () => jsonResponse({ status: 'ok' }))

    await expect(
      testConnection({ serverUrl: 'https://sync.example.test', syncSecret: 'secret' })
    ).resolves.toBe(true)

    expect(fetch.mock.calls[0][1].headers['Accept-Language']).toBe(expected)
  })

  it('tests the health endpoint without touching local data', async () => {    fetch.mockImplementation(async (url) => {
      expect(url).toBe('https://sync.example.test/api/health')
      return jsonResponse({ status: 'ok' })
    })

    await expect(
      testConnection({ serverUrl: 'https://sync.example.test', syncSecret: 'secret' })
    ).resolves.toBe(true)
    expect(fetch.mock.calls[0][1].headers.Authorization).toBe('Bearer secret')

    fetch.mockImplementation(async () => jsonResponse({ status: 'nope' }))
    await expect(
      testConnection({ serverUrl: 'https://sync.example.test', syncSecret: 'secret' })
    ).rejects.toThrow('Unerwartete Antwort')

    fetch.mockRejectedValue(new TypeError('Failed to fetch'))
    await expect(
      testConnection({ serverUrl: 'https://sync.example.test', syncSecret: 'secret' })
    ).rejects.toThrow('nicht erreichbar')
  })
})
