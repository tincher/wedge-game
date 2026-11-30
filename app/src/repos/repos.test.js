import { describe, it, expect } from 'vitest'
import { createClub, getClub, getAllClubs, updateClub, deleteClub } from './clubsRepo.js'
import { getSettings, updateSettings, defaultSettings } from './settingsRepo.js'
import { getDB } from '../db/database.js'
import { createSession, getSession, endSession, deleteSession, updateSession, closeStaleSessions, markSessionsSynced } from './sessionsRepo.js'
import { createShot, getShot, getShotsBySession, updateShot, deleteShot, restoreShot } from './shotsRepo.js'

describe('clubsRepo', () => {
  it('creates, reads, updates and deletes clubs', async () => {
    const club = await createClub({ name: 'SW', minDistance: 60, maxDistance: 110, unit: 'yd' })
    expect(club.name).toBe('SW')
    expect(club.minDistance).toBe(60)
    expect(club.maxDistance).toBe(110)
    expect(club.unit).toBe('yd')
    expect(club.syncStatus).toBe('pending')

    const fetched = await getClub(club.id)
    expect(fetched.name).toBe('SW')

    const updated = await updateClub(club.id, { name: 'GW', maxDistance: 120 })
    expect(updated.name).toBe('GW')
    expect(updated.maxDistance).toBe(120)
    expect(updated.syncStatus).toBe('pending')

    await deleteClub(club.id)
    expect(await getClub(club.id)).toBeUndefined()

    const all = await getAllClubs()
    expect(all).toHaveLength(0)
  })
})

describe('settingsRepo', () => {
  it('returns default settings and updates them', async () => {
    const settings = await getSettings()
    expect(settings).toMatchObject(defaultSettings())

    const updated = await updateSettings({ unit: 'm', threshold: 3 })
    expect(updated.unit).toBe('m')
    expect(updated.threshold).toBe(3)
    expect(updated.thresholdUnit).toBe('m')
    expect(updated.thresholdMode).toBe('absolute')
    expect(updated.serverUrl).toBe(defaultSettings().serverUrl)
    expect(updated.syncEnabled).toBe(false)
    expect(updated.storageMode).toBe('local-first')
    expect(updated.retentionDays).toBe(30)
    expect(updated.syncSecret).toBe('')
    expect(updated.lastSyncAt).toBeNull()

    const fetched = await getSettings()
    expect(fetched.unit).toBe('m')
  })

  it('defaults sync to off and pre-fills an explicit server URL', () => {
    const defaults = defaultSettings()
    expect(defaults.syncEnabled).toBe(false)
    expect(defaults.serverUrl).toBe('https://tincher.de')
    expect(defaults.storageMode).toBe('local-first')
    expect(defaults.retentionDays).toBe(30)
  })

  it('stores sync configuration and last sync metadata', async () => {
    const updated = await updateSettings({
      syncEnabled: true,
      syncSecret: 'secret',
      storageMode: 'minimal-local',
      retentionDays: 60,
      lastSyncAt: '2026-11-27T10:30:00.000Z',
      lastSyncCount: 7,
    })

    expect(updated.syncEnabled).toBe(true)
    expect(updated.syncSecret).toBe('secret')
    expect(updated.storageMode).toBe('minimal-local')
    expect(updated.retentionDays).toBe(60)
    expect(updated.lastSyncAt).toBe('2026-11-27T10:30:00.000Z')
    expect(updated.lastSyncCount).toBe(7)
  })

  it('defaults the threshold mode to absolute and updates it', async () => {
    const settings = await getSettings()
    expect(settings.thresholdMode).toBe('absolute')
    expect(settings.threshold).toBe(5)
    expect(settings.thresholdUnit).toBe(settings.unit)
    // A fresh record carries the field as "never chosen" (undefined).
    expect(settings.language).toBeUndefined()

    const updated = await updateSettings({ thresholdMode: 'percent', threshold: 7.5 })
    expect(updated.thresholdMode).toBe('percent')
    expect(updated.threshold).toBe(7.5)

    const fetched = await getSettings()
    expect(fetched.thresholdMode).toBe('percent')
    expect(fetched.threshold).toBe(7.5)
  })

  it('stores and reloads the display language as a string field', async () => {
    await updateSettings({ language: 'en' })
    expect((await getSettings()).language).toBe('en')

    await updateSettings({ language: 'de' })
    expect((await getSettings()).language).toBe('de')
  })

  it('leaves pre-existing settings without a language field untouched', async () => {
    const db = await getDB()
    const legacy = { ...defaultSettings(), unit: 'yd', thresholdMode: 'absolute', threshold: 5 }
    delete legacy.language
    await db.put('settings', legacy)

    const settings = await getSettings()
    expect(settings.language).toBeUndefined()
    expect(settings.unit).toBe('yd')
    expect(settings.threshold).toBe(5)
  })

  it('stores and reloads the downloaded voice model keys in download order', async () => {
    expect(defaultSettings().voiceModels).toEqual([])

    await updateSettings({ voiceModels: ['vosk-model-small-de-0.15', 'vosk-model-small-en-us-0.15'] })
    expect((await getSettings()).voiceModels).toEqual([
      'vosk-model-small-de-0.15',
      'vosk-model-small-en-us-0.15',
    ])
  })

  it('tolerates legacy records without voice model fields and ignores the old ttsLang', async () => {
    const db = await getDB()
    const legacy = {
      ...defaultSettings(),
      unit: 'yd',
      thresholdMode: 'absolute',
      threshold: 5,
      ttsLang: 'de-DE',
      voiceModel: 'vosk',
    }
    delete legacy.voiceModels
    await db.put('settings', legacy)

    const settings = await getSettings()
    expect(settings.voiceModels).toEqual([])
    expect(settings.unit).toBe('yd')
    // The legacy fields are carried along on the record but no longer steer
    // anything; the app reads speech language from the UI language.
    expect(settings.ttsLang).toBe('de-DE')
  })

  it('moves an absolute threshold to the display unit without converting its value', async () => {
    const updated = await updateSettings({ unit: 'm' })
    expect(updated.threshold).toBe(5)
    expect(updated.thresholdUnit).toBe('m')

    const fetched = await getSettings()
    expect(fetched.unit).toBe('m')
    expect(fetched.threshold).toBe(5)
    expect(fetched.thresholdUnit).toBe('m')
  })

  it('aligns a legacy metre threshold to the yards display on read, keeping the number', async () => {
    const db = await getDB()
    await db.put('settings', {
      ...defaultSettings(),
      unit: 'yd',
      threshold: 5,
      thresholdUnit: 'm',
    })

    const settings = await getSettings()
    expect(settings.threshold).toBe(5)
    expect(settings.thresholdUnit).toBe('yd')

    // The alignment is persisted, not recomputed on every read.
    expect((await db.get('settings', 'global')).thresholdUnit).toBe('yd')
  })
})

describe('sessionsRepo', () => {
  it('creates, ends and deletes sessions', async () => {
    const session = await createSession({
      clubId: 'club-1',
      clubName: 'SW',
      mode: 'carry',
      rangeMin: 60,
      rangeMax: 110,
      unit: 'yd',
      toleranceMode: 'absolute',
      tolerance: 5 / 0.9144,
      toleranceUnit: 'yd',
    })
    expect(session.clubName).toBe('SW')
    expect(session.toleranceMode).toBe('absolute')
    expect(session.tolerance).toBeCloseTo(5 / 0.9144, 10)
    expect(session.toleranceUnit).toBe('yd')
    expect(session.endedAt).toBeNull()
    expect(session.syncStatus).toBe('pending')

    const ended = await endSession(session.id)
    expect(ended.endedAt).not.toBeNull()

    const fetched = await getSession(session.id)
    expect(fetched.endedAt).toBe(ended.endedAt)

    await deleteSession(session.id)
    expect(await getSession(session.id)).toBeUndefined()
  })
})

describe('closeStaleSessions', () => {
  it('closes only stale open sessions and is idempotent', async () => {
    const HOUR = 60 * 60 * 1000
    const now = new Date('2026-11-28T12:00:00.000Z')
    const startedAt48h = new Date(now.getTime() - 48 * HOUR).toISOString()
    const latestShot25h = new Date(now.getTime() - 25 * HOUR).toISOString()
    const startedAt23h = new Date(now.getTime() - 23 * HOUR).toISOString()

    const sessionData = {
      clubId: 'club-1',
      clubName: 'SW',
      mode: 'carry',
      rangeMin: 60,
      rangeMax: 110,
      unit: 'yd',
      toleranceMode: 'absolute',
      tolerance: 5,
      toleranceUnit: 'yd',
    }

    const stale = await createSession(sessionData)
    await updateSession(stale.id, { startedAt: startedAt48h })
    const shot = await createShot({
      sessionId: stale.id,
      clubId: 'club-1',
      clubName: 'SW',
      targetDistance: 75,
      actualDistance: 73,
      unit: 'yd',
      mode: 'carry',
    })
    await updateShot(shot.id, { createdAt: latestShot25h })
    // Close it "again" later: the automatic close must mark it pending.
    await markSessionsSynced([stale.id])
    expect((await getSession(stale.id)).syncStatus).toBe('synced')

    const young = await createSession(sessionData)
    await updateSession(young.id, { startedAt: startedAt23h })

    expect(await closeStaleSessions({ now })).toBe(1)

    const closed = await getSession(stale.id)
    // The end is the last shot, not the app-start time.
    expect(closed.endedAt).toBe(latestShot25h)
    expect(closed.syncStatus).toBe('pending')
    expect((await getSession(young.id)).endedAt).toBeNull()

    // Second run: nothing left to close, the rows stay byte-for-byte.
    expect(await closeStaleSessions({ now })).toBe(0)
    expect(await getSession(stale.id)).toEqual(closed)
    expect((await getSession(young.id)).endedAt).toBeNull()

    await deleteShot(shot.id)
    await deleteSession(stale.id)
    await deleteSession(young.id)
  })
})

describe('shotsRepo', () => {
  it('creates, reads, updates and deletes shots', async () => {
    const session = await createSession({
      clubId: 'club-1',
      clubName: 'SW',
      mode: 'carry',
      rangeMin: 60,
      rangeMax: 110,
      unit: 'yd',
      toleranceMode: 'percent',
      tolerance: 10,
      toleranceUnit: 'yd',
    })

    const shot = await createShot({
      sessionId: session.id,
      clubId: 'club-1',
      clubName: 'SW',
      targetDistance: 75,
      actualDistance: 73,
      unit: 'yd',
      mode: 'carry',
    })
    expect(shot.targetDistance).toBe(75)
    expect(shot.actualDistance).toBe(73)
    expect(shot.clubName).toBe('SW')
    expect(shot.syncStatus).toBe('pending')

    const fetched = await getShot(shot.id)
    expect(fetched.actualDistance).toBe(73)

    const updated = await updateShot(shot.id, { actualDistance: 75 })
    expect(updated.actualDistance).toBe(75)
    expect(updated.syncStatus).toBe('pending')

    const updatedFetched = await getShot(shot.id)
    expect(updatedFetched.actualDistance).toBe(75)

    const bySession = await getShotsBySession(session.id)
    expect(bySession).toHaveLength(1)
    expect(bySession[0].id).toBe(shot.id)

    await deleteShot(shot.id)
    expect(await getShot(shot.id)).toBeUndefined()
  })
})

describe('restoreShot', () => {
  it('writes the remembered record back with the same id and sync status', async () => {
    const { markShotsSynced } = await import('./shotsRepo.js')
    const session = await createSession({
      clubId: 'club-1',
      clubName: 'SW',
      mode: 'carry',
      rangeMin: 60,
      rangeMax: 110,
      unit: 'yd',
      toleranceMode: 'absolute',
      tolerance: 5,
      toleranceUnit: 'm',
    })
    const first = await createShot({
      sessionId: session.id,
      clubId: 'club-1',
      clubName: 'SW',
      targetDistance: 75,
      actualDistance: 73,
      unit: 'yd',
      mode: 'carry',
    })
    const second = await createShot({
      sessionId: session.id,
      clubId: 'club-1',
      clubName: 'SW',
      targetDistance: 90,
      actualDistance: 84,
      unit: 'yd',
      mode: 'carry',
    })
    await markShotsSynced([first.id])

    const remembered = await getShot(first.id)
    const untouched = await getShot(second.id)
    await deleteShot(first.id)
    expect(await getShotsBySession(session.id)).toHaveLength(1)

    await restoreShot(remembered)

    const restored = await getShot(first.id)
    expect(restored).toEqual(remembered)
    // A synced shot stays synced: the undo is local and creates no upload.
    expect(restored.syncStatus).toBe('synced')
    expect(await getShot(second.id)).toEqual(untouched)
    expect(await getShotsBySession(session.id)).toHaveLength(2)
  })
})

describe('mark synced (Keep-and-Mark)', () => {
  it('marks exactly the given records as synced and never deletes', async () => {
    const club = await createClub({ name: 'SW', minDistance: 60, maxDistance: 110, unit: 'yd' })
    const otherClub = await createClub({ name: 'GW', minDistance: 80, maxDistance: 130, unit: 'yd' })
    const { markClubsSynced } = await import('./clubsRepo.js')
    const { markSessionsSynced } = await import('./sessionsRepo.js')
    const { markShotsSynced } = await import('./shotsRepo.js')

    const session = await createSession({
      clubId: club.id,
      clubName: club.name,
      mode: 'carry',
      rangeMin: 60,
      rangeMax: 110,
      unit: 'yd',
      toleranceMode: 'absolute',
      tolerance: 5,
      toleranceUnit: 'yd',
    })
    const shot = await createShot({
      sessionId: session.id,
      clubId: club.id,
      clubName: club.name,
      targetDistance: 80,
      actualDistance: 76,
      unit: 'yd',
      mode: 'carry',
    })

    await markClubsSynced([club.id, 'missing-club'])
    await markSessionsSynced([session.id])
    await markShotsSynced([shot.id])

    expect((await getClub(club.id)).syncStatus).toBe('synced')
    expect((await getClub(otherClub.id)).syncStatus).toBe('pending')
    expect((await getSession(session.id)).syncStatus).toBe('synced')
    expect((await getShot(shot.id)).syncStatus).toBe('synced')
    // Keep-and-Mark: records still exist.
    expect(await getSession(session.id)).toBeTruthy()
    expect(await getShot(shot.id)).toBeTruthy()
  })
})
