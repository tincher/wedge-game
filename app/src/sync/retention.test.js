import { describe, it, expect } from 'vitest'
import { createSession, getAllSessions } from '../repos/sessionsRepo.js'
import { createShot, getAllShots } from '../repos/shotsRepo.js'
import { updateSettings } from '../repos/settingsRepo.js'
import { getDB } from '../db/database.js'
import { isBeyondRetention, runRetentionCleanup } from './retention.js'

const DAY_MS = 24 * 60 * 60 * 1000

async function seedSession(startedAt, { syncStatus = 'pending' } = {}) {
  const session = await createSession({
    clubId: 'club-1',
    clubName: 'SW',
    mode: 'carry',
    rangeMin: 60,
    rangeMax: 110,
    unit: 'yd',
    toleranceMode: 'absolute',
    tolerance: 5,
    toleranceUnit: 'yd',
  })
  // Simulate age and an earlier ACK without going through the normal flow.
  const database = await getDB()
  await database.put('sessions', { ...session, startedAt, syncStatus })
  const shot = await createShot({
    sessionId: session.id,
    clubId: 'club-1',
    clubName: 'SW',
    targetDistance: 80,
    actualDistance: 76,
    unit: 'yd',
    mode: 'carry',
  })
  if (syncStatus === 'synced') {
    await database.put('shots', { ...shot, syncStatus: 'synced' })
  }
  return session
}

async function minimalLocal(overrides = {}) {
  return updateSettings({
    syncEnabled: true,
    storageMode: 'minimal-local',
    retentionDays: 30,
    ...overrides,
  })
}

describe('retention', () => {
  it('compares the window strictly (boundary stays)', () => {
    const now = new Date('2026-11-27T12:00:00.000Z')
    expect(isBeyondRetention('2026-10-28T12:00:00.000Z', 30, now)).toBe(false)
    expect(isBeyondRetention('2026-10-28T11:59:59.000Z', 30, now)).toBe(true)
    expect(isBeyondRetention('not-a-date', 30, now)).toBe(false)
  })

  it('never cleans up in "local-first" or when sync is off', async () => {
    const old = new Date(Date.now() - 40 * DAY_MS).toISOString()
    await seedSession(old, { syncStatus: 'synced' })
    await minimalLocal({ storageMode: 'local-first' })

    expect(await runRetentionCleanup({ settings: await minimalLocal({ storageMode: 'local-first' }) })).toEqual({ removed: 0 })
    expect(await getAllSessions()).toHaveLength(1)

    expect(await runRetentionCleanup({ settings: await minimalLocal({ syncEnabled: false }) })).toEqual({ removed: 0 })
    expect(await getAllSessions()).toHaveLength(1)
  })

  it('removes only synced sessions beyond the window (with their shots)', async () => {
    const now = new Date('2026-11-27T12:00:00.000Z')
    const old = new Date(now.getTime() - 40 * DAY_MS).toISOString()
    const fresh = new Date(now.getTime() - 10 * DAY_MS).toISOString()

    const oldSynced = await seedSession(old, { syncStatus: 'synced' })
    const freshSynced = await seedSession(fresh, { syncStatus: 'synced' })
    const oldPending = await seedSession(old, { syncStatus: 'pending' })
    await minimalLocal()

    const result = await runRetentionCleanup({
      settings: await minimalLocal(),
      now,
    })

    expect(result).toEqual({ removed: 1 })
    const sessions = await getAllSessions()
    expect(sessions.map((session) => session.id).sort()).toEqual(
      [freshSynced.id, oldPending.id].sort()
    )
    const shots = await getAllShots()
    expect(shots.some((shot) => shot.sessionId === oldSynced.id)).toBe(false)
    expect(shots.some((shot) => shot.sessionId === freshSynced.id)).toBe(true)
    expect(shots.some((shot) => shot.sessionId === oldPending.id)).toBe(true)
  })

  it('honours a configured 60-day retention window', async () => {
    const now = new Date('2026-11-27T12:00:00.000Z')
    const fortyDays = new Date(now.getTime() - 40 * DAY_MS).toISOString()
    await seedSession(fortyDays, { syncStatus: 'synced' })

    const result = await runRetentionCleanup({
      settings: await minimalLocal({ retentionDays: 60 }),
      now,
    })

    expect(result).toEqual({ removed: 0 })
    expect(await getAllSessions()).toHaveLength(1)
  })
})
