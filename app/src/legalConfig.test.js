import { describe, it, expect, vi } from 'vitest'
import {
  LEGAL_CONFIG_STORAGE_KEY,
  emptyLegalConfig,
  fetchLegalConfig,
  loadLegalConfig,
  normalizeLegalConfig,
  readCachedLegalConfig,
  resolvePrivacyValues,
  writeCachedLegalConfig,
} from './legalConfig.js'

const placeholders = {
  name: '[PH name]',
  street: '[PH street]',
  postalCode: '[PH postal]',
  city: '[PH city]',
  country: '[PH country]',
  email: '[PH email]',
  origin: '[PH origin]',
}

const REMOTE = {
  name: '  Erika Mustermann ',
  street: ' Musterweg 3 ',
  postalCode: ' 12345 ',
  city: ' Musterstadt ',
  country: ' de ',
  email: ' privacy@example.test ',
  updated: ' 2027-01 ',
}

function memoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial))
  return {
    getItem: vi.fn((key) => (map.has(key) ? map.get(key) : null)),
    setItem: vi.fn((key, value) => map.set(key, String(value))),
    _map: map,
  }
}

function jsonResponse(body) {
  return { ok: true, json: vi.fn(() => Promise.resolve(body)) }
}

describe('legalConfig', () => {
  it('returns empty strings for an unconfigured identity', () => {
    expect(emptyLegalConfig()).toEqual({
      name: '',
      street: '',
      postalCode: '',
      city: '',
      country: '',
      email: '',
      updated: '',
    })
  })

  it('trims configured values and resolves origin', () => {
    const values = resolvePrivacyValues({
      config: {
        name: '  Erika Mustermann ',
        street: ' Musterweg 3 ',
        postalCode: ' 12345 ',
        city: ' Musterstadt ',
        country: ' de ',
        email: ' privacy@example.test ',
        updated: ' 2027-01 ',
      },
      language: 'de',
      origin: 'https://wedge.example.test',
      placeholders,
    })
    expect(values).toMatchObject({
      name: 'Erika Mustermann',
      street: 'Musterweg 3',
      postalCode: '12345',
      city: 'Musterstadt',
      country: 'Deutschland',
      email: 'privacy@example.test',
      date: 'Januar 2027',
      origin: 'https://wedge.example.test',
    })
  })

  it('falls back to placeholders for missing fields and invalid origin', () => {
    const values = resolvePrivacyValues({
      config: { name: 'Erika Mustermann' },
      language: 'en',
      origin: 'javascript:alert(1)',
      placeholders,
    })
    expect(values.name).toBe('Erika Mustermann')
    expect(values.street).toBe('[PH street]')
    expect(values.postalCode).toBe('[PH postal]')
    expect(values.city).toBe('[PH city]')
    expect(values.country).toBe('[PH country]')
    expect(values.email).toBe('[PH email]')
    expect(values.origin).toBe('[PH origin]')
    expect(values.date).toBe('December 2026')
  })

  it('keeps an unknown country code verbatim and falls back on invalid date', () => {
    const values = resolvePrivacyValues({
      config: { country: 'XX', updated: 'not-a-month' },
      language: 'de',
      origin: '',
      placeholders,
    })
    expect(values.country).toBe('XX')
    expect(values.date).toBe('Dezember 2026')
    expect(values.origin).toBe('[PH origin]')
  })

  it('normalizes malformed runtime payloads to an empty identity', () => {
    expect(normalizeLegalConfig(null)).toEqual(emptyLegalConfig())
    expect(normalizeLegalConfig([])).toEqual(emptyLegalConfig())
    expect(normalizeLegalConfig({ name: 42, city: '  X ' })).toMatchObject({
      name: '',
      city: 'X',
    })
  })

  it('reads and writes the cached identity safely', () => {
    const storage = memoryStorage({
      [LEGAL_CONFIG_STORAGE_KEY]: JSON.stringify({ name: ' Erika ', unknown: 'x' }),
    })
    expect(readCachedLegalConfig(storage)).toMatchObject({ name: 'Erika', city: '' })

    writeCachedLegalConfig({ name: ' Max ', country: 'de' }, storage)
    expect(JSON.parse(storage._map.get(LEGAL_CONFIG_STORAGE_KEY))).toMatchObject({
      name: 'Max',
      country: 'de',
    })

    const corrupt = memoryStorage({ [LEGAL_CONFIG_STORAGE_KEY]: '{nope' })
    expect(readCachedLegalConfig(corrupt)).toEqual(emptyLegalConfig())
    expect(readCachedLegalConfig(null)).toEqual(emptyLegalConfig())
  })

  it('fetches from the same-origin endpoint with no-store and normalizes', async () => {
    const fetchImpl = vi.fn(() => Promise.resolve(jsonResponse(REMOTE)))
    const config = await fetchLegalConfig({ fetchImpl, timeoutMs: 0 })

    expect(fetchImpl).toHaveBeenCalledWith(
      '/api/legal-config',
      expect.objectContaining({
        cache: 'no-store',
        headers: { Accept: 'application/json' },
      })
    )
    expect(config).toEqual({
      name: 'Erika Mustermann',
      street: 'Musterweg 3',
      postalCode: '12345',
      city: 'Musterstadt',
      country: 'de',
      email: 'privacy@example.test',
      updated: '2027-01',
    })
  })

  it('refreshes the cache and returns fresh values on load', async () => {
    const storage = memoryStorage()
    const fetchImpl = vi.fn(() => Promise.resolve(jsonResponse(REMOTE)))

    const config = await loadLegalConfig({ fetchImpl, storage, timeoutMs: 0 })

    expect(config.name).toBe('Erika Mustermann')
    expect(JSON.parse(storage._map.get(LEGAL_CONFIG_STORAGE_KEY)).name).toBe(
      'Erika Mustermann'
    )
  })

  it('falls back to the cached identity when the endpoint is unavailable', async () => {
    const storage = memoryStorage({
      [LEGAL_CONFIG_STORAGE_KEY]: JSON.stringify({ name: 'Cached Person', city: 'Ort' }),
    })
    const fetchImpl = vi.fn(() => Promise.reject(new Error('offline')))

    const config = await loadLegalConfig({ fetchImpl, storage, timeoutMs: 0 })

    expect(config).toMatchObject({ name: 'Cached Person', city: 'Ort' })
    expect(fetchImpl).toHaveBeenCalledTimes(1)
  })

  it('rejects non-ok or non-object responses and keeps the cache', async () => {
    const storage = memoryStorage({
      [LEGAL_CONFIG_STORAGE_KEY]: JSON.stringify({ name: 'Cached Person' }),
    })
    const notOk = vi.fn(() => Promise.resolve({ ok: false, json: vi.fn() }))
    expect((await loadLegalConfig({ fetchImpl: notOk, storage, timeoutMs: 0 })).name).toBe(
      'Cached Person'
    )

    const array = vi.fn(() => Promise.resolve(jsonResponse([])))
    expect((await loadLegalConfig({ fetchImpl: array, storage, timeoutMs: 0 })).name).toBe(
      'Cached Person'
    )
  })

  it('uses placeholders when neither fetch nor cache yields values', async () => {
    const storage = memoryStorage()
    const fetchImpl = vi.fn(() => Promise.reject(new Error('offline')))

    const config = await loadLegalConfig({ fetchImpl, storage, timeoutMs: 0 })

    expect(config).toEqual(emptyLegalConfig())
    expect(storage._map.has(LEGAL_CONFIG_STORAGE_KEY)).toBe(false)
  })
})
