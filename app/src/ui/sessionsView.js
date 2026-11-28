import { renderViewHeader } from './viewHeader.js'
import { escapeHtml } from './escapeHtml.js'

export function formatSessionDate(isoString) {
  if (!isoString) return 'Unbekanntes Datum'
  const date = new Date(isoString)
  if (Number.isNaN(date.getTime())) return 'Unbekanntes Datum'
  return date.toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' })
}

/**
 * The history hub: KPI row, session list and the two footer actions. The KPI
 * values come from `computeHistoryStats` (app.js) over the same rows the list
 * shows; without a completed session the row is absent and only the list or
 * its empty state remains.
 */
export function renderSessionsView({
  sessions,
  settings,
  historyStats,
  onOpenSession,
  onNewSession,
  onOpenConfig,
  onBack,
}) {
  const el = document.createElement('section')
  el.className = 'view sessions-view'

  const unit = settings?.unit ?? 'yd'
  const stats = historyStats?.sessionCount > 0 ? historyStats : null

  const sessionItems = sessions
    .map(
      (session) => `
        <li>
          <button type="button" class="session-item" data-session-id="${escapeHtml(session.id)}">
            <span class="session-item-main">
              <span class="session-item-title">${escapeHtml(session.clubName ?? 'Unbekannter Schläger')}</span>
              <span class="session-item-meta">
                ${formatSessionDate(session.startedAt)} · ${session.mode === 'carry' ? 'Carry' : 'Total'} · ${session.rangeMin}–${session.rangeMax} ${session.unit ?? unit}
              </span>
            </span>
            <span class="session-item-count">${session.shotCount ?? 0} Schläge</span>
          </button>
        </li>
      `
    )
    .join('')

  const historyStatsHtml = stats
    ? `
      <div class="stats-cards history-stats">
        <div class="stat-card">
          <div class="stat-label">Sessions</div>
          <div class="stat-value">${stats.sessionCount}</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">Schläge</div>
          <div class="stat-value">${stats.shotCount}</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">Innerhalb Schwelle</div>
          <div class="stat-value">${stats.withinThresholdPercent === null ? '–' : `${stats.withinThresholdPercent} %`}</div>
        </div>
      </div>
      ${stats.unscoredShotCount > 0
        ? '<p class="hint history-note">Altdaten ohne Schwelle zählen nur bei den Schlägen.</p>'
        : ''}
    `
    : ''

  el.innerHTML = `
    ${renderViewHeader({ title: 'Deine Sessions', backId: 'back-to-setup' })}

    ${historyStatsHtml}

    ${sessions.length === 0
      ? '<p class="empty-session">Noch keine Sessions vorhanden.</p>'
      : `<ul class="sessions-list">${sessionItems}</ul>`
    }

    <div class="stats-actions">
      <button type="button" class="btn btn-primary btn-large" id="new-session">Neue Session</button>
      <button type="button" class="btn btn-secondary" id="open-config">Einstellungen</button>
    </div>
  `

  el.querySelector('#back-to-setup')?.addEventListener('click', onBack)
  el.querySelector('#new-session')?.addEventListener('click', onNewSession)
  el.querySelector('#open-config')?.addEventListener('click', onOpenConfig)

  el.querySelectorAll('.session-item').forEach((btn) => {
    btn.addEventListener('click', () => {
      const session = sessions.find((s) => s.id === btn.dataset.sessionId)
      if (session) onOpenSession(session)
    })
  })

  return el
}
