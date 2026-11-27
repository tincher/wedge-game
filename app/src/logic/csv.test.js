import { describe, it, expect } from 'vitest'
import {
  CSV_COLUMNS,
  csvField,
  toCsv,
  buildSessionRows,
  buildCsv,
  sessionCsvFileName,
  allSessionsCsvFileName,
} from './csv.js'
import { computeStats } from './stats.js'

function makeSession(overrides = {}) {
  return {
    id: 'session-1',
    clubId: 'club-1',
    clubName: 'SW',
    mode: 'carry',
    rangeMin: 70,
    rangeMax: 90,
    unit: 'yd',
    toleranceMode: 'percent',
    tolerance: 10,
    toleranceUnit: 'yd',
    startedAt: '2026-11-27T10:00:00.000Z',
    endedAt: '2026-11-27T10:30:00.000Z',
    syncStatus: 'pending',
    ...overrides,
  }
}

function makeShot(overrides = {}) {
  return {
    id: 'shot-1',
    sessionId: 'session-1',
    clubId: 'club-1',
    clubName: 'SW',
    targetDistance: 80,
    actualDistance: 74,
    unit: 'yd',
    mode: 'carry',
    createdAt: '2026-11-27T10:05:00.000Z',
    syncStatus: 'pending',
    ...overrides,
  }
}

function parseCsv(text) {
  const lines = text.replace(/\r\n$/, '').split('\r\n')
  return lines.map((line) => line.split(','))
}

describe('csvField', () => {
  it('leaves plain values untouched', () => {
    expect(csvField('SW')).toBe('SW')
    expect(csvField(80)).toBe('80')
    expect(csvField(1.5)).toBe('1.5')
  })

  it('quotes commas, quotes and line breaks per RFC 4180', () => {
    expect(csvField('a,b')).toBe('"a,b"')
    expect(csvField('say "hi"')).toBe('"say ""hi"""')
    expect(csvField('line1\nline2')).toBe('"line1\nline2"')
    expect(csvField('line1\r\nline2')).toBe('"line1\r\nline2"')
  })

  it('renders null and undefined as empty fields', () => {
    expect(csvField(null)).toBe('')
    expect(csvField(undefined)).toBe('')
  })

  it('keeps German umlauts unescaped (UTF-8 in the blob)', () => {
    expect(csvField('Schläger "Eisen"')).toBe('"Schläger ""Eisen"""')
  })
})

describe('toCsv', () => {
  it('joins fields with commas and records with CRLF, terminated', () => {
    expect(toCsv([['a', 'b'], ['c', 'd']])).toBe('a,b\r\nc,d\r\n')
  })
})

describe('schema', () => {
  it('uses the shared column order', () => {
    expect(CSV_COLUMNS).toEqual([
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
    ])
  })

  it('header row is the schema and both exports start with it', () => {
    const one = buildCsv([{ session: makeSession(), shots: [] }])
    const all = buildCsv([{ session: makeSession(), shots: [makeShot()] }])
    expect(parseCsv(one)[0]).toEqual(CSV_COLUMNS)
    expect(parseCsv(all)[0]).toEqual(CSV_COLUMNS)
  })
})

describe('buildSessionRows', () => {
  it('emits raw values in the stored shot unit without rounding', () => {
    const rows = buildSessionRows(makeSession(), [makeShot()])
    expect(rows).toEqual([
      [
        '2026-11-27T10:00:00.000Z',
        '2026-11-27T10:30:00.000Z',
        'SW',
        'carry',
        70,
        90,
        'percent',
        10,
        'yd',
        1,
        80,
        74,
        6,
        'yd',
        'yes',
        'no',
      ],
    ])
  })

  it('decides percent tolerance exactly: 10 % of 80 accepts 74, rejects 70', () => {
    const rows = buildSessionRows(makeSession({ toleranceMode: 'percent', tolerance: 10 }), [
      makeShot({ id: 'a', actualDistance: 74, createdAt: '2026-11-27T10:01:00.000Z' }),
      makeShot({ id: 'b', actualDistance: 70, createdAt: '2026-11-27T10:02:00.000Z' }),
    ])
    expect(rows.map((row) => row[14])).toEqual(['yes', 'no'])
  })

  it('decides absolute tolerance in the session unit: 6 yd fails a 5 yd threshold', () => {
    const rows = buildSessionRows(
      makeSession({ toleranceMode: 'absolute', tolerance: 5, toleranceUnit: 'yd' }),
      [makeShot()]
    )
    expect(rows[0][14]).toBe('no')

    const inside = buildSessionRows(
      makeSession({ toleranceMode: 'absolute', tolerance: 5, toleranceUnit: 'yd' }),
      [makeShot({ actualDistance: 76 })]
    )
    expect(inside[0][14]).toBe('yes')
  })

  it('keeps mixed units raw and evaluates the absolute threshold in the shot unit', () => {
    const session = makeSession({ toleranceMode: 'absolute', tolerance: 5, toleranceUnit: 'yd' })
    const rows = buildSessionRows(session, [
      makeShot({ id: 'yd', targetDistance: 80, actualDistance: 74, unit: 'yd', createdAt: '2026-11-27T10:01:00.000Z' }),
      makeShot({ id: 'm', targetDistance: 50, actualDistance: 47, unit: 'm', createdAt: '2026-11-27T10:02:00.000Z' }),
    ])

    // 3 m deviation is inside 5 yd (= 4.57 m), 6 yd is not inside 5 yd.
    expect(rows.map((row) => [row[9], row[10], row[11], row[12], row[13], row[14]])).toEqual([
      [1, 80, 74, 6, 'yd', 'no'],
      [2, 50, 47, 3, 'm', 'yes'],
    ])
  })

  it('numbers shots by createdAt, not by input order', () => {
    const rows = buildSessionRows(makeSession(), [
      makeShot({ id: 'late', actualDistance: 78, createdAt: '2026-11-27T10:03:00.000Z' }),
      makeShot({ id: 'early', actualDistance: 76, createdAt: '2026-11-27T10:01:00.000Z' }),
      makeShot({ id: 'middle', actualDistance: 77, createdAt: '2026-11-27T10:02:00.000Z' }),
    ])
    expect(rows.map((row) => [row[9], row[11]])).toEqual([
      [1, 76],
      [2, 77],
      [3, 78],
    ])
  })

  it('fills all tolerance columns in percent mode too (tolerance_unit from the session)', () => {
    const rows = buildSessionRows(
      makeSession({ toleranceMode: 'percent', tolerance: 12.5, toleranceUnit: 'm', unit: 'm' }),
      [makeShot()]
    )
    expect(rows[0].slice(6, 9)).toEqual(['percent', 12.5, 'm'])
  })

  it('marks only synced records as yes and keeps unsynced rows exported', () => {
    const rows = buildSessionRows(makeSession({ syncStatus: 'synced' }), [
      makeShot({ id: 'pending', syncStatus: 'pending', createdAt: '2026-11-27T10:01:00.000Z' }),
      makeShot({ id: 'synced', syncStatus: 'synced', createdAt: '2026-11-27T10:02:00.000Z' }),
    ])
    expect(rows.map((row) => row[15])).toEqual(['no', 'yes'])
  })

  it('leaves session_ended empty for a running session and writes dot decimals', () => {
    const rows = buildSessionRows(makeSession({ endedAt: null }), [
      makeShot({ targetDistance: 80.5, actualDistance: 79 }),
    ])
    expect(rows[0][1]).toBe('')
    expect(rows[0][10]).toBe(80.5)
    expect(rows[0][11]).toBe(79)
    expect(rows[0][12]).toBe(1.5)
    expect(toCsv([rows[0]])).toContain(',80.5,79,1.5,yd,')
  })

  it('agrees with computeStats on the hit count (same exact check)', () => {
    const session = makeSession({ toleranceMode: 'absolute', tolerance: 5 / 0.9144, toleranceUnit: 'yd' })
    const shots = [
      makeShot({ id: 'a', targetDistance: 80, actualDistance: 75, createdAt: '2026-11-27T10:01:00.000Z' }),
      makeShot({ id: 'b', targetDistance: 80, actualDistance: 74, createdAt: '2026-11-27T10:02:00.000Z' }),
      makeShot({ id: 'c', targetDistance: 60, actualDistance: 58, createdAt: '2026-11-27T10:03:00.000Z' }),
    ]

    const rows = buildSessionRows(session, shots)
    const csvHits = rows.filter((row) => row[14] === 'yes').length
    const stats = computeStats(shots, {
      toleranceMode: session.toleranceMode,
      tolerance: session.tolerance,
      toleranceUnit: session.toleranceUnit,
      displayUnit: session.unit,
    })

    expect(csvHits).toBe(stats.total.withinThreshold)
  })

  it('produces a header-only document for a session without shots', () => {
    const csv = buildCsv([{ session: makeSession(), shots: [] }])
    expect(csv).toBe(`${CSV_COLUMNS.join(',')}\r\n`)
  })

  it('combines sessions with a single header', () => {
    const first = makeSession({ id: 's1' })
    const second = makeSession({ id: 's2', clubName: 'PW', startedAt: '2026-11-28T09:00:00.000Z' })
    const csv = buildCsv([
      { session: first, shots: [makeShot()] },
      { session: second, shots: [makeShot({ id: 'x' }), makeShot({ id: 'y' })] },
    ])
    const rows = parseCsv(csv)
    expect(rows).toHaveLength(4)
    expect(rows[0]).toEqual(CSV_COLUMNS)
    expect(rows[1][2]).toBe('SW')
    expect(rows[2][2]).toBe('PW')
    expect(rows[3][2]).toBe('PW')
  })
})

describe('file names', () => {
  it('dates the single export by the session start (local time)', () => {
    const startedAt = new Date(2026, 10, 27, 23, 30).toISOString()
    expect(sessionCsvFileName(makeSession({ startedAt }))).toBe('wedge-session-2026-11-27.csv')
  })

  it('dates the all export by the export day', () => {
    const local = new Date(2026, 10, 28, 12, 0, 0)
    expect(allSessionsCsvFileName(local)).toBe('wedge-all-sessions-2026-11-28.csv')
  })
})
