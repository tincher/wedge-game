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

const IDENTITY_DATE = new Intl.DateTimeFormat('de-DE', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
})
const IDENTITY_DATE_LABEL = new Intl.DateTimeFormat('de-DE', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
})

// The separator is decorative; the non-breaking space keeps the dot on the
// previous line when the identity line wraps.
const IDENTITY_SEPARATOR =
  '<span class="summary-identity-sep" aria-hidden="true">\u00A0·</span> '

/**
 * Local, compact date for the summary's identity line: "Sa, 28. Nov".
 *
 * `formatToParts` strips the trailing periods de-DE puts on abbreviated
 * weekdays and months. The full-word form is the accessible label of the same
 * date, so screenreaders never hear the abbreviations twice.
 */
function identityDate(isoString) {
  if (!isoString) return null
  const date = new Date(isoString)
  if (Number.isNaN(date.getTime())) return null

  const parts = IDENTITY_DATE.formatToParts(date)
  const value = (type) => parts.find((part) => part.type === type)?.value ?? ''
  const weekday = value('weekday').replace(/\.$/, '')
  const day = value('day')
  const month = value('month').replace(/\.$/, '')
  if (!weekday || !day || !month) return null

  return {
    visible: `${weekday}, ${day}. ${month}`,
    label: IDENTITY_DATE_LABEL.format(date),
  }
}

/**
 * Duration in whole minutes, or `null` when the stored timestamps cannot
 * honestly provide one. A session without an end is not a zero-minute session.
 */
function identityDuration(session) {
  const startedAt = session?.startedAt
  const endedAt = session?.endedAt
  if (!startedAt || !endedAt) return null

  const started = new Date(startedAt).getTime()
  const ended = new Date(endedAt).getTime()
  if (!Number.isFinite(started) || !Number.isFinite(ended) || ended < started) return null

  const elapsed = ended - started
  if (elapsed < 60000) return { visible: 'unter 1 min', label: 'unter 1 Minute' }
  const minutes = Math.round(elapsed / 60000)
  return { visible: `${minutes} min`, label: `${minutes} Minuten` }
}

/**
 * The line that names the session: club · date · duration.
 *
 * `html` is the visible line; `label` is its full-word version for the group's
 * `aria-label`. Every part is derived from the stored session – nothing is
 * estimated, and missing data simply removes its segment.
 */
export function sessionIdentity(session) {
  const clubName = String(session?.clubName ?? '').trim() || 'Unbekannter Schläger'
  const date = identityDate(session?.startedAt)
  const duration = identityDuration(session)

  const segments = [`<span class="summary-identity-club">${escapeHtml(clubName)}</span>`]
  const labelParts = [clubName]

  if (date) {
    segments.push(
      `<time class="summary-identity-date" datetime="${escapeHtml(session.startedAt)}">${escapeHtml(date.visible)}</time>`
    )
    labelParts.push(date.label)
  }

  if (duration) {
    segments.push(
      `<span class="summary-identity-duration">${escapeHtml(duration.visible)}</span>`
    )
    labelParts.push(duration.label)
  }

  return {
    html: `<span aria-hidden="true">${segments.join(IDENTITY_SEPARATOR)}</span>`,
    label: labelParts.join(', '),
  }
}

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

  const identity = sessionIdentity(session)

  el.innerHTML = `
    ${renderViewHeader({ title: 'Session-Zusammenfassung', backId: 'stats-back' })}

    <p class="summary-identity" id="summary-identity" role="group" aria-label="${escapeHtml(identity.label)}">${identity.html}</p>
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
  // The shared header stays untouched; the summary only adds its own
  // description, so the focused heading names the session it belongs to.
  el.querySelector('.view-header h1')?.setAttribute('aria-describedby', 'summary-identity')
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
