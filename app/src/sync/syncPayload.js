/**
 * Builds the upload payload of one sync run: every record that still needs an
 * upload, in FK order (clubs → sessions → shots) and mapped to the server shape
 * without local-only fields.
 */

import { getAllClubs } from '../repos/clubsRepo.js'
import { getAllSessions } from '../repos/sessionsRepo.js'
import { getAllShots } from '../repos/shotsRepo.js'
import { getSettings } from '../repos/settingsRepo.js'

/** A record needs an upload unless it is already marked `synced`. */
export function isPending(record) {
  return (record?.syncStatus ?? 'pending') !== 'synced'
}

function clubPayload(club) {
  return {
    id: club.id,
    name: club.name,
    minDistance: club.minDistance,
    maxDistance: club.maxDistance,
    unit: club.unit,
  }
}

function sessionPayload(session) {
  return {
    id: session.id,
    clubId: session.clubId,
    clubName: session.clubName,
    mode: session.mode,
    rangeMin: session.rangeMin,
    rangeMax: session.rangeMax,
    unit: session.unit,
    toleranceMode: session.toleranceMode,
    tolerance: session.tolerance,
    toleranceUnit: session.toleranceUnit,
    startedAt: session.startedAt,
    endedAt: session.endedAt ?? null,
  }
}

function shotPayload(shot) {
  return {
    id: shot.id,
    sessionId: shot.sessionId,
    clubId: shot.clubId,
    clubName: shot.clubName,
    targetDistance: shot.targetDistance,
    actualDistance: shot.actualDistance,
    unit: shot.unit,
    mode: shot.mode,
    createdAt: shot.createdAt,
  }
}

/**
 * Snapshot of everything that still needs an upload. Shots recorded during an
 * upload are not part of this snapshot and stay pending.
 */
export async function buildSnapshot() {
  const [clubs, sessions, shots, settings] = await Promise.all([
    getAllClubs(),
    getAllSessions(),
    getAllShots(),
    getSettings(),
  ])

  return {
    // Settings are push-only: the language is sent so a server can mirror the
    // device's choice, but nothing here is ever read back over it.
    settings: {
      language: settings.language ?? null,
    },
    clubs: clubs.filter(isPending).map(clubPayload),
    sessions: sessions.filter(isPending).map(sessionPayload),
    shots: shots.filter(isPending).map(shotPayload),
  }
}
