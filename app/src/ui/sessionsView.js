/**
 * The session history hub: live banner, KPI row, grouped session list and the
 * footer actions.
 *
 * Running sessions are derived from `endedAt == null` – there is no stored
 * status. The hub routes them itself: an open row resumes `#/session/<id>`, a
 * completed row opens its review. The KPI values come from
 * `computeHistoryStats` over the completed sessions only; the rows carry their
 * own result.
 *
 * All copy and formats follow the active UI language; user data (club names,
 * recorded values) stays as entered.
 */

import { t } from '../i18n/index.js'
import { formatDate } from '../i18n/format.js'
import { renderViewHeader } from './viewHeader.js'
import { escapeHtml } from './escapeHtml.js'
import { pluralShots } from '../logic/historyStats.js'

const DAY_GROUPS = [
  { key: 'today', titleKey: 'sessions.groups.today' },
  { key: 'yesterday', titleKey: 'sessions.groups.yesterday' },
  { key: 'week', titleKey: 'sessions.groups.week' },
  { key: 'older', titleKey: 'sessions.groups.older' },
]

/** Club name shown for a session without one (localized, not user data). */
function unknownClub() {
  return t('common.unknownClub')
}

/**
 * Local date and time of a session start, or a placeholder for missing input.
 *
 * @param {string|null} isoString
 * @returns {string}
 */
export function formatSessionDate(isoString) {
  if (!isoString) return t('sessions.unknownDate')
  return formatDate(isoString) || t('sessions.unknownDate')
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
  return session.clubName ? String(session.clubName) : unknownClub()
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

  return DAY_GROUPS.map(({ key, titleKey }) => ({
    key,
    title: t(titleKey),
    sessions: sorted.filter((session) => dayGroupKey(session.startedAt, now) === key),
  })).filter((group) => group.sessions.length > 0)
}

function sessionRow(session) {
  const unit = session.unit ?? 'yd'
  const isLive = !session.endedAt
  const resultLabel = isLive
    ? t('sessions.live', { shots: pluralShots(session.shotCount ?? 0) })
    : (session.result?.label ?? t('sessions.noShots'))
  const resultClass = isLive ? 'session-item-result session-item-live' : 'session-item-result'

  return `
    <li>
      <button type="button" class="session-item${isLive ? ' session-item-is-live' : ''}" data-session-id="${escapeHtml(session.id)}">
        <span class="session-item-main">
          <span class="session-item-title">${escapeHtml(session.clubName ?? unknownClub())}</span>
          <span class="session-item-meta">
            ${formatSessionDate(session.startedAt)} · ${session.mode === 'carry' ? t('common.mode.carry') : t('common.mode.total')} · ${session.rangeMin}–${session.rangeMax} ${unit}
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
      ${t('sessions.liveBanner', { time: formatClock(newestOpen.startedAt) })}
    </button>
  `
}

/** Basis and threshold lines of the hit-rate card. */
function renderHitrateBasis(stats) {
  if (stats.scorableShotCount === 0) {
    return `<div class="stat-basis">${t('sessions.noScorableShots')}</div>`
  }
  const threshold =
    stats.hasUniformTolerance && stats.toleranceLabel
      ? escapeHtml(stats.toleranceLabel)
      : t('sessions.mixedThresholds')
  return `<div class="stat-basis">${t('sessions.basis', {
    count: stats.scorableShotCount,
    within: stats.withinCount,
    scorable: stats.scorableShotCount,
  })}</div>
             <div class="stat-threshold">${threshold}</div>`
}

function renderHistoryStats(stats) {
  if (!stats) return ''
  const scope =
    stats.openSessionCount > 0
      ? `<p class="history-scope">${t('sessions.scope', {
          done: stats.sessionCount,
          open: stats.openSessionCount,
        })}</p>`
      : ''
  return `
    <div class="stats-cards-wrap history-stats-wrap">
      ${scope}
      <div class="stats-cards history-stats">
        <div class="stat-card">
          <div class="stat-label">${t('sessions.completed')}</div>
          <div class="stat-value">${stats.sessionCount}</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">${t('sessions.shots')}</div>
          <div class="stat-value">${stats.shotCount}</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">${t('sessions.hitrate')}</div>
          <div class="stat-value">${stats.withinThresholdPercent === null ? '–' : `${stats.withinThresholdPercent} %`}</div>
          ${renderHitrateBasis(stats)}
        </div>
      </div>
      ${stats.unscoredShotCount > 0
        ? `<p class="hint history-note">${t('sessions.legacyNote')}</p>`
        : ''}
    </div>
  `
}

function renderEmptyState(hasClubs) {
  if (!hasClubs) {
    return `
      <div class="empty-session history-empty">
        <p>${t('sessions.noClubs')}</p>
      </div>
    `
  }
  return `
    <div class="empty-session history-empty">
      <h2 class="history-empty-title">${t('sessions.emptyTitle')}</h2>
      <p>${t('sessions.emptyText')}</p>
      <p>${t('sessions.emptyStart')}</p>
    </div>
  `
}

function renderGroupingControls() {
  return `
    <div class="history-grouping" role="group" aria-label="${t('sessions.groupingAria')}">
      <button type="button" class="history-group-btn" data-grouping="recent" aria-pressed="true">${t('sessions.recent')}</button>
      <button type="button" class="history-group-btn" data-grouping="club" aria-pressed="false">${t('sessions.byClub')}</button>
    </div>
    <div class="session-groups" id="history-list"></div>
  `
}

function renderFooterActions(hasClubs) {
  return `
    <div class="stats-actions">
      ${hasClubs
        ? `<button type="button" class="btn btn-primary btn-large" id="new-session">${t('sessions.newSession')}</button>`
        : `<button type="button" class="btn btn-primary btn-large" id="create-first-club">${t('sessions.createFirstClub')}</button>`
      }
      <button type="button" class="btn btn-secondary" id="open-config">${t('sessions.settings')}</button>
    </div>
  `
}

function renderSessionsMarkup({ newestOpen, stats, sessions, hasClubs }) {
  const hasSessions = sessions.length > 0
  return `
    ${renderViewHeader({ title: t('sessions.title'), backId: 'back-to-setup' })}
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
