/**
 * "Spracheingabe" settings screen: the voice switch, the model status line and
 * the downloadable model list (explicit downloads only, never implicit).
 */
import { t } from '../i18n/index.js'
import { VOICE_STATES, getVoiceModels } from '../voice/voiceStates.js'
import { getVoiceStatusText, voiceModelStatusText } from './configLabels.js'
import { settingsHeader, wireBack } from './configDomHelpers.js'

function modelRowHtml(model, { loaded, progress }) {
  const downloading = typeof progress === 'number'
  const status = voiceModelStatusText(model, {
    loaded,
    progress: downloading ? progress : null,
  })
  const action = downloading
    ? `<progress class="voice-model-progress" max="100" value="${Math.round(progress * 100)}"></progress>`
    : loaded
      ? `<button type="button" class="btn btn-secondary" data-voice-action="delete" data-key="${model.key}">${t('common.delete')}</button>`
      : `<button type="button" class="btn btn-secondary" data-voice-action="download" data-key="${model.key}">${t('config.voice.download')}</button>`
  return `
    <li class="voice-model-row" data-voice-model="${model.key}">
      <div class="voice-model-info">
        <span class="voice-model-name">${t(`languages.${model.lang}`)} <span class="voice-model-code">${model.lang}</span></span>
        <span class="voice-model-status${downloading ? ' is-loading' : ''}" data-voice-status="${model.key}">${status}</span>
      </div>
      ${action}
    </li>
  `
}

function voiceSettingsHtml(settings, voiceStatus, voiceDownloads) {
  const loadedKeys = Array.isArray(settings?.voiceModels) ? settings.voiceModels : []
  const modelRows = getVoiceModels()
    .map((model) =>
      modelRowHtml(model, {
        loaded: loadedKeys.includes(model.key),
        progress: voiceDownloads?.[model.key],
      })
    )
    .join('')

  return `
    ${settingsHeader(t('config.voice.title'))}
    <div class="settings-form" id="voice-form">
      <label class="toggle-row" for="settings-voice-enabled">
        <span>${t('config.voice.enabled')}</span>
        <input id="settings-voice-enabled" type="checkbox" role="switch" aria-checked="${settings?.voiceEnabled ? 'true' : 'false'}" ${settings?.voiceEnabled ? 'checked' : ''}>
      </label>
      <p class="hint">${t('config.voice.hint')}</p>
      <p id="voice-status" class="voice-status ${voiceStatus?.state === VOICE_STATES.ERROR ? 'error' : ''}">${getVoiceStatusText(voiceStatus, settings)}</p>
      <h2 class="voice-models-title">${t('config.voice.models')}</h2>
      <p class="hint">${t('config.voice.modelsHint')}</p>
      <ul class="voice-model-list">
        ${modelRows}
      </ul>
      <p class="saved-feedback" id="voice-saved" role="status" aria-live="polite"></p>
    </div>
  `
}

/** Renders the voice screen and persists the switch on every change. */
export function renderVoiceSettingsView({
  settings,
  voiceStatus,
  voiceDownloads = {},
  onToggleVoiceEnabled,
  onDownloadVoiceModel,
  onDeleteVoiceModel,
  onBack,
}) {
  const el = document.createElement('section')
  el.className = 'view config-view voice-view'
  el.innerHTML = voiceSettingsHtml(settings, voiceStatus, voiceDownloads)

  const toggle = el.querySelector('#settings-voice-enabled')
  const savedEl = el.querySelector('#voice-saved')
  // A toggle is a discrete change: save immediately (no debounce) so a session
  // started right afterwards already sees the new voiceEnabled state.
  toggle.addEventListener('change', () => {
    // Keep the ARIA state in sync with the native checkbox state; the visual
    // switch stays the platform checkbox (role=switch makes the intent clear).
    toggle.setAttribute('aria-checked', String(toggle.checked))
    savedEl.textContent = ''
    Promise.resolve(onToggleVoiceEnabled?.(toggle.checked))
      .then(() => {
        if (el.isConnected) savedEl.textContent = t('common.saved')
      })
      .catch(() => {})
  })

  el.querySelectorAll('[data-voice-action]').forEach((button) => {
    button.addEventListener('click', () => {
      const key = button.dataset.key
      if (button.dataset.voiceAction === 'download') onDownloadVoiceModel?.(key)
      else onDeleteVoiceModel?.(key)
    })
  })

  wireBack(el, onBack)
  return el
}
