import { computeStats } from '../logic/stats.js'
import { displayValue, formatDistance } from '../logic/units.js'
import { renderViewHeader } from './viewHeader.js'
import { escapeHtml } from './escapeHtml.js'

/**
 * A distance in the display unit, or "–" for a stored value that is not a
 * finite number (a manipulated record must never print "NaN").
 */
function distanceText(value, fromUnit, unit) {
  const number = Number(value)
  return Number.isFinite(number) ? String(displayValue(number, fromUnit, unit)) : '–'
}

export function renderStatsView({ session, shots, settings, undoShot, onNewSession, onConfig, onBack, onUpdateShot, onDeleteShot, onUndoDelete, onExportCsv }) {
  const el = document.createElement('section')
  el.className = 'view stats-view'

  const unit = settings?.unit ?? 'yd'
  // The session carries its own immutable failure threshold; the settings are
  // only the default for new sessions and must not be used here.
  const toleranceMode = session?.toleranceMode ?? 'absolute'
  const tolerance = Number(session?.tolerance)
  const hasTolerance = Number.isFinite(tolerance) && tolerance > 0
  const toleranceUnit = session?.toleranceUnit ?? session?.unit ?? unit
  const stats = computeStats(shots, {
    toleranceMode,
    tolerance,
    toleranceUnit,
    displayUnit: unit,
  })

  const unitName = unit === 'm' ? 'Metern' : 'Yards'

  // The stored threshold stays visible with its own unit; the converted value
  // is added only when the display unit differs. Percent keeps no unit.
  let toleranceLabel
  if (!hasTolerance) {
    toleranceLabel = 'nicht gespeichert'
  } else if (toleranceMode === 'percent') {
    // Same-unit formatting: the percent value never converts.
    toleranceLabel = `${formatDistance(tolerance, toleranceUnit, toleranceUnit)} % der Ziel-Distanz`
  } else {
    const stored = `${formatDistance(tolerance, toleranceUnit, toleranceUnit)} ${toleranceUnit}`
    toleranceLabel =
      toleranceUnit === unit
        ? `±${stored}`
        : `±${stored} · ${formatDistance(tolerance, toleranceUnit, unit)} ${unit}`
  }

  const byClubRows = stats.byClub
    .map(
      (c) => `
        <tr>
          <td>${escapeHtml(c.clubName ?? 'Unbekannter Schläger')}</td>
          <td>${c.count}</td>
          <td>${c.withinThresholdPercent} %</td>
          <td>${c.averageDeviation} ${unit}</td>
        </tr>
      `
    )
    .join('')

  const shotRows = shots
    .map(
      (shot, index) => `
        <tr class="shot-row" data-shot-id="${escapeHtml(shot.id)}">
          <td>${index + 1}</td>
          <td class="shot-target">${distanceText(shot.targetDistance, shot.unit, unit)} ${unit}</td>
          <td class="shot-actual">${distanceText(shot.actualDistance, shot.unit, unit)} ${unit}</td>
          <td class="shot-actions">
            <button type="button" class="btn btn-secondary btn-small" data-action="edit">Bearbeiten</button>
            <button type="button" class="btn btn-danger btn-small" data-action="delete">Löschen</button>
          </td>
        </tr>
      `
    )
    .join('')

  el.innerHTML = `
    ${renderViewHeader({ title: 'Session-Zusammenfassung', backId: 'stats-back' })}

    <p class="stats-unit">Entfernungen in ${unitName}</p>
    <p class="session-tolerance">Toleranz: ${toleranceLabel}</p>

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

        <h2 class="shots-heading">Schläge</h2>
        <table class="shots-table">
          <thead>
            <tr>
              <th>#</th>
              <th>Ziel</th>
              <th>Ist</th>
              <th>Aktionen</th>
            </tr>
          </thead>
          <tbody>
            ${shotRows}
          </tbody>
        </table>
      `
    }

    <div class="stats-actions">
      <button type="button" class="btn btn-primary btn-large" id="new-session">Neue Session</button>
      <button type="button" class="btn btn-secondary" id="export-session-csv">CSV exportieren</button>
      <button type="button" class="btn btn-secondary" id="open-config">Einstellungen</button>
    </div>
  `

  el.querySelector('#stats-back')?.addEventListener('click', onBack)
  el.querySelector('#new-session')?.addEventListener('click', onNewSession)
  el.querySelector('#export-session-csv')?.addEventListener('click', () => {
    if (session?.id) onExportCsv?.(session.id)
  })
  el.querySelector('#open-config')?.addEventListener('click', onConfig)

  el.querySelectorAll('.shot-row').forEach((row) => {
    const shotId = row.dataset.shotId
    const shot = shots.find((s) => s.id === shotId)
    if (!shot) return

    row.querySelector('[data-action="delete"]')?.addEventListener('click', () => {
      onDeleteShot?.(shotId)
    })

    row.querySelector('[data-action="edit"]')?.addEventListener('click', () => {
      const actualCell = row.querySelector('.shot-actual')
      const actionsCell = row.querySelector('.shot-actions')
      const originalValue = shot.actualDistance

      actualCell.innerHTML = `<input type="number" class="shot-edit-input" value="${escapeHtml(originalValue)}" min="1" />`
      actionsCell.innerHTML = `
        <button type="button" class="btn btn-primary btn-small" data-action="save">Speichern</button>
        <button type="button" class="btn btn-secondary btn-small" data-action="cancel">Abbrechen</button>
      `

      const input = actualCell.querySelector('input')
      input.focus()

      actionsCell.querySelector('[data-action="save"]')?.addEventListener('click', () => {
        const newValue = Number(input.value)
        if (Number.isFinite(newValue) && newValue > 0) {
          onUpdateShot?.(shotId, { actualDistance: newValue })
        }
      })

      actionsCell.querySelector('[data-action="cancel"]')?.addEventListener('click', () => {
        actualCell.textContent = `${originalValue} ${unit}`
        actionsCell.innerHTML = `
          <button type="button" class="btn btn-secondary btn-small" data-action="edit">Bearbeiten</button>
          <button type="button" class="btn btn-danger btn-small" data-action="delete">Löschen</button>
        `
      })
    })
  })

  return el
}
