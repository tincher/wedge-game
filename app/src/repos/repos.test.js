import { describe, it, expect } from 'vitest'
import { createClub, getClub, getAllClubs, updateClub, deleteClub } from './clubsRepo.js'
import { getSettings, updateSettings, defaultSettings } from './settingsRepo.js'
import { createSession, getSession, endSession, deleteSession } from './sessionsRepo.js'
import { createShot, getShot, getShotsBySession, updateShot, deleteShot } from './shotsRepo.js'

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
    expect(updated.thresholdMode).toBe('absolute')
    expect(updated.serverUrl).toBe(defaultSettings().serverUrl)

    const fetched = await getSettings()
    expect(fetched.unit).toBe('m')
  })

  it('defaults the threshold mode to absolute and updates it', async () => {
    const settings = await getSettings()
    expect(settings.thresholdMode).toBe('absolute')
    expect(settings.threshold).toBe(5)

    const updated = await updateSettings({ thresholdMode: 'percent', threshold: 7.5 })
    expect(updated.thresholdMode).toBe('percent')
    expect(updated.threshold).toBe(7.5)

    const fetched = await getSettings()
    expect(fetched.thresholdMode).toBe('percent')
    expect(fetched.threshold).toBe(7.5)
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
