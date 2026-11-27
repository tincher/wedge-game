import { describe, it, expect, vi } from 'vitest'
import { exportSessionCsv, exportAllSessionsCsv } from './csvExportService.js'
import { createSession, markSessionsSynced } from '../repos/sessionsRepo.js'
import { createShot, markShotsSynced } from '../repos/shotsRepo.js'
import { getDB } from '../db/database.js'
import { CSV_COLUMNS } from '../logic/csv.js'

function sessionData(overrides = {}) {
  return {
    clubId: 'club-1',
    clubName: 'SW',
    mode: 'carry',
    rangeMin: 70,
    rangeMax: 90,
    unit: 'yd',
    toleranceMode: 'percent',
    tolerance: 10,
    toleranceUnit: 'yd',
    ...overrides,
  }
}

async function createSessionAt(overrides = {}) {
  const session = await createSession(sessionData(overrides))
  if (overrides.startedAt) {
    const db = await getDB()
    const updated = { ...session, startedAt: overrides.startedAt }
    await db.put('sessions', updated)
    return updated
  }
  return session
}

function parseCsv(text) {
  return text.replace(/\r\n$/, '').split('\r\n').map((line) => line.split(','))
}

describe('exportSessionCsv', () => {
  it('exports exactly the shots of the requested session', async () => {
    const session = await createSessionAt()
    await createShot({ sessionId: session.id, ...sessionData(), targetDistance: 80, actualDistance: 74 })
    await createShot({ sessionId: session.id, ...sessionData(), targetDistance: 80, actualDistance: 70 })
    // A different session must not leak into the export.
    const other = await createSessionAt()
    await createShot({ sessionId: other.id, ...sessionData(), targetDistance: 60, actualDistance: 60 })

    const download = vi.fn()
    const result = await exportSessionCsv(session.id, { download })

    expect(result.ok).toBe(true)
    expect(result.rowCount).toBe(2)
    expect(result.fileName).toMatch(/^wedge-session-\d{4}-\d{2}-\d{2}\.csv$/)
    expect(download).toHaveBeenCalledWith(result.csv, result.fileName)

    const rows = parseCsv(result.csv)
    expect(rows[0]).toEqual(CSV_COLUMNS)
    expect(rows).toHaveLength(3)
    const dataRows = rows.slice(1).sort((a, b) => Number(a[11]) - Number(b[11]))
    expect(dataRows.map((row) => row[11])).toEqual(['70', '74'])
    expect(dataRows.map((row) => row[14])).toEqual(['no', 'yes'])
  })

  it('produces a header-only file for a session without shots', async () => {
    const session = await createSessionAt()
    const download = vi.fn()

    const result = await exportSessionCsv(session.id, { download })

    expect(result.rowCount).toBe(0)
    expect(result.csv).toBe(`${CSV_COLUMNS.join(',')}\r\n`)
    expect(download).toHaveBeenCalledTimes(1)
  })

  it('throws for an unknown session', async () => {
    await expect(exportSessionCsv('does-not-exist', { download: vi.fn() })).rejects.toThrow(
      'does-not-exist'
    )
  })
})

describe('exportAllSessionsCsv', () => {
  it('exports 3 sessions with 25 shots as 25 rows, newest session first', async () => {
    const oldest = await createSessionAt({ startedAt: '2026-11-20T08:00:00.000Z' })
    const middle = await createSessionAt({ startedAt: '2026-11-25T08:00:00.000Z' })
    const newest = await createSessionAt({ startedAt: '2026-11-27T08:00:00.000Z' })

    const counts = [
      [oldest, 10],
      [middle, 8],
      [newest, 7],
    ]
    for (const [session, count] of counts) {
      for (let index = 0; index < count; index += 1) {
        await createShot({
          sessionId: session.id,
          ...sessionData(),
          targetDistance: 80,
          actualDistance: 75,
        })
      }
    }

    const download = vi.fn()
    const result = await exportAllSessionsCsv({ download })

    expect(result.ok).toBe(true)
    expect(result.rowCount).toBe(25)
    expect(result.fileName).toMatch(/^wedge-all-sessions-\d{4}-\d{2}-\d{2}\.csv$/)
    expect(download).toHaveBeenCalledWith(result.csv, result.fileName)

    const rows = parseCsv(result.csv)
    expect(rows[0]).toEqual(CSV_COLUMNS)
    expect(rows).toHaveLength(26)
    // Newest session's start timestamp appears in the first data row.
    expect(rows[1][0]).toBe('2026-11-27T08:00:00.000Z')
    expect(rows[25][0]).toBe('2026-11-20T08:00:00.000Z')
  })

  it('includes synced and unsynced sessions and reflects it in the synced column', async () => {
    const syncedSession = await createSessionAt({ startedAt: '2026-11-26T08:00:00.000Z' })
    const pendingSession = await createSessionAt({ startedAt: '2026-11-27T08:00:00.000Z' })

    const syncedShot = await createShot({
      sessionId: syncedSession.id,
      ...sessionData(),
      targetDistance: 80,
      actualDistance: 76,
    })
    await createShot({
      sessionId: pendingSession.id,
      ...sessionData(),
      targetDistance: 80,
      actualDistance: 76,
    })

    await markSessionsSynced([syncedSession.id])
    await markShotsSynced([syncedShot.id])

    const result = await exportAllSessionsCsv({ download: vi.fn() })
    const rows = parseCsv(result.csv).slice(1)

    // Rows are newest first: pending session, then synced session.
    expect(rows.map((row) => row[15])).toEqual(['no', 'yes'])
  })

  it('produces no file and a reason when no session exists', async () => {
    const download = vi.fn()

    const result = await exportAllSessionsCsv({ download })

    expect(result).toEqual({ ok: false, reason: 'no-sessions', rowCount: 0 })
    expect(download).not.toHaveBeenCalled()
  })
})
