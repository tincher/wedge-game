/**
 * Settings index: the group rows with their summaries, the unsaved-draft
 * marker and the build-stamp footer.
 */
import { t } from '../i18n/index.js'
import { displayValue } from '../logic/units.js'
import { getBuildStamp } from '../buildInfo.js'
import { escapeHtml } from './escapeHtml.js'
import { settingsHeader, wireBack } from './configDomHelpers.js'
import { sortClubs } from './configClubList.js'
import { languageName, thresholdSummary, unitLabel } from './configLabels.js'

function bagSummary(clubs, unit) {
  const sorted = sortClubs(clubs, unit)
  if (sorted.length === 0) return t('config.index.noClubsYet')
  const min = displayValue(sorted[0].minDistance, sorted[0].unit, unit)
  const last = sorted[sorted.length - 1]
  const max = displayValue(last.maxDistance, last.unit, unit)
  return `${sorted.length} · ${min}–${max} ${unit}`
}

function indexRows({ clubs, settings, unsavedDrafts }) {
  const unit = settings?.unit ?? 'yd'
  const unitSummary = `${unitLabel(unit)} · ${thresholdSummary(settings)} · ${languageName()}`
  return [
    {
      id: 'settings-row-clubs',
      screen: 'clubs',
      label: t('config.index.clubs'),
      summary: bagSummary(clubs, unit),
    },
    {
      id: 'settings-row-unit',
      screen: 'unit',
      label: t('config.index.unit'),
      summary: unitSummary,
    },
    {
      id: 'settings-row-voice',
      screen: 'voice',
      label: t('config.index.voice'),
      summary: settings?.voiceEnabled ? t('config.index.on') : t('config.index.off'),
    },
    {
      id: 'settings-row-data',
      screen: 'data',
      label: t('config.index.data'),
      summary: t('config.index.dataSummary'),
    },
    {
      id: 'settings-row-sync',
      screen: 'sync',
      label: t('config.index.sync'),
      // The summary keeps reporting the *stored* state; the draft only adds a
      // marker, so the index never looks saved while IndexedDB still says "Aus".
      summary: settings?.syncEnabled ? t('config.index.on') : t('config.index.off'),
      unsaved: Boolean(unsavedDrafts.sync),
    },
  ]
}

function indexRowsHtml(rows) {
  return rows
    .map(
      (row) => `
        <button type="button" class="settings-row btn" id="${row.id}" data-screen="${row.screen}">
          <span class="settings-row-text">
            <span class="settings-row-label">${row.label}</span>
            <span class="settings-row-summary">${escapeHtml(row.summary)}</span>
            ${row.unsaved ? `<span class="settings-row-unsaved">${t('config.index.unsavedRow')}</span>` : ''}
          </span>
          <span class="settings-row-chevron" aria-hidden="true">›</span>
        </button>
      `
    )
    .join('')
}

const GITHUB_URL = 'https://github.com/tincher/wedge-game'

/** Renders the settings index with its group summaries and navigation rows. */
export function renderIndexView({ clubs, settings, unsavedDrafts = {}, onNavigate, onBack, onOpenPrivacy }) {
  const el = document.createElement('section')
  el.className = 'view config-view settings-index-view'

  el.innerHTML = `
    ${settingsHeader(t('config.index.title'))}
    <nav class="settings-index" aria-label="${t('config.index.navAria')}">
      ${indexRowsHtml(indexRows({ clubs, settings, unsavedDrafts }))}
    </nav>
    <p id="settings-footer" class="settings-footer"><span class="build-stamp" id="build-stamp">Build: ${escapeHtml(getBuildStamp())}</span><span class="footer-sep" aria-hidden="true"> · </span><button type="button" class="privacy-link" id="open-privacy">${escapeHtml(t('privacy.link'))}</button><span class="footer-sep" aria-hidden="true"> · </span><a class="github-link" id="open-github" href="${GITHUB_URL}" target="_blank" rel="noopener noreferrer" aria-label="${escapeHtml(t('config.index.githubAriaLabel'))}">${escapeHtml(t('config.index.githubLink'))}</a></p>
  `

  el.querySelectorAll('.settings-row').forEach((btn) => {
    btn.addEventListener('click', () => onNavigate?.(btn.dataset.screen))
  })
  el.querySelector('#open-privacy')?.addEventListener('click', () => onOpenPrivacy?.())
  wireBack(el, onBack)
  return el
}
