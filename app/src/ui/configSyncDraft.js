/**
 * Sync draft state: the persisted sync values, the difference test against a
 * form/draft state, and the index-row query for an unsaved sync change.
 */

/**
 * Field ids of the sync group. Shared with `SETTING_FIELD_IDS` in `app.js` so
 * the draft store, the dirty derivation and the clear-on-save path name the
 * same fields.
 */
export const SYNC_FIELD_IDS = [
  'settings-sync-enabled',
  'settings-server',
  'settings-sync-secret',
  'settings-storage-mode',
  'settings-retention-days',
]

/** The persisted sync values, normalised to the defaults the view renders. */
export function getStoredSyncValues(settings) {
  return {
    syncEnabled: Boolean(settings?.syncEnabled),
    serverUrl: settings?.serverUrl ?? 'https://tincher.de',
    syncSecret: settings?.syncSecret ?? '',
    storageMode: settings?.storageMode ?? 'local-first',
    retentionDays: Number(settings?.retentionDays ?? 30),
  }
}

/**
 * Whether a form/draft state differs from what is stored.
 *
 * A render captures every field of the settings view - untouched ones too -
 * so "a draft exists" would be a false positive. Only an actual value
 * difference counts. The URL is compared trimmed (matching the submit path)
 * and the retention window numerically.
 */
export function syncValuesDiffer(stored, values) {
  // Normalise the baseline too: callers pass either raw settings or an
  // already-normalised object (the draft path), and a missing field must not
  // compare as NaN/undefined.
  const base = getStoredSyncValues(stored)
  const next = values ?? {}
  return (
    Boolean(next.syncEnabled) !== base.syncEnabled ||
    String(next.serverUrl ?? '').trim() !== String(base.serverUrl ?? '').trim() ||
    String(next.syncSecret ?? '') !== String(base.syncSecret ?? '') ||
    String(next.storageMode ?? '') !== String(base.storageMode ?? '') ||
    Number(next.retentionDays) !== Number(base.retentionDays)
  )
}

function draftFieldValue(fields, id, fallback) {
  const field = fields[id]
  if (!field) return fallback
  return field.checked !== undefined ? field.checked : field.value
}

/**
 * Whether the in-memory settings draft (`state.configDraft.fields`, keyed by
 * field id) holds an unsaved sync change. Used by the index row so it can keep
 * telling the stored truth and still flag the differing draft.
 */
export function hasSyncDraft(settings, draftFields) {
  const fields = draftFields ?? {}
  if (!SYNC_FIELD_IDS.some((id) => Object.prototype.hasOwnProperty.call(fields, id))) {
    return false
  }
  const stored = getStoredSyncValues(settings)
  return syncValuesDiffer(stored, {
    syncEnabled: draftFieldValue(fields, 'settings-sync-enabled', stored.syncEnabled),
    serverUrl: draftFieldValue(fields, 'settings-server', stored.serverUrl),
    syncSecret: draftFieldValue(fields, 'settings-sync-secret', stored.syncSecret),
    storageMode: draftFieldValue(fields, 'settings-storage-mode', stored.storageMode),
    retentionDays: draftFieldValue(fields, 'settings-retention-days', stored.retentionDays),
  })
}
