import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { createClub } from '../repos/clubsRepo.js'
import { saveSession } from '../repos/accountRepo.js'
import { updateSettings } from '../repos/settingsRepo.js'
import { changeLanguage } from '../i18n/index.js'
import { syncNow, testConnection } from './syncService.js'
import { authHeaders } from './httpClient.js'
import { fetchServerCsv } from '../export/serverCsvExportService.js'

const SERVER = 'https://sync.example.test'
const SESSION = {
  token: 'session-token',
  user: { id: 'user-1', email: 'a@example.com' },
}

function jsonResponse(data, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(data),
  }
}

async function enableMultiSync() {
  await updateSettings({
    syncEnabled: true,
    serverUrl: SERVER,
    syncSecret: 'shared-secret',
    authMode: 'multi',
  })
}

describe('authHeaders credentials', () => {
  it('sends the session token in multi mode and the secret in single mode', () => {
    expect(authHeaders({ mode: 'multi', token: 'session-token', secret: 'shared-secret' })).toEqual({
      Authorization: 'Bearer session-token',
    })
    expect(authHeaders({ mode: 'single', token: 'session-token', secret: 'shared-secret' })).toEqual({
      Authorization: 'Bearer shared-secret',
    })
    // No session yet: never fall back to the shared secret in multi mode.
    expect(authHeaders({ mode: 'multi', token: null, secret: 'shared-secret' })).toEqual({})
    expect(authHeaders({ mode: 'single', token: null, secret: '' })).toEqual({})
  })
})

describe('sync in multi mode', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn())
    Object.defineProperty(navigator, 'onLine', { value: true, configurable: true })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('carries the session token, never the shared secret', async () => {
    await createClub({ name: 'SW', minDistance: 60, maxDistance: 110, unit: 'yd' })
    await enableMultiSync()
    await saveSession(SESSION)
    fetch.mockImplementation(async (_url, options) => {
      const batch = JSON.parse(options.body)
      return jsonResponse({
        ackedClubIds: batch.clubs.map((club) => club.id),
        ackedSessionIds: [],
        ackedShotIds: [],
      })
    })

    const result = await syncNow()

    expect(result.status).toBe('success')
    expect(fetch).toHaveBeenCalledTimes(1)
    expect(fetch.mock.calls[0][0]).toBe(`${SERVER}/api/sync`)
    expect(fetch.mock.calls[0][1].headers.Authorization).toBe('Bearer session-token')
  })

  it('keeps the data local and sends nothing while signed out', async () => {
    await createClub({ name: 'SW', minDistance: 60, maxDistance: 110, unit: 'yd' })
    await enableMultiSync()
    await changeLanguage('de')

    const result = await syncNow()

    expect(fetch).not.toHaveBeenCalled()
    expect(result.status).toBe('signedOut')
    expect(result.message).toBe('Sign-in required. Data stays local.')
  })

  it('the connection test carries the session token', async () => {
    await enableMultiSync()
    await saveSession(SESSION)
    fetch.mockResolvedValue(jsonResponse({ status: 'ok' }))

    await testConnection({
      serverUrl: SERVER,
      authMode: 'multi',
      sessionToken: 'session-token',
    })

    expect(fetch.mock.calls[0][1].headers.Authorization).toBe('Bearer session-token')
  })

  it('the server export carries the session token', async () => {
    await saveSession(SESSION)
    fetch.mockResolvedValue({
      ok: true,
      status: 200,
      text: () => Promise.resolve('club,shots\n'),
      headers: { get: () => null },
    })

    await fetchServerCsv({
      serverUrl: SERVER,
      syncSecret: 'shared-secret',
      authMode: 'multi',
      sessionToken: 'session-token',
    })

    expect(fetch.mock.calls[0][1].headers.Authorization).toBe('Bearer session-token')
  })
})
