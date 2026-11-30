/**
 * Local calendar date stamp (`YYYY-MM-DD`) used in export file names.
 */

/** Calendar date of `input` (or today) in local time; never throws. */
export function localDateStamp(input = new Date()) {
  const date = input instanceof Date ? input : new Date(input)
  const safe = Number.isNaN(date.getTime()) ? new Date() : date
  const year = safe.getFullYear()
  const month = String(safe.getMonth() + 1).padStart(2, '0')
  const day = String(safe.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}
