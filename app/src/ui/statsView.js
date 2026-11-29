import { computeStats, shotVerdict } from '../logic/stats.js'
import { convert, displayValue, formatDistance } from '../logic/units.js'
import { renderViewHeader } from './viewHeader.js'
import { escapeHtml } from './escapeHtml.js'
import {
  rememberHitrateExplanation,
  wasHitrateExplanationShown,
} from './firstRunHints.js'

/** The one sentence that explains the hit rate to a beginner. */
export const HITRATE_EXPLANATION =
  'Sie zählt die Schläge, die innerhalb der Schwelle am Ziel liegen.'

/**
 * A distance in the display unit, or "–" for a stored value that is not a
 * finite number (a manipulated record must never print "NaN").
 */
function distanceText(value, fromUnit, unit) {
  const number = Number(value)
  return Number.isFinite(number) ? String(displayValue(number, fromUnit, unit)) : '–'
}

/** Number + unit in one non-breaking span, so "112 yd" never splits. */
function distanceCell(value, fromUnit, unit) {
  return `<span class="distance"><span class="value">${distanceText(value, fromUnit, unit)}</span> <span class="unit">${unit}</span></span>`
}

export function renderStatsView({ session, shots, settings, undoShot, onNewSession, onConfig, onBack, onUpdateShot, onDeleteShot, onUndoDelete, onExportCsv, hintStorage }) {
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

  // The card names the same threshold the shots were scored against, in the
  // active display unit. Legacy sessions without one say so instead of pretending
  // a 0 % hit rate.
  let hitrateThreshold
  if (!hasTolerance) {
    hitrateThreshold = 'ohne Schwelle'
  } else if (toleranceMode === 'percent') {
    hitrateThreshold = `innerhalb ${formatDistance(tolerance, toleranceUnit, toleranceUnit)} % der Ziel-Distanz`
  } else {
    hitrateThreshold = `innerhalb ${formatDistance(tolerance, toleranceUnit, unit)} ${unit}`
  }

  // Explain the number once per device. The marker is local-only; without a
  // threshold there is no number to explain and no marker is written.
  const showExplanation = hasTolerance && !wasHitrateExplanationShown(hintStorage)
  if (showExplanation) rememberHitrateExplanation(hintStorage)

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

  /** Ergebnis cell: mark + amount + direction, the judgement also as text. */
  function verdictCell(shot) {
    const verdict = hasTolerance
      ? shotVerdict(shot, { toleranceMode, tolerance, toleranceUnit, displayUnit: unit })
      : null
    if (!verdict) {
      return `
        <span class="verdict-mark is-unknown" aria-hidden="true">–</span>
        <span class="sr-only">Keine Schwelle gespeichert</span>
      `
    }

    const mark = verdict.within ? '✓' : '×'
    const judgement = verdict.within ? 'Innerhalb der Schwelle' : 'Außerhalb der Schwelle'
    const amount = `${verdict.amount} ${unit}`
    const text = verdict.direction ? `${amount} ${verdict.direction}` : amount

    return `
      <span class="verdict-mark ${verdict.within ? 'is-within' : 'is-outside'}" aria-hidden="true">${mark}</span>
      <span class="verdict-text">${escapeHtml(text)}</span>
      <span class="sr-only">${judgement}</span>
    `
  }

  const shotRows = shots
    .map(
      (shot, index) => `
        <tr class="shot-row" data-shot-id="${escapeHtml(shot.id)}" data-shot-index="${index + 1}">
          <td class="shot-target">${distanceCell(shot.targetDistance, shot.unit, unit)}</td>
          <td class="shot-actual"><span class="shot-arrow" aria-hidden="true">→ </span>${distanceCell(shot.actualDistance, shot.unit, unit)}</td>
          <td class="shot-verdict">${verdictCell(shot)}</td>
          <td class="shot-actions">
            <button type="button" class="btn btn-secondary btn-small" data-action="edit" aria-label="Schlag ${index + 1} bearbeiten">Bearbeiten</button>
          </td>
        </tr>
      `
    )
    .join('')

  el.innerHTML = `
    ${renderViewHeader({ title: 'Session-Zusammenfassung', backId: 'stats-back' })}

    <p class="stats-unit">Entfernungen in ${unitName}</p>
    <p class="session-tolerance">Toleranz: ${toleranceLabel}</p>

    ${undoShot ? `
      <div class="undo-snackbar" role="status" aria-live="polite">
        <span>„Schlag ${escapeHtml(undoShot.position)}“ gelöscht.</span>
        <button type="button" class="btn btn-secondary" id="undo-delete-shot">Rückgängig</button>
      </div>
    ` : ''}

    ${shots.length === 0
      ? '<p class="empty-session">Keine Schläge aufgezeichnet.</p>'
      : `
        <div class="stats-cards-wrap">
          <div class="stats-cards">
            <div class="stat-card">
              <div class="stat-label">Schläge gesamt</div>
              <div class="stat-value">${stats.total.count}</div>
            </div>
            <div class="stat-card stat-card-hitrate" role="group" aria-labelledby="hitrate-label"${hasTolerance ? ' aria-describedby="hitrate-explanation"' : ''}>
              <div class="stat-label" id="hitrate-label">Trefferquote</div>
              <div class="stat-value">${hasTolerance ? `${stats.total.withinThresholdPercent} %` : '–'}</div>
              <div class="stat-threshold">${escapeHtml(hitrateThreshold)}</div>
              ${hasTolerance
                ? `<p class="stat-explanation${showExplanation ? '' : ' sr-only'}" id="hitrate-explanation">${HITRATE_EXPLANATION}</p>`
                : ''}
            </div>
            <div class="stat-card">
              <div class="stat-label">Ø Abweichung</div>
              <div class="stat-value">${stats.total.averageDeviation} ${unit}</div>
            </div>
          </div>
        </div>

        <div class="stats-table-wrap">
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
        </div>

        <h2 class="shots-heading">Schläge</h2>
        <div class="shots-table-wrap">
          <table class="shots-table">
            <thead>
              <tr>
                <th>Ziel</th>
                <th>Ist</th>
                <th>Ergebnis</th>
                <th>Aktion</th>
              </tr>
            </thead>
            <tbody>
              ${shotRows}
            </tbody>
          </table>
        </div>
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
  el.querySelector('#undo-delete-shot')?.addEventListener('click', () => {
    onUndoDelete?.()
  })

  // Only one shot is edited at a time; the editor is its own row below the
  // data row, so the data row and its neighbours keep their height.
  let openEditorRow = null

  function closeEditor() {
    openEditorRow?.remove()
    openEditorRow = null
  }

  el.querySelectorAll('.shot-row').forEach((row) => {
    const shotId = row.dataset.shotId
    const shot = shots.find((s) => s.id === shotId)
    if (!shot) return

    const editButton = row.querySelector('[data-action="edit"]')
    const position = Number(row.dataset.shotIndex)

    editButton?.addEventListener('click', () => {
      closeEditor()

      const editorId = `shot-edit-${position}`
      const editRow = document.createElement('tr')
      editRow.className = 'shot-edit-row'
      editRow.innerHTML = `
        <td colspan="4" class="shot-edit-cell">
          <div class="shot-edit">
            <label class="sr-only" for="${editorId}">Ist-Distanz für Schlag ${position} in ${unit}</label>
            <div class="shot-edit-field">
              <input id="${editorId}" class="shot-edit-input" type="text" inputmode="decimal" autocomplete="off" value="${escapeHtml(shot.actualDistance)}" />
              <span class="shot-edit-unit" aria-hidden="true">${unit}</span>
            </div>
            <p class="shot-edit-error error" role="alert"></p>
            <div class="shot-edit-actions">
              <button type="button" class="btn btn-primary" data-action="save">Speichern</button>
              <button type="button" class="btn btn-secondary" data-action="cancel">Abbrechen</button>
              <button type="button" class="btn btn-danger" data-action="delete">Löschen</button>
            </div>
          </div>
        </td>
      `
      row.after(editRow)
      openEditorRow = editRow

      const input = editRow.querySelector('.shot-edit-input')
      const error = editRow.querySelector('.shot-edit-error')
      input.focus()
      input.select?.()

      input.addEventListener('input', () => {
        input.setAttribute('aria-invalid', 'false')
        error.textContent = ''
      })

      const save = () => {
        const entered = Number(String(input.value).trim().replace(',', '.'))
        if (!Number.isFinite(entered) || entered <= 0) {
          input.setAttribute('aria-invalid', 'true')
          error.textContent = 'Bitte eine Distanz größer als 0 eingeben.'
          input.focus()
          return
        }
        // The field shows the display unit; stored data keeps the shot's unit.
        const actualDistance = convert(entered, unit, shot.unit)
        closeEditor()
        editButton?.focus()
        onUpdateShot?.(shotId, { actualDistance })
      }

      editRow.querySelector('[data-action="save"]')?.addEventListener('click', save)
      input.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') {
          event.preventDefault()
          save()
        }
      })

      editRow.querySelector('[data-action="cancel"]')?.addEventListener('click', () => {
        closeEditor()
        editButton?.focus()
      })

      editRow.querySelector('[data-action="delete"]')?.addEventListener('click', () => {
        closeEditor()
        onDeleteShot?.(shotId)
      })
    })
  })

  return el
}
