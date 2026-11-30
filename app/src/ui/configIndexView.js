/**
 * Settings index: the group rows with their summaries, the unsaved-draft
 * marker and the build-stamp footer.
 */
import { displayValue } from '../logic/units.js'
import { getBuildStamp } from '../buildInfo.js'
import { escapeHtml } from './escapeHtml.js'
import { settingsHeader, wireBack } from './configDomHelpers.js'
import { sortClubs } from './configClubList.js'
import { thresholdSummary, unitLabel } from './configLabels.js'

function bagSummary(clubs, unit) {
  const sorted = sortClubs(clubs, unit)
  if (sorted.length === 0) return 'Noch keine'
  const min = displayValue(sorted[0].minDistance, sorted[0].unit, unit)
  const last = sorted[sorted.length - 1]
  const max = displayValue(last.maxDistance, last.unit, unit)
  return `${sorted.length} · ${min}–${max} ${unit}`
}

function indexRows({ clubs, settings, unsavedDrafts }) {
  const unit = settings?.unit ?? 'yd'
  return [
    {
      id: 'settings-row-clubs',
      screen: 'clubs',
      label: 'Schläger',
      summary: bagSummary(clubs, unit),
    },
    {
      id: 'settings-row-unit',
      screen: 'unit',
      label: 'Einheit und Schwelle',
      summary: `${unitLabel(unit)} · ${thresholdSummary(settings)}`,
    },
    {
      id: 'settings-row-voice',
      screen: 'voice',
      label: 'Spracheingabe',
      summary: settings?.voiceEnabled ? 'An' : 'Aus',
    },
    { id: 'settings-row-data', screen: 'data', label: 'Daten', summary: 'CSV-Export' },
    {
      id: 'settings-row-sync',
      screen: 'sync',
      label: 'Sync',
      // The summary keeps reporting the *stored* state; the draft only adds a
      // marker, so the index never looks saved while IndexedDB still says "Aus".
      summary: settings?.syncEnabled ? 'An' : 'Aus',
      unsaved: Boolean(unsavedDrafts.sync),
    },
  ]
}

function indexRowsHtml(rows) {
  return rows
    .map(
      (row) => `
        <button type="button" class="settings-row btn" id="${row.id}" data-screen="${row.screen}">
          <span class="settings-row-label">${row.label}</span>
          <span class="settings-row-summary">${escapeHtml(row.summary)}</span>
          ${row.unsaved ? '<span class="settings-row-unsaved">Ungespeicherte Änderung</span>' : ''}
          <span class="settings-row-chevron" aria-hidden="true">›</span>
        </button>
      `
    )
    .join('')
}

/** Renders the settings index with its group summaries and navigation rows. */
export function renderIndexView({ clubs, settings, unsavedDrafts = {}, onNavigate, onBack }) {
  const el = document.createElement('section')
  el.className = 'view config-view settings-index-view'

  el.innerHTML = `
    ${settingsHeader('Einstellungen')}
    <nav class="settings-index" aria-label="Einstellungen">
      ${indexRowsHtml(indexRows({ clubs, settings, unsavedDrafts }))}
    </nav>
    <p id="settings-footer" class="settings-footer"><span class="build-stamp" id="build-stamp">Build: ${escapeHtml(getBuildStamp())}</span></p>
  `

  el.querySelectorAll('.settings-row').forEach((btn) => {
    btn.addEventListener('click', () => onNavigate?.(btn.dataset.screen))
  })
  wireBack(el, onBack)
  return el
}
