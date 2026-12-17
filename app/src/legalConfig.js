/**
 * Runtime identity of the controller published in the privacy notice.
 *
 * The repository is public and self-hosters run their own instances, so the
 * operator's name, address, contact email and notice date are never committed
 * to the catalogs and never baked into the web image. The server reads the
 * `WEDGE_LEGAL_*` runtime environment and serves it unauthenticated at
 * `GET /api/legal-config`; the app fetches that endpoint at boot and caches the
 * values in `localStorage` so the notice keeps working offline. The server
 * container startup guard (`scripts/check-legal-config.sh`) refuses to start
 * with missing or malformed values unless placeholders are requested on
 * purpose.
 *
 * Development, tests and a cache-less offline start fall back to localized
 * placeholders from the catalogs (`privacy.placeholders`), so the notice stays
 * visibly a template until configured. The instance URL is derived from the
 * app origin (`location.origin`) instead of being configured.
 */

export const LEGAL_CONFIG_URL = '/api/legal-config'
export const LEGAL_CONFIG_STORAGE_KEY = 'wedge.legalConfig'
const LEGAL_CONFIG_TIMEOUT_MS = 2000

const FIELDS = ['name', 'street', 'postalCode', 'city', 'country', 'email', 'updated']
const FALLBACK_UPDATED = '2026-12'
const ISO_COUNTRY = /^[A-Za-z]{2}$/
const MONTH = /^(\d{4})-(0[1-9]|1[0-2])$/
const HTTP_ORIGIN = /^https?:\/\//

function clean(value) {
  return typeof value === 'string' ? value.trim() : ''
}

/** All identity fields empty, which makes the notice render placeholders. */
export function emptyLegalConfig() {
  return Object.fromEntries(FIELDS.map((field) => [field, '']))
}

/** Trims the known identity fields and ignores unknown/malformed values. */
export function normalizeLegalConfig(raw) {
  const source = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}
  return Object.fromEntries(FIELDS.map((field) => [field, clean(source[field])]))
}

function resolveStorage(storage) {
  if (storage !== undefined) return storage
  try {
    return globalThis.localStorage ?? null
  } catch {
    return null
  }
}

/** Reads the locally cached identity (empty config when absent/corrupt). */
export function readCachedLegalConfig(storage) {
  const store = resolveStorage(storage)
  if (!store) return emptyLegalConfig()
  try {
    const raw = store.getItem(LEGAL_CONFIG_STORAGE_KEY)
    if (!raw) return emptyLegalConfig()
    return normalizeLegalConfig(JSON.parse(raw))
  } catch {
    return emptyLegalConfig()
  }
}

/** Stores the identity for offline notice rendering; storage failures are quiet. */
export function writeCachedLegalConfig(config, storage) {
  const store = resolveStorage(storage)
  if (!store) return
  try {
    store.setItem(LEGAL_CONFIG_STORAGE_KEY, JSON.stringify(normalizeLegalConfig(config)))
  } catch {
    // Without a cache the notice still works online; offline it shows the
    // placeholders, which is the same state as a never-configured device.
  }
}

/** Fetches the identity from the same-origin API; throws when unavailable. */
export async function fetchLegalConfig({
  url = LEGAL_CONFIG_URL,
  fetchImpl = globalThis.fetch,
  timeoutMs = LEGAL_CONFIG_TIMEOUT_MS,
} = {}) {
  if (typeof fetchImpl !== 'function') {
    throw new Error('legal config fetch unavailable')
  }
  const controller = typeof AbortController === 'function' ? new AbortController() : null
  const timer =
    controller && timeoutMs > 0 ? setTimeout(() => controller.abort(), timeoutMs) : null
  try {
    const response = await fetchImpl(url, {
      cache: 'no-store',
      headers: { Accept: 'application/json' },
      ...(controller ? { signal: controller.signal } : {}),
    })
    if (!response?.ok) throw new Error('legal config unavailable')
    const data = await response.json()
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      throw new Error('legal config invalid')
    }
    return normalizeLegalConfig(data)
  } finally {
    if (timer) clearTimeout(timer)
  }
}

/**
 * Loads the identity at app start: a successful fetch refreshes the cache and
 * wins; otherwise the cached copy (or the empty placeholder config) is used.
 */
export async function loadLegalConfig(options = {}) {
  const cached = readCachedLegalConfig(options.storage)
  try {
    const fresh = await fetchLegalConfig(options)
    writeCachedLegalConfig(fresh, options.storage)
    return fresh
  } catch {
    return cached
  }
}

function formatCountry(code, language) {
  if (!ISO_COUNTRY.test(code)) return null
  try {
    const names = new Intl.DisplayNames([language], { type: 'region' })
    return names.of(code.toUpperCase()) || null
  } catch {
    return null
  }
}

function formatUpdated(value, language) {
  const match = MONTH.exec(value)
  if (!match) return null
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, 1))
  try {
    return new Intl.DateTimeFormat(language, {
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(date)
  } catch {
    return null
  }
}

/**
 * Resolves the interpolation values for the privacy notice.
 *
 * Configured runtime values win; anything missing falls back to the localized
 * placeholder text, and an absent/invalid date falls back to the template's
 * base month. `origin` must be an http(s) origin (the app is served by the
 * instance); anything else falls back to the placeholder.
 *
 * @param {object} [options]
 * @param {Record<string, string>} [options.config]
 * @param {'de'|'en'} [options.language]
 * @param {string} [options.origin]
 * @param {Record<string, string>} [options.placeholders]
 * @returns {{ name: string, street: string, postalCode: string, city: string,
 *   country: string, email: string, date: string, origin: string }}
 */
export function resolvePrivacyValues({
  config = emptyLegalConfig(),
  language = 'en',
  origin = '',
  placeholders = {},
} = {}) {
  const source = config && typeof config === 'object' ? config : {}
  const fallback = (key) => clean(placeholders[key])
  const value = (key) => clean(source[key]) || fallback(key)

  const countryCode = clean(source.country)
  const country = countryCode
    ? formatCountry(countryCode, language) ?? countryCode
    : fallback('country')

  const updated = formatUpdated(clean(source.updated), language) ??
    formatUpdated(FALLBACK_UPDATED, language) ??
    FALLBACK_UPDATED

  const cleanOrigin = clean(origin)
  return {
    name: value('name'),
    street: value('street'),
    postalCode: value('postalCode'),
    city: value('city'),
    country,
    email: value('email'),
    origin: HTTP_ORIGIN.test(cleanOrigin) ? cleanOrigin : fallback('origin'),
    date: updated,
  }
}
