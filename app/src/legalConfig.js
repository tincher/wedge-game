/**
 * Build-time identity of the controller published in the privacy notice.
 *
 * The repository is public and self-hosters run their own instances, so the
 * operator's name, address, contact email and notice date are never committed
 * to the catalogs. `vite.config.js` reads the `WEDGE_LEGAL_*` build variables
 * and injects them via `__WEDGE_LEGAL__`; production container builds refuse
 * to start when they are missing (`scripts/check-legal-config.sh`).
 *
 * Development and test builds without values fall back to localized
 * placeholders from the catalogs (`privacy.placeholders`), so the notice stays
 * visibly a template until configured. The instance URL is derived from the
 * app origin (`location.origin`) instead of being configured.
 */

const FALLBACK_UPDATED = '2026-12'
const ISO_COUNTRY = /^[A-Za-z]{2}$/
const MONTH = /^(\d{4})-(0[1-9]|1[0-2])$/
const HTTP_ORIGIN = /^https?:\/\//

function clean(value) {
  return typeof value === 'string' ? value.trim() : ''
}

/** The raw build configuration, with empty strings when unset. */
export function readBuildLegalConfig() {
  const raw =
    typeof __WEDGE_LEGAL__ !== 'undefined' && __WEDGE_LEGAL__ ? __WEDGE_LEGAL__ : {}
  return {
    name: clean(raw.name),
    street: clean(raw.street),
    postalCode: clean(raw.postalCode),
    city: clean(raw.city),
    country: clean(raw.country),
    email: clean(raw.email),
    updated: clean(raw.updated),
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
 * Configured build values win; anything missing falls back to the localized
 * placeholder text, and an absent/invalid date falls back to the template's
 * base month. `origin` must be an http(s) origin (the app is same-origin to
 * its sync server); anything else falls back to the placeholder.
 *
 * @param {object} [options]
 * @param {ReturnType<typeof readBuildLegalConfig>} [options.config]
 * @param {'de'|'en'} [options.language]
 * @param {string} [options.origin]
 * @param {Record<string, string>} [options.placeholders]
 * @returns {{ name: string, street: string, postalCode: string, city: string,
 *   country: string, email: string, date: string, origin: string }}
 */
export function resolvePrivacyValues({
  config = readBuildLegalConfig(),
  language = 'en',
  origin = '',
  placeholders = {},
} = {}) {
  const fallback = (key) => clean(placeholders[key])
  const value = (key) => clean(config[key]) || fallback(key)

  const countryCode = clean(config.country)
  const country = countryCode
    ? formatCountry(countryCode, language) ?? countryCode
    : fallback('country')

  const updated = formatUpdated(clean(config.updated), language) ??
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
