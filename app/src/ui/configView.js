/**
 * Settings screen entry point. Dispatches to the per-screen renderers and
 * keeps the public helper surface importable from this original path.
 */
import { renderBagView } from './configBagView.js'
import { renderDataExportView } from './configDataView.js'
import { renderIndexView } from './configIndexView.js'
import { renderSyncSettingsView } from './configSyncView.js'
import { renderUnitThresholdView } from './configUnitView.js'
import { renderVoiceSettingsView } from './configVoiceView.js'

/** Renders the settings screen named by `props.screen` (default: index). */
export function renderConfigView(props) {
  const screen = props.screen ?? 'index'
  switch (screen) {
    case 'clubs':
      return renderBagView(props)
    case 'unit':
      return renderUnitThresholdView(props)
    case 'voice':
      return renderVoiceSettingsView(props)
    case 'data':
      return renderDataExportView(props)
    case 'sync':
      return renderSyncSettingsView(props)
    case 'index':
    default:
      return renderIndexView(props)
  }
}

export {
  getVoiceStatusText,
  getSyncTestResultText,
  getSyncStatusText,
  thresholdHintText,
  languageName,
  voiceModelStatusText,
} from './configLabels.js'
export {
  SYNC_FIELD_IDS,
  getStoredSyncValues,
  syncValuesDiffer,
  hasSyncDraft,
} from './configSyncDraft.js'
export { sortClubs } from './configClubList.js'
export { refreshSwitchStates, focusViewHeading, focusClubRow } from './configDomHelpers.js'
