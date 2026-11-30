/**
 * The session history hub: live banner, KPI row, grouped session list and the
 * footer actions.
 *
 * Running sessions are derived from `endedAt == null` – there is no stored
 * status. The hub routes them itself: an open row resumes `#/session/<id>`, a
 * completed row opens its review. The KPI values come from
 * `computeHistoryStats` over the completed sessions only; the rows carry their
 * own result.
 */

import { renderViewHeader } from './viewHeader.js'
import { escapeHtml } from './escapeHtml.js'
import { pluralShots } from '../logic/historyStats.js'

const DAY_GROUPS = [
  { key: 'today', title: 'Heute' },
  { key: 'yesterday', title: 'Gestern' },
  { key: 'week', title: 'Diese Woche' },
  { key: 'older', title: 'Älter' },
]

const UNKNOWN_CLUB = 'Unbekannter Schläger'

/**
 * Local date and time of a session start, or a placeholder for missing input.
 *
 * @param {string|null} isoString
 * @returns {string}
 */
export function formatSessionDate(isoString) {
  if (!isoString) return 'Unbekanntes Datum'
  const date = new Date(isoString)
  if (Number.isNaN(date.getTime())) return 'Unbekanntes Datum'
  return date.toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' })
}

/**
 * Local `HH:MM`, two digits each (the live banner names the start time).
 *
 * @param {string|null} isoString
 * @returns {string}
 */
export function formatClock(isoString) {
  if (!isoString) return ''
  const date = new Date(isoString)
  if (Number.isNaN(date.getTime())) return ''
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
}

/** Local calendar days between `startedAt` and `now`; future dates are today. */
function daysAgo(startedAt, now) {
  const started = new Date(startedAt)
  if (Number.isNaN(started.getTime())) return Number.POSITIVE_INFINITY
  const reference = new Date(now)
  const startOfDay = (date) => new Date(date.getFullYear(), date.getMonth(), date.getDate())
  const diff = startOfDay(reference).getTime() - startOfDay(started).getTime()
  return Math.round(diff / 86400000)
}

function dayGroupKey(startedAt, now) {
  const days = daysAgo(startedAt, now)
  if (days <= 0) return 'today'
  if (days === 1) return 'yesterday'
  if (days <= 6) return 'week'
  return 'older'
}

function clubGroupKey(session) {
  return session.clubName ? String(session.clubName) : UNKNOWN_CLUB
}

/** Newest first; the app already sorts, this keeps the view self-contained. */
function newestFirst(sessions) {
  return [...sessions].sort((a, b) =>
    String(b.startedAt ?? '').localeCompare(String(a.startedAt ?? ''))
  )
}

/**
 * Groups the rows for display. `Neueste` groups by local calendar day
 * (Heute/Gestern/Diese Woche/Älter), `Schläger` by club name; both keep the
 * newest session first inside a group and order the groups by their newest
 * session. This is a pure view derivation – nothing is persisted.
 *
 * @param {object[]} sessions
 * @param {'recent'|'club'} [grouping]
 * @param {number|Date} [now]
 * @returns {{ key: string, title: string, sessions: object[] }[]}
 */
export function groupSessions(sessions, grouping = 'recent', now = Date.now()) {
  const sorted = newestFirst(sessions)

  if (grouping === 'club') {
    const groups = new Map()
    for (const session of sorted) {
      const key = clubGroupKey(session)
      if (!groups.has(key)) groups.set(key, [])
      groups.get(key).push(session)
    }
    return Array.from(groups, ([title, rows]) => ({ key: title, title, sessions: rows }))
  }

  return DAY_GROUPS.map(({ key, title }) => ({
    key,
    title,
    sessions: sorted.filter((session) => dayGroupKey(session.startedAt, now) === key),
  })).filter((group) => group.sessions.length > 0)
}

function sessionRow(session) {
  const unit = session.unit ?? 'yd'
  const isLive = !session.endedAt
  const resultLabel = isLive
    ? `Läuft · ${pluralShots(session.shotCount ?? 0)}`
    : (session.result?.label ?? 'keine Schläge')
  const resultClass = isLive ? 'session-item-result session-item-live' : 'session-item-result'

  return `
    <li>
      <button type="button" class="session-item${isLive ? ' session-item-is-live' : ''}" data-session-id="${escapeHtml(session.id)}">
        <span class="session-item-main">
          <span class="session-item-title">${escapeHtml(session.clubName ?? UNKNOWN_CLUB)}</span>
          <span class="session-item-meta">
            ${formatSessionDate(session.startedAt)} · ${session.mode === 'carry' ? 'Carry' : 'Total'} · ${session.rangeMin}–${session.rangeMax} ${unit}
          </span>
        </span>
        <span class="${resultClass}">${escapeHtml(resultLabel)}</span>
      </button>
    </li>
  `
}

function groupsHtml(groups) {
  return groups
    .map(
      (group) => `
        <section class="session-group">
          <h2 class="session-group-title">${escapeHtml(group.title)}</h2>
          <ul class="sessions-list">${group.sessions.map(sessionRow).join('')}</ul>
        </section>
      `
    )
    .join('')
}

function renderLiveBanner(newestOpen) {
  if (!newestOpen) return ''
  return `
    <button type="button" class="history-live-banner" id="history-live-banner">
      Session läuft seit ${formatClock(newestOpen.startedAt)} · Fortsetzen
    </button>
  `
}

/** Basis and threshold lines of the hit-rate card. */
function renderHitrateBasis(stats) {
  if (stats.scorableShotCount === 0) {
    return '<div class="stat-basis">keine bewertbaren Schläge</div>'
  }
  const threshold =
    stats.hasUniformTolerance && stats.toleranceLabel
      ? escapeHtml(stats.toleranceLabel)
      : 'Schwellen je Session'
  const shots =
    stats.scorableShotCount === 1 ? 'Schlag' : 'Schlägen'
  return `<div class="stat-basis">${stats.withinCount} von ${stats.scorableShotCount} ${shots}</div>
             <div class="stat-threshold">${threshold}</div>`
}

function renderHistoryStats(stats) {
  if (!stats) return ''
  const scope =
    stats.openSessionCount > 0
      ? `<p class="history-scope">${stats.sessionCount} abgeschlossen · ${stats.openSessionCount} offen</p>`
      : ''
  return `
    <div class="stats-cards-wrap history-stats-wrap">
      ${scope}
      <div class="stats-cards history-stats">
        <div class="stat-card">
          <div class="stat-label">Abgeschlossen</div>
          <div class="stat-value">${stats.sessionCount}</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">Schläge</div>
          <div class="stat-value">${stats.shotCount}</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">Trefferquote</div>
          <div class="stat-value">${stats.withinThresholdPercent === null ? '–' : `${stats.withinThresholdPercent} %`}</div>
          ${renderHitrateBasis(stats)}
        </div>
      </div>
      ${stats.unscoredShotCount > 0
        ? '<p class="hint history-note">Altdaten ohne Schwelle zählen nur bei den Schlägen.</p>'
        : ''}
    </div>
  `
}

function renderEmptyState(hasClubs) {
  if (!hasClubs) {
    return `
      <div class="empty-session history-empty">
        <p>Lege zuerst einen Schläger an. Ohne Schläger kann keine Session starten.</p>
      </div>
    `
  }
  return `
    <div class="empty-session history-empty">
      <h2 class="history-empty-title">Noch keine Sessions</h2>
      <p>Eine Session trainiert die Ziel-Distanzen eines Schlägers. Danach siehst du hier Trefferquote und Verlauf.</p>
      <p>Starte deine erste Session – die App sagt die Distanz an.</p>
    </div>
  `
}

function renderGroupingControls() {
  return `
    <div class="history-grouping" role="group" aria-label="Gruppierung">
      <button type="button" class="history-group-btn" data-grouping="recent" aria-pressed="true">Neueste</button>
      <button type="button" class="history-group-btn" data-grouping="club" aria-pressed="false">Schläger</button>
    </div>
    <div class="session-groups" id="history-list"></div>
  `
}

function renderFooterActions(hasClubs) {
  return `
    <div class="stats-actions">
      ${hasClubs
        ? '<button type="button" class="btn btn-primary btn-large" id="new-session">Neue Session</button>'
        : '<button type="button" class="btn btn-primary btn-large" id="create-first-club">Ersten Schläger anlegen</button>'
      }
      <button type="button" class="btn btn-secondary" id="open-config">Einstellungen</button>
    </div>
  `
}

function renderSessionsMarkup({ newestOpen, stats, sessions, hasClubs }) {
  const hasSessions = sessions.length > 0
  return `
    ${renderViewHeader({ title: 'Deine Sessions', backId: 'back-to-setup' })}
    ${renderLiveBanner(newestOpen)}
    ${renderHistoryStats(stats)}
    ${hasSessions ? renderGroupingControls() : renderEmptyState(hasClubs)}
    ${renderFooterActions(hasClubs)}
  `
}

/** Grouping switch and row routing of the re-rendered history list. */
function wireHistoryList(el, { sessions, now, onOpenSession, onResumeSession }) {
  const listEl = el.querySelector('#history-list')
  if (!listEl) return

  let grouping = 'recent'
  const groupButtons = Array.from(el.querySelectorAll('.history-group-btn'))

  const renderList = () => {
    listEl.innerHTML = groupsHtml(groupSessions(sessions, grouping, now))
    for (const button of groupButtons) {
      button.setAttribute('aria-pressed', String(button.dataset.grouping === grouping))
    }
  }

  for (const button of groupButtons) {
    button.addEventListener('click', () => {
      grouping = button.dataset.grouping
      renderList()
    })
  }

  // Delegated: the list body is re-rendered when the grouping changes.
  listEl.addEventListener('click', (event) => {
    const button = event.target.closest('.session-item')
    if (!button) return
    const session = sessions.find((candidate) => candidate.id === button.dataset.sessionId)
    if (!session) return
    if (session.endedAt) onOpenSession(session)
    else onResumeSession(session)
  })

  renderList()
}

/**
 * @param {Object} options
 * @param {object[]} options.sessions
 * @param {object|null} options.settings
 * @param {object} [options.historyStats] - Completed-session KPIs from `computeHistoryStats`.
 * @param {boolean} [options.hasClubs]
 * @param {number|Date} [options.now] - Reference for the day groups.
 * @param {(session: object) => void} options.onOpenSession
 * @param {(session: object) => void} options.onResumeSession
 * @param {() => void} options.onNewSession
 * @param {() => void} options.onCreateClub
 * @param {() => void} options.onOpenConfig
 * @param {() => void} options.onBack
 * @returns {HTMLElement}
 */
export function renderSessionsView({
  sessions,
  settings,
  historyStats,
  hasClubs = true,
  now = Date.now(),
  onOpenSession,
  onResumeSession,
  onNewSession,
  onCreateClub,
  onOpenConfig,
  onBack,
}) {
  const el = document.createElement('section')
  el.className = 'view sessions-view'

  const stats = historyStats?.sessionCount > 0 ? historyStats : null
  const newestOpen = newestFirst(sessions).find((session) => !session.endedAt) ?? null

  el.innerHTML = renderSessionsMarkup({ newestOpen, stats, sessions, hasClubs })

  el.querySelector('#back-to-setup')?.addEventListener('click', onBack)
  el.querySelector('#new-session')?.addEventListener('click', onNewSession)
  el.querySelector('#create-first-club')?.addEventListener('click', onCreateClub)
  el.querySelector('#open-config')?.addEventListener('click', onOpenConfig)
  el.querySelector('#history-live-banner')?.addEventListener('click', () => {
    if (newestOpen) onResumeSession(newestOpen)
  })

  wireHistoryList(el, { sessions, now, onOpenSession, onResumeSession })
  return el
}
