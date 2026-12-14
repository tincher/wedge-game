/**
 * sessionStorage mirror for settings drafts (navigation safety).
 *
 * A full page reload never runs `render()`, so the in-memory capture in
 * `configDraft.js` cannot help there. This module owns the persisted copy for
 * every settings sub-screen: save on input, restore when a view is built,
 * clear after a successful save or when the settings area is left.
 *
 * Storage layout – one entry per scope, keyed by field id so the order of
 * fields does not matter:
 *
 *   wedge.draft.<scope>        -> { "<field-id>": "<value>" | <checked boolean> }
 *   wedge.draft.<scope>.focus  -> { id, selectionStart?, selectionEnd?, selectionDirection? }
 *
 * SECURITY RULE: the sync secret, the account session token and the sign-in
 * code are credentials and are NEVER persisted – not even in per-tab
 * sessionStorage. `#settings-sync-secret`, `#settings-auth-token` and
 * `#settings-auth-code` are excluded by field id in `SECRET_FIELD_IDS`; that
 * rule travels with this module when the sync settings move to their own
 * screen. Removing the entry leaks the credential.
 */
export const DRAFT_KEY_PREFIX = 'wedge.draft.'

const SECRET_FIELD_IDS = new Set([
  'settings-sync-secret',
  'settings-auth-token',
  'settings-auth-code',
])
const DRAFT_DEBOUNCE_MS = 200
const FIELD_SELECTOR = 'input, select, textarea'

function isSecretField(id) {
  return SECRET_FIELD_IDS.has(id)
}

function resolveStorage(storage) {
  if (storage !== undefined) return storage
  try {
    return globalThis.sessionStorage ?? null
  } catch {
    // Storage can be unavailable (sandboxed frame, blocked cookies).
    return null
  }
}

function valuesKey(scope) {
  return `${DRAFT_KEY_PREFIX}${scope}`
}

function focusKey(scope) {
  return `${DRAFT_KEY_PREFIX}${scope}.focus`
}

/** Parses a stored JSON object; malformed data, arrays and primitives are null. */
function parsePayload(raw) {
  let parsed
  try {
    parsed = JSON.parse(raw ?? 'null')
  } catch {
    return null
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null
  return parsed
}

function readPayload(store, key) {
  try {
    return parsePayload(store.getItem(key))
  } catch {
    return null
  }
}

function collectFieldValues(root) {
  const values = {}
  for (const field of root?.querySelectorAll?.(FIELD_SELECTOR) ?? []) {
    if (!field.id || isSecretField(field.id)) continue
    values[field.id] =
      field.type === 'checkbox' || field.type === 'radio' ? Boolean(field.checked) : field.value
  }
  return values
}

function captureFocus(root) {
  const doc = root?.ownerDocument
  const active = doc?.activeElement
  if (!active || active === doc?.body || !active.id) return null
  if (isSecretField(active.id) || !root.contains(active)) return null

  const focus = { id: active.id }
  try {
    if (typeof active.selectionStart === 'number') {
      focus.selectionStart = active.selectionStart
      focus.selectionEnd = active.selectionEnd
      focus.selectionDirection = active.selectionDirection
    }
  } catch {
    // No selection support – restore the focus without a caret.
  }
  return focus
}

/**
 * The settings live on several sub-screens, but every screen shares one scope
 * and a save only sees the fields it currently renders. The fresh values are
 * merged into the id-keyed payload so a draft typed on another screen
 * survives; `clearDraftFields` removes entries after a successful save and
 * `clearDraft` drops the whole mirror when the settings area is left.
 */
function mergeStoredValues(store, scope, values) {
  const existing = readPayload(store, valuesKey(scope))
  return existing ? { ...existing, ...values } : values
}

function writeDraft(store, scope, payload, focus) {
  try {
    store.setItem(valuesKey(scope), JSON.stringify(payload))
    if (focus) {
      store.setItem(focusKey(scope), JSON.stringify(focus))
    } else {
      store.removeItem(focusKey(scope))
    }
  } catch {
    // Quota/private mode: the in-memory draft still protects the render path.
  }
}

/**
 * Persists the current field values of `root`, keyed by field id, plus the
 * focused field. Best-effort: a full or blocked storage never breaks typing.
 *
 * @param {string} scope storage scope, e.g. 'settings'
 * @param {ParentNode} root container holding the view's fields
 * @param {Storage | null} [storage] overrides sessionStorage (tests)
 */
export function saveDraft(scope, root, storage) {
  const store = resolveStorage(storage)
  if (!store) return
  writeDraft(
    store,
    scope,
    mergeStoredValues(store, scope, collectFieldValues(root)),
    captureFocus(root)
  )
}

function indexById(root) {
  const byId = new Map()
  for (const el of root.querySelectorAll?.('[id]') ?? []) {
    byId.set(el.id, el)
  }
  return byId
}

/** Applies stored field values to the elements of a fresh view; secrets stay out. */
function applyStoredValues(byId, values) {
  for (const [id, value] of Object.entries(values)) {
    if (isSecretField(id)) continue
    const el = byId.get(id)
    if (!el) continue
    if (typeof value === 'boolean') {
      el.checked = value
    } else if (typeof value === 'string' && el.value !== value) {
      el.value = value
    }
  }
}

/** Focuses the field that had the caret and restores its selection, best-effort. */
function focusRestoredTarget(store, scope, byId) {
  const focus = readPayload(store, focusKey(scope))
  const target = focus && typeof focus.id === 'string' ? byId.get(focus.id) : null
  if (!target || target.disabled) return

  try {
    // preventScroll keeps the view where the user was reading; a rebuild can
    // otherwise jump the settings page back to the top on a phone.
    target.focus({ preventScroll: true })
  } catch {
    target.focus()
  }
  if (typeof focus.selectionStart !== 'number') return
  try {
    target.setSelectionRange(focus.selectionStart, focus.selectionEnd, focus.selectionDirection)
  } catch {
    // Inputs without selection support (type=number) are fine without a caret.
  }
}

/**
 * Re-applies a persisted draft to a freshly built view and focuses the field
 * that had the caret. Unrelated fields (and the secret) are ignored.
 *
 * @param {string} scope storage scope, e.g. 'settings'
 * @param {ParentNode} root container holding the freshly built view
 * @param {Storage | null} [storage] overrides sessionStorage (tests)
 * @returns {boolean} whether a draft was restored
 */
export function restoreDraft(scope, root, storage) {
  const store = resolveStorage(storage)
  if (!store || !root) return false

  const values = readPayload(store, valuesKey(scope))
  if (!values) return false

  const ids = Object.keys(values)
  const byId = indexById(root)
  applyStoredValues(byId, values)
  focusRestoredTarget(store, scope, byId)
  return ids.length > 0
}

/**
 * Reads the persisted values (secret excluded) or returns null.
 *
 * After a reload the app starts on the setup view, so the first settings screen
 * that gets built (the index) has none of the draft's fields. Seeding the
 * payload into the app's in-memory draft store keeps every sub-screen
 * restoring its own share, without each rebuild overwriting newer input with
 * an older mirror.
 *
 * @param {string} scope storage scope, e.g. 'settings'
 * @param {Storage | null} [storage] overrides sessionStorage (tests)
 * @returns {Record<string, string | boolean> | null}
 */
export function readDraft(scope, storage) {
  const store = resolveStorage(storage)
  if (!store) return null

  const parsed = readPayload(store, valuesKey(scope))
  if (!parsed) return null

  const values = {}
  for (const [id, value] of Object.entries(parsed)) {
    if (isSecretField(id)) continue
    if (typeof value === 'string' || typeof value === 'boolean') values[id] = value
  }
  return Object.keys(values).length > 0 ? values : null
}

/**
 * Drops the persisted draft (values and focus).
 *
 * @param {string} scope storage scope, e.g. 'settings'
 * @param {Storage | null} [storage] overrides sessionStorage (tests)
 */
export function clearDraft(scope, storage) {
  const store = resolveStorage(storage)
  if (!store) return
  try {
    store.removeItem(valuesKey(scope))
    store.removeItem(focusKey(scope))
  } catch {
    // Nothing to clear when storage is unavailable.
  }
}

function removeFieldIds(values, ids) {
  let removed = false
  for (const id of ids) {
    if (Object.prototype.hasOwnProperty.call(values, id)) {
      delete values[id]
      removed = true
    }
  }
  return removed
}

function writeClearedDraft(store, scope, values) {
  if (Object.keys(values).length === 0) {
    store.removeItem(valuesKey(scope))
    store.removeItem(focusKey(scope))
  } else {
    store.setItem(valuesKey(scope), JSON.stringify(values))
  }
}

/**
 * Removes single fields from the persisted draft after they were saved.
 *
 * Autosave and the explicit per-group save each persist only their own fields;
 * the rest of the mirror (a draft from another sub-screen) must survive. The
 * secret is never part of the payload, so it can never be named here either.
 * When the last entry goes, the whole key is removed so a reload sees no draft.
 *
 * @param {string} scope storage scope, e.g. 'settings'
 * @param {string[]} fieldIds field ids that were successfully saved
 * @param {Storage | null} [storage] overrides sessionStorage (tests)
 */
export function clearDraftFields(scope, fieldIds, storage) {
  const store = resolveStorage(storage)
  if (!store) return
  const ids = new Set((fieldIds ?? []).filter((id) => id && !isSecretField(id)))
  if (ids.size === 0) return

  try {
    const values = readPayload(store, valuesKey(scope))
    if (!values) return
    if (!removeFieldIds(values, ids)) return
    writeClearedDraft(store, scope, values)
  } catch {
    // Malformed or unavailable storage: the in-memory store remains the net.
  }
}

function attachDraftListeners(root, { schedule, flush, onVisibilityChange }) {
  root.addEventListener('input', schedule)
  // Selects and checkboxes are reliable through `change` on older iOS Safari.
  root.addEventListener('change', schedule)
  const win = root.ownerDocument?.defaultView
  win?.addEventListener('pagehide', flush)
  root.ownerDocument?.addEventListener('visibilitychange', onVisibilityChange)

  return () => {
    root.removeEventListener('input', schedule)
    root.removeEventListener('change', schedule)
    win?.removeEventListener('pagehide', flush)
    root.ownerDocument?.removeEventListener('visibilitychange', onVisibilityChange)
  }
}

/**
 * Debounced `saveDraft` for live edits. Listens on `root` (the app container,
 * which survives renders) so one listener covers the view and all its rebuilds.
 * `isActive` keeps other views (session input, stats) from writing drafts.
 * A hidden page / pagehide flushes immediately: iOS may suspend the app without
 * another input event.
 *
 * @param {string} scope storage scope, e.g. 'settings'
 * @param {ParentNode} root app container
 * @param {{isActive?: () => boolean, storage?: Storage | null, debounceMs?: number}} [options]
 * @returns {{flush: () => void, cancel: () => void, detach: () => void}}
 */
export function persistDraftOnInput(scope, root, options = {}) {
  const { isActive = () => true, storage, debounceMs = DRAFT_DEBOUNCE_MS } = options
  let timer = null

  const cancel = () => {
    if (timer) clearTimeout(timer)
    timer = null
  }
  const flush = () => {
    cancel()
    if (isActive()) saveDraft(scope, root, storage)
  }
  const schedule = () => {
    if (!isActive()) return
    if (timer) clearTimeout(timer)
    timer = setTimeout(flush, debounceMs)
  }
  const onVisibilityChange = () => {
    if (root.ownerDocument?.visibilityState === 'hidden') flush()
  }

  const detachListeners = attachDraftListeners(root, { schedule, flush, onVisibilityChange })
  return {
    flush,
    cancel,
    detach() {
      cancel()
      detachListeners()
    },
  }
}
