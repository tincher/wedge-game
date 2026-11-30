import { describe, it, expect, vi } from 'vitest'
import { changeLanguage } from '../i18n/index.js'
import { exportServerCsv, fetchServerCsv, ServerExportError } from './serverCsvExportService.js'

const SERVER_URL = 'https://sync.example.test'
const SECRET = 's3cret'
const CSV = 'session_started,session_ended\r\n2026-11-27T10:00:00.000Z,2026-11-27T10:30:00.000Z\r\n'

function response({ status = 200, body = CSV, headers = {} } = {}) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: {
      get: (name) => headers[name.toLowerCase()] ?? null,
    },
    text: () => Promise.resolve(body),
  }
}

describe('fetchServerCsv', () => {
  it('requests /api/export with the Bearer secret', async () => {
    const fetchImpl = vi.fn(() => Promise.resolve(response()))

    const result = await fetchServerCsv({ serverUrl: SERVER_URL, syncSecret: SECRET, fetchImpl })

    expect(fetchImpl).toHaveBeenCalledTimes(1)
    const [url, options] = fetchImpl.mock.calls[0]
    expect(url).toBe(`${SERVER_URL}/api/export`)
    expect(options.method).toBe('GET')
    expect(options.headers).toEqual({
      'Accept-Language': 'de',
      Authorization: `Bearer ${SECRET}`,
    })
    expect(result.csv).toBe(CSV)
  })

  it.each([
    ['de', 'de'],
    ['en', 'en'],
  ])('sends Accept-Language %s with the export request', async (language, expected) => {
    await changeLanguage(language)
    const fetchImpl = vi.fn(() => Promise.resolve(response()))

    await fetchServerCsv({ serverUrl: SERVER_URL, syncSecret: SECRET, fetchImpl })

    expect(fetchImpl.mock.calls[0][1].headers['Accept-Language']).toBe(expected)
  })

  it('uses the filename from Content-Disposition and falls back otherwise', async () => {
    const named = await fetchServerCsv({
      serverUrl: SERVER_URL,
      syncSecret: SECRET,
      fetchImpl: vi.fn(() =>
        Promise.resolve(
          response({
            headers: {
              'content-disposition': 'attachment; filename="wedge-server-all-sessions-2026-11-28.csv"',
            },
          })
        )
      ),
    })
    expect(named.fileName).toBe('wedge-server-all-sessions-2026-11-28.csv')

    const unnamed = await fetchServerCsv({
      serverUrl: SERVER_URL,
      syncSecret: SECRET,
      fetchImpl: vi.fn(() => Promise.resolve(response())),
    })
    expect(unnamed.fileName).toMatch(/^wedge-server-all-sessions-\d{4}-\d{2}-\d{2}\.csv$/)
  })

  it('normalizes a trailing slash in the server URL', async () => {
    const fetchImpl = vi.fn(() => Promise.resolve(response()))

    await fetchServerCsv({ serverUrl: `${SERVER_URL}/`, syncSecret: SECRET, fetchImpl })

    expect(fetchImpl.mock.calls[0][0]).toBe(`${SERVER_URL}/api/export`)
  })

  it('rejects without a configured server URL without fetching', async () => {
    const fetchImpl = vi.fn()

    await expect(fetchServerCsv({ serverUrl: '', syncSecret: SECRET, fetchImpl })).rejects.toMatchObject(
      { code: 'unconfigured' }
    )
    expect(fetchImpl).not.toHaveBeenCalled()
  })

  it('rejects while offline with a readable message', async () => {
    const original = globalThis.navigator.onLine
    Object.defineProperty(globalThis.navigator, 'onLine', { value: false, configurable: true })
    const fetchImpl = vi.fn()

    try {
      await expect(
        fetchServerCsv({ serverUrl: SERVER_URL, syncSecret: SECRET, fetchImpl })
      ).rejects.toMatchObject({ code: 'offline' })
      expect(fetchImpl).not.toHaveBeenCalled()
    } finally {
      Object.defineProperty(globalThis.navigator, 'onLine', { value: original, configurable: true })
    }
  })

  it('maps 401 to an unauthorized message', async () => {
    const fetchImpl = vi.fn(() => Promise.resolve(response({ status: 401, body: '{"detail":"x"}' })))

    await expect(
      fetchServerCsv({ serverUrl: SERVER_URL, syncSecret: SECRET, fetchImpl })
    ).rejects.toMatchObject({
      name: 'ServerExportError',
      code: 'unauthorized',
      message: expect.stringContaining('nicht autorisiert'),
    })
  })

  it('maps 404 to a not-found message', async () => {
    const fetchImpl = vi.fn(() => Promise.resolve(response({ status: 404 })))

    await expect(
      fetchServerCsv({ serverUrl: SERVER_URL, syncSecret: SECRET, fetchImpl })
    ).rejects.toMatchObject({ code: 'not-found' })
  })

  it('maps other status codes to a server error', async () => {
    const fetchImpl = vi.fn(() => Promise.resolve(response({ status: 500 })))

    await expect(
      fetchServerCsv({ serverUrl: SERVER_URL, syncSecret: SECRET, fetchImpl })
    ).rejects.toMatchObject({ code: 'server', message: expect.stringContaining('500') })
  })

  it('maps an unreachable server to a network message', async () => {
    const fetchImpl = vi.fn(() => Promise.reject(new TypeError('Failed to fetch')))

    await expect(
      fetchServerCsv({ serverUrl: SERVER_URL, syncSecret: SECRET, fetchImpl })
    ).rejects.toMatchObject({
      code: 'offline',
      message: expect.stringContaining('nicht erreichbar'),
    })
  })

  it('maps an abort to a timeout message', async () => {
    const error = new Error('aborted')
    error.name = 'AbortError'
    const fetchImpl = vi.fn(() => Promise.reject(error))

    await expect(
      fetchServerCsv({ serverUrl: SERVER_URL, syncSecret: SECRET, fetchImpl })
    ).rejects.toMatchObject({ code: 'timeout' })
  })
})

describe('exportServerCsv', () => {
  it('downloads the CSV with the server filename', async () => {
    const download = vi.fn()
    const fetchImpl = vi.fn(() =>
      Promise.resolve(
        response({
          headers: { 'content-disposition': 'attachment; filename="wedge-server-all-sessions-2026-11-28.csv"' },
        })
      )
    )

    const result = await exportServerCsv({
      serverUrl: SERVER_URL,
      syncSecret: SECRET,
      download,
      fetchImpl,
    })

    expect(result).toEqual({
      ok: true,
      fileName: 'wedge-server-all-sessions-2026-11-28.csv',
      csv: CSV,
    })
    expect(download).toHaveBeenCalledWith(CSV, 'wedge-server-all-sessions-2026-11-28.csv')
  })

  it('does not download when the server rejects the secret', async () => {
    const download = vi.fn()
    const fetchImpl = vi.fn(() => Promise.resolve(response({ status: 401 })))

    await expect(
      exportServerCsv({ serverUrl: SERVER_URL, syncSecret: SECRET, download, fetchImpl })
    ).rejects.toBeInstanceOf(ServerExportError)
    expect(download).not.toHaveBeenCalled()
  })
})
