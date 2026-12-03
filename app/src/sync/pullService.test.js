import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { createClub, getAllClubs, markClubsSynced } from '../repos/clubsRepo.js'
import { createSession, getAllSessions } from '../repos/sessionsRepo.js'
import { createShot, getAllShots } from '../repos/shotsRepo.js'
import { updateSettings } from '../repos/settingsRepo.js'
import { saveSession } from '../repos/accountRepo.js'
import { getDB } from '../db/database.js'
import { mergeSnapshot } from './snapshotMerge.js'
import { pullSnapshot } from './pullService.js'

const SERVER = 'https://sync.example.test'

function remoteSnapshot() {
  return {
    clubs: [{ id: 'club-remote', name: 'PW', minDistance: 90, maxDistance: 130, unit: 'yd' }],
    sessions: [
      {
        id: 'session-remote',
        clubId: 'club-remote',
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
        id: 'shot-remote-1',
        sessionId: 'session-remote',
        clubId: 'club-remote',
        clubName: 'PW',
        targetDistance: 100,
        actualDistance: 96,
        unit: 'yd',
        mode: 'carry',
        createdAt: '2026-12-01T10:05:00.000Z',
      },
    ],
  }
}

function jsonResponse(data, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(data),
  }
}

async function enableSingleSync(overrides = {}) {
  return updateSettings({
    syncEnabled: true,
    serverUrl: SERVER,
    syncSecret: 'secret',
    ...overrides,
  })
}

async function counts() {
  return {
    clubs: (await getAllClubs()).length,
    sessions: (await getAllSessions()).length,
    shots: (await getAllShots()).length,
  }
}

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn())
  Object.defineProperty(navigator, 'onLine', { value: true, configurable: true })
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('pullSnapshot', () => {
  it('restores a snapshot into an empty database and marks the records synced', async () => {
    await enableSingleSync()
    fetch.mockResolvedValue(jsonResponse(remoteSnapshot()))

    const result = await pullSnapshot()

    expect(result).toEqual({
      status: 'success',
      restored: { clubs: 1, sessions: 1, shots: 1, kept: 0 },
    })
    expect(fetch).toHaveBeenCalledTimes(1)
    const [url, options] = fetch.mock.calls[0]
    expect(url).toBe(`${SERVER}/api/data`)
    expect(options.method).toBe('GET')
    expect(options.headers.Authorization).toBe('Bearer secret')

    const clubs = await getAllClubs()
    const sessions = await getAllSessions()
    const shots = await getAllShots()
    expect(clubs).toMatchObject([{ id: 'club-remote', name: 'PW', syncStatus: 'synced' }])
    expect(sessions).toMatchObject([
      { id: 'session-remote', endedAt: '2026-12-01T10:30:00.000Z', syncStatus: 'synced' },
    ])
    expect(shots).toMatchObject([{ id: 'shot-remote-1', syncStatus: 'synced' }])
  })

  it('refreshes an existing synced club in place instead of duplicating it', async () => {
    const club = await createClub({ name: 'SW', minDistance: 60, maxDistance: 110, unit: 'yd' })
    await markClubsSynced([club.id])
    await enableSingleSync()
    fetch.mockResolvedValue(
      jsonResponse({
        clubs: [{ ...remoteSnapshot().clubs[0], id: club.id, name: 'Sand Wedge 56' }],
        sessions: [],
        shots: [],
      })
    )

    await pullSnapshot()

    const clubs = await getAllClubs()
    expect(clubs).toHaveLength(1)
    expect(clubs[0]).toMatchObject({
      id: club.id,
      name: 'Sand Wedge 56',
      minDistance: 90,
      maxDistance: 130,
      syncStatus: 'synced',
    })
  })

  it('leaves pending local records untouched and never deletes them', async () => {
    // A pending club that the server also knows (an interrupted ACK) keeps the
    // local edit: the push that follows the pull resolves the difference.
    const pendingClub = await createClub({
      name: 'SW (lokal)',
      minDistance: 60,
      maxDistance: 110,
      unit: 'yd',
    })
    const pendingSession = await createSession({
      clubId: pendingClub.id,
      clubName: pendingClub.name,
      mode: 'carry',
      rangeMin: 60,
      rangeMax: 110,
      unit: 'yd',
      toleranceMode: 'percent',
      tolerance: 10,
      toleranceUnit: 'yd',
    })
    await createShot({
      sessionId: pendingSession.id,
      clubId: pendingClub.id,
      clubName: pendingClub.name,
      targetDistance: 80,
      actualDistance: 76,
      unit: 'yd',
      mode: 'carry',
    })
    await enableSingleSync()
    fetch.mockResolvedValue(
      jsonResponse({
        ...remoteSnapshot(),
        clubs: [
          ...remoteSnapshot().clubs,
          { id: pendingClub.id, name: 'SW (Server)', minDistance: 1, maxDistance: 2, unit: 'm' },
        ],
      })
    )

    const result = await pullSnapshot()

    expect(result.status).toBe('success')
    expect(result.restored).toMatchObject({ kept: 1 })
    const clubs = await getAllClubs()
    const stored = clubs.find((candidate) => candidate.id === pendingClub.id)
    expect(stored.name).toBe('SW (lokal)')
    expect(stored.syncStatus).toBe('pending')
    // Nothing pending was removed; the restored records were added.
    expect(await counts()).toEqual({ clubs: 2, sessions: 2, shots: 2 })
    expect((await getAllSessions()).some((s) => s.id === pendingSession.id)).toBe(true)
  })

  it('a second pull does not duplicate any record', async () => {
    await enableSingleSync()
    fetch.mockResolvedValue(jsonResponse(remoteSnapshot()))

    await pullSnapshot()
    const second = await pullSnapshot()

    expect(second.restored).toEqual({ clubs: 1, sessions: 1, shots: 1, kept: 0 })
    expect(await counts()).toEqual({ clubs: 1, sessions: 1, shots: 1 })
  })

  it('keeps a locally stored session end when the snapshot has none', async () => {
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
    const database = await getDB()
    await database.put('sessions', {
      ...session,
      endedAt: '2026-12-01T11:00:00.000Z',
      syncStatus: 'synced',
    })
    await enableSingleSync()
    fetch.mockResolvedValue(
      jsonResponse({
        clubs: [],
        sessions: [{ ...remoteSnapshot().sessions[0], id: session.id, endedAt: null }],
        shots: [],
      })
    )

    await pullSnapshot()

    const stored = (await getAllSessions()).find((candidate) => candidate.id === session.id)
    expect(stored.endedAt).toBe('2026-12-01T11:00:00.000Z')
    expect(stored.syncStatus).toBe('synced')
  })

  it('uses the account session token in multi mode', async () => {
    await updateSettings({ syncEnabled: true, serverUrl: SERVER, authMode: 'multi' })
    await saveSession({
      token: 'session-token',
      user: { id: 'user-1', email: 'a@example.com' },
    })
    fetch.mockResolvedValue(jsonResponse(remoteSnapshot()))

    await pullSnapshot()

    expect(fetch.mock.calls[0][1].headers.Authorization).toBe('Bearer session-token')
  })

  it('pulls with the URL and secret passed in before they are saved', async () => {
    // The connection test restores with the typed values (settings still empty).
    fetch.mockResolvedValue(jsonResponse(remoteSnapshot()))

    const result = await pullSnapshot({
      serverUrl: `${SERVER}/`,
      syncSecret: 'typed-secret',
      authMode: 'single',
    })

    expect(result.status).toBe('success')
    expect(fetch.mock.calls[0][0]).toBe(`${SERVER}/api/data`)
    expect(fetch.mock.calls[0][1].headers.Authorization).toBe('Bearer typed-secret')
  })

  it('treats a server without the endpoint as nothing to restore', async () => {
    await enableSingleSync()
    fetch.mockResolvedValue(jsonResponse({ detail: 'Not Found' }, 404))

    await expect(pullSnapshot()).resolves.toEqual({ status: 'skipped', reason: 'unsupported' })
  })

  it('reports a 401 in English and changes no local record', async () => {
    const club = await createClub({ name: 'SW', minDistance: 60, maxDistance: 110, unit: 'yd' })
    await enableSingleSync()
    fetch.mockResolvedValue(jsonResponse({ detail: 'no' }, 401))

    const result = await pullSnapshot()

    expect(result.status).toBe('error')
    expect(result.code).toBe(401)
    expect(result.message).toBe('Sync refused: check server URL and secret. Data stays local.')
    const clubs = await getAllClubs()
    expect(clubs).toHaveLength(1)
    expect(clubs[0]).toMatchObject({ id: club.id, syncStatus: 'pending' })
  })

  it('keeps the data local when the server is unreachable', async () => {
    await enableSingleSync()
    fetch.mockRejectedValue(new TypeError('Failed to fetch'))

    const result = await pullSnapshot()

    expect(result.status).toBe('error')
    expect(result.message).toContain('Server unreachable')
    expect(await counts()).toEqual({ clubs: 0, sessions: 0, shots: 0 })
  })

  it('rejects a response that is not a snapshot', async () => {
    await enableSingleSync()
    fetch.mockResolvedValue(jsonResponse({ sessions: 'nope' }))

    const result = await pullSnapshot()

    expect(result.status).toBe('error')
    expect(result.message).toBe('Invalid server response. Data stays local.')
  })

  it('does not contact the server offline, without a URL or without credentials', async () => {
    await enableSingleSync()
    Object.defineProperty(navigator, 'onLine', { value: false, configurable: true })
    expect((await pullSnapshot()).status).toBe('offline')
    expect(fetch).not.toHaveBeenCalled()

    Object.defineProperty(navigator, 'onLine', { value: true, configurable: true })
    await enableSingleSync({ serverUrl: '' })
    expect((await pullSnapshot()).status).toBe('unconfigured')
    expect(fetch).not.toHaveBeenCalled()

    await updateSettings({ serverUrl: SERVER, authMode: 'multi' })
    expect((await pullSnapshot()).status).toBe('signedOut')
    expect(fetch).not.toHaveBeenCalled()

    await enableSingleSync({ syncSecret: '', authMode: 'single' })
    await expect(pullSnapshot()).resolves.toEqual({
      status: 'skipped',
      reason: 'no-credential',
    })
    expect(fetch).not.toHaveBeenCalled()
  })
})

describe('mergeSnapshot', () => {
  it('ignores records without an id and leaves unrelated records in place', async () => {
    const local = await createClub({ name: 'Driver', minDistance: 180, maxDistance: 220, unit: 'yd' })

    const merged = await mergeSnapshot({
      clubs: [{ name: 'no id' }],
      sessions: [],
      shots: [],
    })

    expect(merged).toEqual({ clubs: 0, sessions: 0, shots: 0, kept: 0 })
    expect(await getAllClubs()).toMatchObject([{ id: local.id, name: 'Driver' }])
  })
})
