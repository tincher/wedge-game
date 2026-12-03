import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { loadModelForClub, isValidModel, modelEndpoint } from './modelService.js'
import { getStoredModel, saveModel } from '../repos/modelsRepo.js'
import { updateSettings } from '../repos/settingsRepo.js'
import { saveSession } from '../repos/accountRepo.js'

const CLUB_ID = 'club-1'

function makePayload(overrides = {}) {
  return {
    club_id: CLUB_ID,
    club_name: 'SW',
    unit: 'm',
    threshold: 10,
    epsilon: 0.1,
    generated_at: '2026-11-30T12:00:00+00:00',
    sample_count: 42,
    weights: [
      { distance: 70, weight: 0.2 },
      { distance: 80, weight: 0.5 },
      { distance: 90, weight: 0.3 },
    ],
    ...overrides,
  }
}

function jsonResponse(data, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(data),
  }
}

async function configure({ authMode = 'single', syncSecret = 'secret' } = {}) {
  return updateSettings({
    serverUrl: 'https://sync.example.test/',
    syncSecret,
    authMode,
  })
}

describe('modelService', () => {
  beforeEach(async () => {
    vi.stubGlobal('fetch', vi.fn())
    Object.defineProperty(navigator, 'onLine', { value: true, configurable: true })
    await configure()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('normalizes the endpoint URL (trailing slash, encoding)', () => {
    expect(modelEndpoint('https://sync.example.test/', 'club-1')).toBe(
      'https://sync.example.test/api/model/club-1'
    )
    expect(modelEndpoint('', 'club-1')).toBeNull()
    expect(modelEndpoint('  ', 'club-1')).toBeNull()
    expect(modelEndpoint('not a url', 'club-1')).toBeNull()
  })

  it('accepts only the mandatory model contract fields', () => {
    expect(isValidModel(makePayload(), CLUB_ID)).toBe(true)
    expect(isValidModel(null, CLUB_ID)).toBe(false)
    expect(isValidModel(makePayload({ weights: [] }), CLUB_ID)).toBe(false)
    expect(isValidModel(makePayload({ weights: undefined }), CLUB_ID)).toBe(false)
    expect(isValidModel(makePayload({ weights: [{ distance: 80 }] }), CLUB_ID)).toBe(false)
    // A payload of another club must not be stored under this club.
    expect(isValidModel(makePayload({ club_id: 'club-2' }), CLUB_ID)).toBe(false)
    expect(isValidModel(makePayload({ club_id: undefined }), CLUB_ID)).toBe(false)
  })

  it('downloads the model, sends the bearer and stores it locally', async () => {
    fetch.mockResolvedValue(jsonResponse(makePayload()))

    const result = await loadModelForClub(CLUB_ID)

    expect(result.status).toBe('loaded')
    expect(result.model.clubId).toBe(CLUB_ID)
    expect(result.model.fetchedAt).toEqual(expect.any(String))
    expect(fetch).toHaveBeenCalledTimes(1)

    const [url, options] = fetch.mock.calls[0]
    expect(url).toBe('https://sync.example.test/api/model/club-1')
    expect(options.method).toBe('GET')
    expect(options.headers).toEqual({ Authorization: 'Bearer secret' })

    const stored = await getStoredModel(CLUB_ID)
    expect(stored).toEqual(makePayload())
  })

  it('sends the account token in multi mode', async () => {
    await configure({ authMode: 'multi' })
    await saveSession({ token: 'session-token', email: 'a@example.test', userId: 'u-1' })
    fetch.mockResolvedValue(jsonResponse(makePayload()))

    await loadModelForClub(CLUB_ID)

    expect(fetch.mock.calls[0][1].headers).toEqual({ Authorization: 'Bearer session-token' })
  })

  it('reports a 404 as "not found" and keeps the cached model', async () => {
    await saveModel(makePayload({ sample_count: 7 }))
    fetch.mockResolvedValue(jsonResponse({ detail: 'No model' }, 404))

    const result = await loadModelForClub(CLUB_ID)

    expect(result).toEqual({ status: 'not-found' })
    expect((await getStoredModel(CLUB_ID)).sample_count).toBe(7)
  })

  it('reports an unreachable server and keeps the cached model', async () => {
    await saveModel(makePayload({ sample_count: 7 }))
    fetch.mockRejectedValue(new TypeError('Failed to fetch'))

    const result = await loadModelForClub(CLUB_ID)

    expect(result.status).toBe('error')
    expect(result.message).toBe('Server unreachable. The local model stays unchanged.')
    expect((await getStoredModel(CLUB_ID)).sample_count).toBe(7)
  })

  it('reports a timeout and keeps the cached model', async () => {
    await saveModel(makePayload({ sample_count: 7 }))
    const abort = new Error('aborted')
    abort.name = 'AbortError'
    fetch.mockRejectedValue(abort)

    const result = await loadModelForClub(CLUB_ID)

    expect(result.status).toBe('error')
    expect(result.message).toBe('Model download timed out. The local model stays unchanged.')
    expect((await getStoredModel(CLUB_ID)).sample_count).toBe(7)
  })

  it('reports an HTTP error with its status', async () => {
    fetch.mockResolvedValue(jsonResponse({ detail: 'boom' }, 500))

    const result = await loadModelForClub(CLUB_ID)

    expect(result).toEqual({
      status: 'error',
      code: 500,
      message: 'Model download failed (HTTP 500). The local model stays unchanged.',
    })
    expect(await getStoredModel(CLUB_ID)).toBeNull()
  })

  it('discards invalid JSON and keeps the cached model', async () => {
    await saveModel(makePayload({ sample_count: 7 }))
    fetch.mockResolvedValue({
      ok: true,
      status: 200,
      json: () => Promise.reject(new SyntaxError('Unexpected token')),
    })

    const result = await loadModelForClub(CLUB_ID)

    expect(result.status).toBe('error')
    expect(result.message).toBe('Invalid model response. The local model stays unchanged.')
    expect((await getStoredModel(CLUB_ID)).sample_count).toBe(7)
  })

  it('discards a payload without weights', async () => {
    fetch.mockResolvedValue(jsonResponse({ club_id: CLUB_ID }))

    const result = await loadModelForClub(CLUB_ID)

    expect(result.status).toBe('error')
    expect(await getStoredModel(CLUB_ID)).toBeNull()
  })

  it('does not request without a server URL', async () => {
    await updateSettings({ serverUrl: '' })

    const result = await loadModelForClub(CLUB_ID)

    expect(result.status).toBe('error')
    expect(fetch).not.toHaveBeenCalled()
  })

  it('does not request in multi mode without a session token', async () => {
    await configure({ authMode: 'multi' })

    const result = await loadModelForClub(CLUB_ID)

    expect(result.status).toBe('error')
    expect(result.message).toBe('Sign-in required – the model cannot be loaded.')
    expect(fetch).not.toHaveBeenCalled()
  })
})
