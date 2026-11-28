import { describe, it, expect } from 'vitest'
import { findStaleOpenSessions, STALE_SESSION_MAX_AGE_MS } from './staleSessions.js'

const HOUR = 60 * 60 * 1000
const NOW = Date.parse('2026-11-28T12:00:00.000Z')

function iso(msAgo) {
  return new Date(NOW - msAgo).toISOString()
}

function session(id, startedAt, extra = {}) {
  return { id, startedAt, endedAt: null, ...extra }
}

function shot(id, sessionId, createdAt) {
  return { id, sessionId, createdAt }
}

function find(sessions, shots = [], options = {}) {
  return findStaleOpenSessions(sessions, shots, { now: NOW, ...options })
}

describe('findStaleOpenSessions', () => {
  it('exposes the 24-hour limit', () => {
    expect(STALE_SESSION_MAX_AGE_MS).toBe(24 * HOUR)
  })

  it('keeps a session at 23 hours and closes one at 25 hours', () => {
    expect(find([session('young', iso(23 * HOUR))])).toEqual([])

    expect(find([session('old', iso(25 * HOUR))])).toEqual([
      { id: 'old', endedAt: iso(25 * HOUR) },
    ])
  })

  it('keeps a session at exactly 24 hours open (strictly older closes)', () => {
    expect(find([session('edge', iso(24 * HOUR))])).toEqual([])
  })

  it('uses the latest shot instead of startedAt when a shot is newer', () => {
    const sessions = [session('s1', iso(48 * HOUR))]
    const shots = [
      shot('shot-1', 's1', iso(30 * HOUR)),
      shot('shot-2', 's1', iso(25 * HOUR)),
    ]

    expect(find(sessions, shots)).toEqual([
      { id: 's1', endedAt: iso(25 * HOUR) },
    ])
  })

  it('keeps a long-started session open when a recent shot is its last activity', () => {
    const sessions = [session('s1', iso(48 * HOUR))]
    const shots = [shot('shot-1', 's1', iso(23 * HOUR))]

    expect(find(sessions, shots)).toEqual([])
  })

  it('ignores shots with an invalid createdAt', () => {
    const sessions = [session('s1', iso(48 * HOUR))]
    const shots = [
      shot('invalid', 's1', 'not-a-timestamp'),
      shot('valid', 's1', iso(25 * HOUR)),
    ]

    expect(find(sessions, shots)).toEqual([
      { id: 's1', endedAt: iso(25 * HOUR) },
    ])
  })

  it('falls back to startedAt when every shot timestamp is invalid', () => {
    const sessions = [session('s1', iso(26 * HOUR))]
    const shots = [shot('invalid', 's1', null)]

    expect(find(sessions, shots)).toEqual([
      { id: 's1', endedAt: iso(26 * HOUR) },
    ])
  })

  it('leaves sessions without a usable timestamp untouched', () => {
    const sessions = [
      session('no-start', null),
      session('bad-start', 'nonsense'),
      session('empty-start', ''),
    ]

    expect(find(sessions, [])).toEqual([])
  })

  it('ignores shots of other sessions', () => {
    const sessions = [session('s1', iso(48 * HOUR)), session('s2', iso(2 * HOUR))]
    const shots = [
      shot('foreign', 's2', iso(1 * HOUR)),
      shot('unknown', 's-other', iso(1 * HOUR)),
    ]

    // s1 has no own shot and is stale by startedAt; s2 is fresh by its shot.
    expect(find(sessions, shots)).toEqual([
      { id: 's1', endedAt: iso(48 * HOUR) },
    ])
  })

  it('ignores sessions that already have endedAt', () => {
    const completed = session('done', iso(72 * HOUR), { endedAt: iso(70 * HOUR) })
    expect(find([completed])).toEqual([])
  })

  it('does not mutate its inputs', () => {
    const sessions = [session('s1', iso(25 * HOUR))]
    const shots = [shot('shot-1', 's1', iso(24 * HOUR))]
    const sessionsCopy = structuredClone(sessions)
    const shotsCopy = structuredClone(shots)

    find(sessions, shots)

    expect(sessions).toEqual(sessionsCopy)
    expect(shots).toEqual(shotsCopy)
  })
})
