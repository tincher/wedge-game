export function formatSessionDate(isoString) {
  if (!isoString) return 'Unbekanntes Datum'
  const date = new Date(isoString)
  if (Number.isNaN(date.getTime())) return 'Unbekanntes Datum'
  return date.toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' })
}

export function renderSessionsView({ sessions, settings, onOpenSession, onNewSession, onBack }) {
  const el = document.createElement('section')
  el.className = 'view sessions-view'

  const unit = settings?.unit ?? 'yd'

  const sessionItems = sessions
    .map(
      (session) => `
        <li>
          <button type="button" class="session-item" data-session-id="${session.id}">
            <span class="session-item-main">
              <span class="session-item-title">${session.clubName ?? 'Unbekannter Schläger'}</span>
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

  el.innerHTML = `
    <header class="view-header">
      <button type="button" class="btn btn-secondary" id="back-to-setup">← Zurück</button>
      <h1>Deine Sessions</h1>
      <span></span>
    </header>

    ${sessions.length === 0
      ? '<p class="empty-session">Noch keine Sessions vorhanden.</p>'
      : `<ul class="sessions-list">${sessionItems}</ul>`
    }

    <div class="stats-actions">
      <button type="button" class="btn btn-primary btn-large" id="new-session">Neue Session</button>
    </div>
  `

  el.querySelector('#back-to-setup')?.addEventListener('click', onBack)
  el.querySelector('#new-session')?.addEventListener('click', onNewSession)

  el.querySelectorAll('.session-item').forEach((btn) => {
    btn.addEventListener('click', () => {
      const session = sessions.find((s) => s.id === btn.dataset.sessionId)
      if (session) onOpenSession(session)
    })
  })

  return el
}
