import { isWithinTolerance } from './stats.js'

/**
 * Column order of the shared export schema (app and server export). One row
 * per shot; session metadata is repeated on every row. Keep both exports on
 * this order – `server-csv-export` mirrors it.
 */
export const CSV_COLUMNS = [
  'session_started',
  'session_ended',
  'club',
  'mode',
  'range_min',
  'range_max',
  'tolerance_mode',
  'session_tolerance',
  'tolerance_unit',
  'shot_nr',
  'target',
  'actual',
  'deviation',
  'unit',
  'within_threshold',
  'synced',
]

// RFC 4180 uses CRLF between records. A trailing record separator keeps the
// file valid for tools that expect the last row to be terminated as well.
const CRLF = '\r\n'

/**
 * Quotes one CSV field per RFC 4180: fields with a comma, a double quote or a
 * line break are wrapped in double quotes and inner quotes are doubled.
 * `null`/`undefined` become an empty field; numbers use their plain
 * (dot-decimal, no grouping) string form.
 */
export function csvField(value) {
  const text = value === null || value === undefined ? '' : String(value)
  if (/[",\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`
  }
  return text
}

/** Serializes rows (array of arrays) into a CRLF-terminated CSV document. */
export function toCsv(rows) {
  return rows.map((row) => row.map(csvField).join(',')).join(CRLF) + CRLF
}

function byCreatedAt(a, b) {
  return String(a.createdAt ?? '').localeCompare(String(b.createdAt ?? ''))
}

/**
 * Builds the data rows for one session (without header).
 *
 * Raw-value fidelity: target/actual/deviation/unit are exactly the stored
 * values in the shot's own unit – no display conversion, no rounding.
 * `within_threshold` reuses the exact session-tolerance check from
 * `stats.js` (the same code that drives the in-app hit rate), evaluated in the
 * shot's unit so the absolute threshold is compared as stored.
 */
export function buildSessionRows(session, shots = []) {
  const toleranceMode = session.toleranceMode
  const tolerance = session.tolerance
  const toleranceUnit = session.toleranceUnit ?? session.unit
  const orderedShots = [...shots].sort(byCreatedAt)

  return orderedShots.map((shot, index) => {
    const deviation = Math.abs(shot.actualDistance - shot.targetDistance)
    const within = isWithinTolerance(shot, {
      toleranceMode,
      tolerance,
      toleranceUnit,
      displayUnit: shot.unit,
    })

    return [
      session.startedAt ?? '',
      session.endedAt ?? '',
      session.clubName ?? shot.clubName ?? '',
      session.mode ?? shot.mode ?? '',
      session.rangeMin,
      session.rangeMax,
      toleranceMode,
      tolerance,
      toleranceUnit,
      index + 1,
      shot.targetDistance,
      shot.actualDistance,
      deviation,
      shot.unit,
      within ? 'yes' : 'no',
      (shot.syncStatus ?? session.syncStatus) === 'synced' ? 'yes' : 'no',
    ]
  })
}

/**
 * Builds the full CSV document for one or more sessions.
 * @param {Array<{session: Object, shots: Array}>} entries
 *   Sessions in output order (the caller sorts the all-export newest first).
 */
export function buildCsv(entries) {
  const rows = [CSV_COLUMNS]
  for (const { session, shots } of entries) {
    rows.push(...buildSessionRows(session, shots))
  }
  return toCsv(rows)
}

function localDateStamp(input) {
  const date = input instanceof Date ? input : new Date(input ?? Date.now())
  const safe = Number.isNaN(date.getTime()) ? new Date() : date
  const year = safe.getFullYear()
  const month = String(safe.getMonth() + 1).padStart(2, '0')
  const day = String(safe.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/** `wedge-session-<datum>.csv`, dated by the session start (local time). */
export function sessionCsvFileName(session, now = new Date()) {
  return `wedge-session-${localDateStamp(session?.startedAt ?? now)}.csv`
}

/** `wedge-all-sessions-<datum>.csv`, dated by the export day (local time). */
export function allSessionsCsvFileName(now = new Date()) {
  return `wedge-all-sessions-${localDateStamp(now)}.csv`
}
