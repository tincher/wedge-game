import { getAllClubs } from '../repos/clubsRepo.js'
import { getSettings } from '../repos/settingsRepo.js'
import { getAllSessions, closeStaleSessions } from '../repos/sessionsRepo.js'
import { getAllShots, getShotsBySession } from '../repos/shotsRepo.js'
import { getAllStoredModels } from '../repos/modelsRepo.js'
import { isPending } from '../sync/syncService.js'
import { computeHistoryStats, computeSessionResult } from '../logic/historyStats.js'
import { resolveSetupDefaults } from './setupView.js'

/**
 * Reads repository data into the app state: clubs/settings, the cached models,
 * the setup defaults, the session history rows, the shots of the running
 * session and the pending sync count.
 *
 * Nothing here renders; the caller decides when the new state becomes visible.
 *
 * @param {{
 *   state: object,
 *   setError: (message: string) => void,
 * }} options
 *   `setError` reports a housekeeping failure that must not block the app.
 */

/** Shots of a session, enriched with the session's club (older shots lack it). */
function withSessionClub(session, shots) {
  return shots.map((shot) => ({
    clubId: session.clubId,
    clubName: session.clubName,
    ...shot,
  }))
}

/** Number of shots per session id. */
function countShotsBySession(shots) {
  const counts = new Map()
  for (const shot of shots) {
    counts.set(shot.sessionId, (counts.get(shot.sessionId) ?? 0) + 1)
  }
  return counts
}

export function createDataStore({ state, setError }) {
  /**
   * Clubs, settings and the cached models. The models are kept in memory as a
   * `clubId → payload` map: the setup status and the target selector read them
   * synchronously, and they must work without the network.
   */
  async function loadData() {
    const [clubs, settings, models] = await Promise.all([
      getAllClubs(),
      getSettings(),
      getAllStoredModels(),
    ])
    state.clubs = clubs
    state.settings = settings
    state.models = new Map(models.map((record) => [record.clubId, record.payload]))
  }

  /**
   * Defaults of the pre-shot card: the last completed session wins, then the
   * club of the most recent session, then the first club (see setupView).
   * Loaded whenever the setup is entered, so a newly created club or a
   * just-ended session is reflected; a plain re-render of the same screen keeps
   * the user's edits (the model lives in `state.setup`).
   */
  async function loadSetupState() {
    const sessions = await getAllSessions()
    const newestFirst = [...sessions].sort((a, b) =>
      String(b.startedAt ?? '').localeCompare(String(a.startedAt ?? ''))
    )
    // "Letzte Session" means the last session with an end; no other product
    // definition (docs/setup-critique-roadmap.md §1).
    const lastSession = newestFirst.find((session) => session?.endedAt) ?? null
    const lastUsedClubId = newestFirst.find((session) => session?.clubId)?.clubId ?? null
    state.setup = resolveSetupDefaults({
      clubs: state.clubs,
      settings: state.settings,
      lastSession,
      lastClubId: lastUsedClubId,
    })
  }

  /**
   * Closes open sessions whose last activity is older than 24 hours (see
   * logic/staleSessions.js). Runs at app start and before every load of the
   * history hub, idempotent. Housekeeping must never block the app: a failure
   * is handled like a load error and the sessions simply stay open.
   */
  async function closeStaleSessionsSafely() {
    try {
      await closeStaleSessions()
    } catch (error) {
      setError(error instanceof Error ? error.message : String(error))
    }
  }

  /**
   * Rows and KPIs of the history hub. A row carries its own result (`X von Y in
   * Schwelle`, legacy or empty) so opening a summary is no longer needed to
   * compare sessions; running rows stay without a result and are marked live
   * by the view.
   */
  async function loadSessions() {
    // A long-running tab may still show a session that became stale while it
    // was open – close before reading, not only at app start.
    await closeStaleSessionsSafely()
    const [sessions, allShots] = await Promise.all([getAllSessions(), getAllShots()])
    const shotCounts = countShotsBySession(allShots)
    const displayUnit = state.settings?.unit ?? 'yd'

    // Newest first.
    state.sessions = sessions
      .map((session) => ({
        ...session,
        shotCount: shotCounts.get(session.id) ?? 0,
        result: session.endedAt ? computeSessionResult(session, allShots, displayUnit) : null,
      }))
      .sort((a, b) => (b.startedAt ?? '').localeCompare(a.startedAt ?? ''))
    // The KPI row is computed from the same rows, so every visit (including the
    // return from a shot correction) shows the current database state.
    state.historyStats = computeHistoryStats(sessions, allShots, displayUnit)
  }

  /** Shots of one session, enriched for the summary and session views. */
  async function loadSessionShots(session) {
    return withSessionClub(session, await getShotsBySession(session.id))
  }

  /** Re-reads the shots of the session in the machine context. */
  async function refreshSessionShots() {
    const session = state.machine.context.session
    if (!session) {
      state.sessionShots = []
      return
    }
    state.sessionShots = await loadSessionShots(session)
  }

  async function countPendingRecords() {
    const [clubs, sessions, shots] = await Promise.all([
      getAllClubs(),
      getAllSessions(),
      getAllShots(),
    ])
    return (
      clubs.filter(isPending).length +
      sessions.filter(isPending).length +
      shots.filter(isPending).length
    )
  }

  return {
    loadData,
    loadSetupState,
    closeStaleSessionsSafely,
    loadSessions,
    loadSessionShots,
    refreshSessionShots,
    countPendingRecords,
  }
}
