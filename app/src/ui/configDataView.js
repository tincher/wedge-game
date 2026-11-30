/**
 * "Daten" settings screen: local CSV export and, when sync is configured, the
 * server-side CSV export.
 */
import { t } from '../i18n/index.js'
import { normalizeServerUrl } from '../sync/syncService.js'
import { settingsHeader, wireBack } from './configDomHelpers.js'

function isSyncConfigured(settings) {
  const serverUrl = settings?.serverUrl ?? ''
  return (
    Boolean(settings?.syncEnabled) &&
    Boolean(normalizeServerUrl(serverUrl)) &&
    (settings?.syncSecret ?? '').trim() !== ''
  )
}

function dataExportHtml({ syncConfigured }) {
  return `
    ${settingsHeader(t('config.data.title'))}
    <div class="settings-form">
      <button type="button" class="btn btn-secondary" id="export-all-csv">${t('config.data.exportAll')}</button>
      <p class="hint">${t('config.data.exportAllHint')}</p>
      ${syncConfigured ? `
        <button type="button" class="btn btn-secondary" id="export-server-csv">${t('config.data.exportServer')}</button>
        <p class="hint">${t('config.data.exportServerHint')}</p>
      ` : ''}
      <p id="export-all-notice" class="hint export-notice hidden" role="status" aria-live="polite"></p>
      ${syncConfigured ? '<p id="export-server-notice" class="hint export-notice hidden" role="status" aria-live="polite"></p>' : ''}
    </div>
  `
}

function exportErrorMessage(error) {
  return t('errors.export.failed', {
    message: error instanceof Error ? error.message : String(error),
  })
}

async function runLocalExport({ onExportAll, exportNotice }) {
  try {
    const result = await onExportAll?.()
    if (!result) return
    if (result.ok) {
      exportNotice.textContent = t('config.data.exported', {
        count: result.rowCount,
        file: result.fileName,
      })
    } else {
      exportNotice.textContent = t('config.data.noSessions')
    }
    exportNotice.classList.remove('hidden')
  } catch (error) {
    exportNotice.textContent = exportErrorMessage(error)
    exportNotice.classList.remove('hidden')
  }
}

async function runServerExport(ctx) {
  const { onExportServer, serverExportButton, serverExportNotice } = ctx
  serverExportButton.disabled = true
  serverExportNotice.textContent = t('config.data.serverLoading')
  serverExportNotice.classList.remove('hidden', 'error')
  try {
    const result = await onExportServer?.()
    serverExportNotice.textContent = result?.ok
      ? t('config.data.serverExported', { file: result.fileName })
      : t('config.data.serverNoFile')
  } catch (error) {
    serverExportNotice.textContent = exportErrorMessage(error)
    serverExportNotice.classList.add('error')
  } finally {
    serverExportButton.disabled = false
    serverExportNotice.classList.remove('hidden')
  }
}

/** Renders the data screen; the server export only exists once sync is configured. */
export function renderDataExportView({ settings, onExportAll, onExportServer, onBack }) {
  const el = document.createElement('section')
  el.className = 'view config-view data-view'
  const syncConfigured = isSyncConfigured(settings)
  el.innerHTML = dataExportHtml({ syncConfigured })

  const serverExportButton = el.querySelector('#export-server-csv')
  const ctx = {
    el,
    onExportAll,
    onExportServer,
    exportNotice: el.querySelector('#export-all-notice'),
    serverExportButton,
    serverExportNotice: el.querySelector('#export-server-notice'),
  }

  el.querySelector('#export-all-csv')?.addEventListener('click', () => runLocalExport(ctx))
  serverExportButton?.addEventListener('click', () => runServerExport(ctx))

  wireBack(el, onBack)
  return el
}
