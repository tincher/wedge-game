import { computeStats } from '../logic/stats.js'

export function renderStatsView({ session, shots, settings, onNewSession, onConfig }) {
  const el = document.createElement('section')
  el.className = 'view stats-view'

  const unit = settings?.unit ?? 'yd'
  const stats = computeStats(shots, {
    threshold: settings?.threshold ?? 5,
    thresholdUnit: settings?.thresholdUnit ?? 'm',
    displayUnit: unit,
  })

  const byClubRows = stats.byClub
    .map(
      (c) => `
        <tr>
          <td>${c.clubName}</td>
          <td>${c.count}</td>
          <td>${c.withinThresholdPercent} %</td>
          <td>${c.averageDeviation} ${unit}</td>
        </tr>
      `
    )
    .join('')

  el.innerHTML = `
    <header class="view-header">
      <h1>Session-Zusammenfassung</h1>
    </header>

    ${shots.length === 0
      ? '<p class="empty-session">Keine Schläge aufgezeichnet.</p>'
      : `
        <div class="stats-cards">
          <div class="stat-card">
            <div class="stat-label">Schläge gesamt</div>
            <div class="stat-value">${stats.total.count}</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Innerhalb Schwelle</div>
            <div class="stat-value">${stats.total.withinThresholdPercent} %</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Ø Abweichung</div>
            <div class="stat-value">${stats.total.averageDeviation} ${unit}</div>
          </div>
        </div>

        <table class="stats-table">
          <thead>
            <tr>
              <th>Schläger</th>
              <th>Schläge</th>
              <th>Innerhalb</th>
              <th>Ø Abweichung</th>
            </tr>
          </thead>
          <tbody>
            ${byClubRows}
          </tbody>
        </table>
      `
    }

    <div class="stats-actions">
      <button type="button" class="btn btn-primary btn-large" id="new-session">Neue Session</button>
      <button type="button" class="btn btn-secondary" id="open-config">Einstellungen</button>
    </div>
  `

  el.querySelector('#new-session')?.addEventListener('click', onNewSession)
  el.querySelector('#open-config')?.addEventListener('click', onConfig)

  return el
}
