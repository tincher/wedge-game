import { i18n } from './index.js'

/**
 * Locale-bound formatting helpers.
 *
 * Everything here derives its locale from the active UI language, so a language
 * switch changes dates, numbers and collation without a reload. Only the shown
 * value is formatted – stored records keep their own unit, magnitude and
 * timestamp.
 */

function toDate(value) {
  if (value instanceof Date) return value
  const date = new Date(value ?? '')
  return Number.isFinite(date.getTime()) ? date : null
}

const dateFormatters = new Map()

function dateFormatter(options) {
  const key = `${i18n.language}|${JSON.stringify(options)}`
  let formatter = dateFormatters.get(key)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(i18n.language, options)
    dateFormatters.set(key, formatter)
  }
  return formatter
}

/** Local date/time in the active language; `''` for unusable input. */
export function formatDate(value, options = { dateStyle: 'medium', timeStyle: 'short' }) {
  const date = toDate(value)
  if (!date) return ''
  return dateFormatter(options).format(date)
}

const numberFormatters = new Map()

function numberFormatter(maximumFractionDigits) {
  const key = `${i18n.language}|${maximumFractionDigits}`
  let formatter = numberFormatters.get(key)
  if (!formatter) {
    formatter = new Intl.NumberFormat(i18n.language, {
      maximumFractionDigits,
      minimumFractionDigits: 0,
    })
    numberFormatters.set(key, formatter)
  }
  return formatter
}

/** Number with the locale's decimal separator; `''` for non-finite input. */
export function formatNumber(value, { maximumFractionDigits = 1 } = {}) {
  const number = Number(value)
  if (!Number.isFinite(number)) return ''
  return numberFormatter(maximumFractionDigits).format(number)
}

/** The active language's collation, for `localeCompare`. */
export function compareLocale(a, b) {
  return String(a).localeCompare(String(b), i18n.language)
}
