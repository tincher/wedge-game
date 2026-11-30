import { renderViewHeader } from './viewHeader.js'
import { escapeHtml } from './escapeHtml.js'
import { pluralShots } from '../logic/historyStats.js'
import { formatDate } from '../i18n/format.js'
import { t } from '../i18n/index.js'

export function formatSessionDate(isoString) {
  if (!isoString) return t('sessions.unknownDate')
  const formatted = formatDate(isoString)
  return formatted || t('sessions.unknownDate')
}

/** Local `HH:MM`, two digits each (the live banner names the start time). */
export function formatClock(isoString) {
  if (!isoString) return ''
  const date = new Date(isoString)
  if (Number.isNaN(date.getTime())) return ''
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
}

const DAY_GROUPS = ['today', 'yesterday', 'week', 'older']

const UNKNOWN_CLUB = 'unknown-club'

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

/** The visible title of a day group, resolved in the active language. */
function dayGroupTitle(key) {
  return t(`sessions.groups.${key}`)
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
    return Array.from(groups, ([key, rows]) => ({
      key,
      title: key === UNKNOWN_CLUB ? t('common.unknownClub') : key,
      sessions: rows,
    }))
  }

  return DAY_GROUPS.map((key) => ({
    key,
    title: dayGroupTitle(key),
    sessions: sorted.filter((session) => dayGroupKey(session.startedAt, now) === key),
  })).filter((group) => group.sessions.length > 0)
}

function sessionRow(session) {
  const unit = session.unit ?? 'yd'
  const isLive = !session.endedAt
  const unknownClub = t('common.unknownClub')
  const clubName = session.clubName ?? unknownClub
  const resultLabel = isLive
    ? t('sessions.live', { shots: pluralShots(session.shotCount ?? 0) })
    : (session.result?.label ?? t('sessions.noShots'))
  const resultClass = isLive ? 'session-item-result session-item-live' : 'session-item-result'
  const mode = session.mode === 'carry' ? t('common.mode.carry') : t('common.mode.total')

  return `
    <li>
      <button type="button" class="session-item${isLive ? ' session-item-is-live' : ''}" data-session-id="${escapeHtml(session.id)}">
        <span class="session-item-main">
          <span class="session-item-title">${escapeHtml(clubName)}</span>
          <span class="session-item-meta">
            ${formatSessionDate(session.startedAt)} · ${mode} · ${session.rangeMin}–${session.rangeMax} ${unit}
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

/**
 * The history hub: live banner, KPI row, grouped session list and the two
 * footer actions.
 *
 * Running sessions are derived from `endedAt == null` – no stored status. The
 * hub routes them itself: an open row resumes `#/session/<id>`, a completed row
 * opens its review. The KPI values come from `computeHistoryStats` over the
 * completed sessions only; the rows carry their own result.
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

  const unit = settings?.unit ?? 'yd'
  const stats = historyStats?.sessionCount > 0 ? historyStats : null
  const newestOpen = newestFirst(sessions).find((session) => !session.endedAt) ?? null

  const liveBanner = newestOpen
    ? `
      <button type="button" class="history-live-banner" id="history-live-banner">
        ${t('sessions.liveBanner', { time: formatClock(newestOpen.startedAt) })}
      </button>
    `
    : ''

  const scope =
    stats && stats.openSessionCount > 0
      ? `<p class="history-scope">${t('sessions.scope', {
          done: stats.sessionCount,
          open: stats.openSessionCount,
        })}</p>`
      : ''

  const historyStatsHtml = stats
    ? `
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
            ${stats.scorableShotCount > 0
              ? `<div class="stat-basis">${t('sessions.basis', {
                  within: stats.withinCount,
                  scorable: stats.scorableShotCount,
                  count: stats.scorableShotCount,
                })}</div>
                 <div class="stat-threshold">${stats.hasUniformTolerance && stats.toleranceLabel ? escapeHtml(stats.toleranceLabel) : t('sessions.mixedThresholds')}</div>`
              : `<div class="stat-basis">${t('sessions.noScorableShots')}</div>`}
          </div>
        </div>
        ${stats.unscoredShotCount > 0
          ? `<p class="hint history-note">${t('sessions.legacyNote')}</p>`
          : ''}
      </div>
    `
    : ''

  const emptyHtml = hasClubs
    ? `
      <div class="empty-session history-empty">
        <h2 class="history-empty-title">${t('sessions.emptyTitle')}</h2>
        <p>${t('sessions.emptyText')}</p>
        <p>${t('sessions.emptyStart')}</p>
      </div>
    `
    : `
      <div class="empty-session history-empty">
        <p>${t('sessions.noClubs')}</p>
      </div>
    `

  const hasSessions = sessions.length > 0

  el.innerHTML = `
    ${renderViewHeader({ title: t('sessions.title'), backId: 'back-to-setup' })}

    ${liveBanner}
    ${historyStatsHtml}

    ${hasSessions
      ? `
        <div class="history-grouping" role="group" aria-label="${t('sessions.groupingAria')}">
          <button type="button" class="history-group-btn" data-grouping="recent" aria-pressed="true">${t('sessions.recent')}</button>
          <button type="button" class="history-group-btn" data-grouping="club" aria-pressed="false">${t('sessions.byClub')}</button>
        </div>
        <div class="session-groups" id="history-list"></div>
      `
      : emptyHtml
    }

    <div class="stats-actions">
      ${hasClubs
        ? `<button type="button" class="btn btn-primary btn-large" id="new-session">${t('sessions.newSession')}</button>`
        : `<button type="button" class="btn btn-primary btn-large" id="create-first-club">${t('sessions.createFirstClub')}</button>`
      }
      <button type="button" class="btn btn-secondary" id="open-config">${t('sessions.settings')}</button>
    </div>
  `

  el.querySelector('#back-to-setup')?.addEventListener('click', onBack)
  el.querySelector('#new-session')?.addEventListener('click', onNewSession)
  el.querySelector('#create-first-club')?.addEventListener('click', onCreateClub)
  el.querySelector('#open-config')?.addEventListener('click', onOpenConfig)
  el.querySelector('#history-live-banner')?.addEventListener('click', () => {
    if (newestOpen) onResumeSession(newestOpen)
  })

  const listEl = el.querySelector('#history-list')
  if (listEl) {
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

  return el
}
