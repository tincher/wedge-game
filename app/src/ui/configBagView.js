/**
 * "Schläger" screen: the club list, the add/edit form, the delete confirmation
 * and the undo snackbar.
 */
import { t } from '../i18n/index.js'
import { displayValue } from '../logic/units.js'
import { escapeHtml } from './escapeHtml.js'
import { formatClubRange, sortClubs } from './configClubList.js'
import { settingsHeader, wireBack } from './configDomHelpers.js'

function deleteConfirmMessage(name) {
  return t('config.bag.confirmText', { name })
}

function emptyBagHtml() {
  return `
    <div class="bag-empty">
      <p class="bag-empty-title">${t('config.bag.emptyTitle')}</p>
      <p class="hint">${t('config.bag.emptyHint')}</p>
      <button type="button" class="btn btn-primary" id="empty-add-club">${t('config.bag.add')}</button>
    </div>
  `
}

function clubListItemHtml(club, { unit, editingId, isEdit }) {
  const editing = editingId === club.id && isEdit
  return `
    <li data-id="${club.id}" class="${editing ? 'editing' : ''}">
      <button type="button" class="club-row-main btn" data-id="${club.id}">
        <span class="club-row-name">${escapeHtml(club.name)}</span>
        <span class="club-row-chevron" aria-hidden="true">›</span>
      </button>
      <span class="club-row-range">${formatClubRange(club, unit)}</span>
      <button type="button" class="club-row-delete btn btn-secondary" data-id="${club.id}" aria-label="${t('config.bag.deleteAria', { name: escapeHtml(club.name) })}">${t('common.delete')}</button>
    </li>
  `
}

function clubListHtml(sorted, { unit, editingId, isEdit }) {
  if (sorted.length === 0) return emptyBagHtml()
  return `
    <ul class="club-list">
      ${sorted.map((club) => clubListItemHtml(club, { unit, editingId, isEdit })).join('')}
    </ul>
  `
}

function clubFormHtml({ isEdit, editingClub, formOpen, unit }) {
  const formTitle =
    isEdit && editingClub
      ? t('config.bag.formEdit', { name: escapeHtml(editingClub.name) })
      : t('config.bag.formAdd')
  const saveLabel = isEdit ? t('config.bag.saveEdit') : t('config.bag.saveAdd')
  return `
    <form class="club-form ${formOpen ? '' : 'hidden'}" id="club-form" novalidate>
      <h2 class="club-form-title" id="club-form-title">${formTitle}</h2>
      <input type="hidden" id="club-id" value="${isEdit && editingClub ? editingClub.id : ''}">
      <label for="club-name">${t('config.bag.name')}</label>
      <input id="club-name" type="text" required placeholder="${t('config.bag.namePlaceholder')}" autocomplete="off" maxlength="40" enterkeyhint="done" aria-describedby="club-error">

      <div class="range-row">
        <div>
          <label for="club-min">${t('config.bag.minDistance')}</label>
          <input id="club-min" type="number" inputmode="numeric" min="1" required>
        </div>
        <div>
          <label for="club-max">${t('config.bag.maxDistance')}</label>
          <input id="club-max" type="number" inputmode="numeric" min="1" required>
        </div>
        <span class="unit-label">${unit}</span>
      </div>

      <p class="error hidden" id="club-error">${t('errors.form.clubRange')}</p>
      <div class="club-form-actions stacked">
        <button type="button" class="btn btn-secondary" id="cancel-club">${t('common.cancel')}</button>
        <button type="submit" class="btn btn-primary" id="save-club">${saveLabel}</button>
      </div>
    </form>
  `
}

function deleteConfirmHtml(confirmClub) {
  return `
    <div class="delete-confirm ${confirmClub ? '' : 'hidden'}" id="delete-confirm" role="alertdialog" aria-labelledby="delete-confirm-title" aria-describedby="delete-confirm-text">
      <h2 id="delete-confirm-title">${t('config.bag.confirmTitle')}</h2>
      <p id="delete-confirm-text">${deleteConfirmMessage(confirmClub ? escapeHtml(confirmClub.name) : '')}</p>
      <div class="club-form-actions">
        <button type="button" class="btn btn-secondary" id="cancel-delete">${t('common.cancel')}</button>
        <button type="button" class="btn btn-danger" id="confirm-delete">${t('common.delete')}</button>
      </div>
    </div>
  `
}

function undoSnackbarHtml(undoClub) {
  if (!undoClub) return ''
  return `
    <div class="undo-snackbar" role="status" aria-live="polite">
      <span>${t('config.bag.deleted', { name: escapeHtml(undoClub.name) })}</span>
      <button type="button" class="btn btn-secondary" id="undo-delete">${t('common.undo')}</button>
    </div>
  `
}

function deriveBagState({ clubs, unit, bagUi }) {
  const isEdit = bagUi.form === 'edit'
  return {
    sorted: sortClubs(clubs, unit),
    editingClub: clubs.find((c) => c.id === bagUi.editingId) ?? null,
    confirmClub: clubs.find((c) => c.id === bagUi.confirmDeleteId) ?? null,
    formOpen: bagUi.form === 'add' || isEdit,
    isEdit,
  }
}

function bagHtml({ sorted, unit, bagUi, editingClub, confirmClub, undoClub, isEdit, formOpen }) {
  // The empty state owns its single primary CTA; the header only carries the
  // add action once a club exists (never two identical add actions at once).
  const headerAction =
    sorted.length > 0
      ? `<button type="button" class="btn btn-secondary" id="add-club">${t('config.bag.add')}</button>`
      : undefined
  return `
    ${settingsHeader(t('config.bag.title'), headerAction)}
    ${clubListHtml(sorted, { unit, editingId: bagUi.editingId, isEdit })}
    ${clubFormHtml({ isEdit, editingClub, formOpen, unit })}
    ${deleteConfirmHtml(confirmClub)}
    ${undoSnackbarHtml(undoClub)}
  `
}

function createBagContext({ el, clubs, unit, bagUi, callbacks }) {
  return {
    el,
    clubs,
    unit,
    bagUi,
    ...callbacks,
    refs: {
      clubForm: el.querySelector('#club-form'),
      clubIdInput: el.querySelector('#club-id'),
      clubNameInput: el.querySelector('#club-name'),
      clubMinInput: el.querySelector('#club-min'),
      clubMaxInput: el.querySelector('#club-max'),
      clubError: el.querySelector('#club-error'),
      clubFormTitle: el.querySelector('#club-form-title'),
      clubSaveButton: el.querySelector('#save-club'),
      deleteConfirm: el.querySelector('#delete-confirm'),
      deleteConfirmText: el.querySelector('#delete-confirm-text'),
    },
  }
}

function setBagUi(ctx, nextBagUi) {
  ctx.bagUi = nextBagUi
  ctx.onBagUiChange?.(ctx.bagUi)
}

function publishDraft(ctx) {
  const { clubNameInput, clubMinInput, clubMaxInput } = ctx.refs
  ctx.onClubDraftChange?.({
    name: clubNameInput.value,
    min: clubMinInput.value,
    max: clubMaxInput.value,
  })
}

function showClubError(ctx, message, focusEl) {
  const { clubError, clubNameInput, clubMinInput, clubMaxInput } = ctx.refs
  clubError.textContent = message
  clubError.classList.remove('hidden')
  clubNameInput.setAttribute('aria-invalid', String(focusEl === clubNameInput))
  clubMinInput.setAttribute(
    'aria-invalid',
    String(focusEl === clubMinInput || focusEl === clubMaxInput)
  )
  clubMaxInput.setAttribute('aria-invalid', String(focusEl === clubMaxInput))
  focusEl?.focus({ preventScroll: true })
}

function clearClubError(ctx) {
  const { clubError, clubNameInput, clubMinInput, clubMaxInput } = ctx.refs
  clubError.classList.add('hidden')
  clubNameInput.removeAttribute('aria-invalid')
  clubMinInput.removeAttribute('aria-invalid')
  clubMaxInput.removeAttribute('aria-invalid')
}

function highlightRow(ctx, id) {
  ctx.el.querySelectorAll('.club-list li').forEach((li) => {
    li.classList.toggle('editing', li.dataset.id === id)
  })
}

function openAdd(ctx) {
  const refs = ctx.refs
  setBagUi(ctx, { form: 'add', editingId: null, confirmDeleteId: null })
  // Delete and edit are mutually exclusive modes: a destructive
  // confirmation must have exactly one subject.
  refs.deleteConfirm.classList.add('hidden')
  refs.clubForm.classList.remove('hidden')
  refs.clubFormTitle.textContent = t('config.bag.formAdd')
  refs.clubSaveButton.textContent = t('config.bag.saveAdd')
  refs.clubIdInput.value = ''
  refs.clubNameInput.value = ''
  refs.clubMinInput.value = ''
  refs.clubMaxInput.value = ''
  clearClubError(ctx)
  highlightRow(ctx, null)
  publishDraft(ctx)
  refs.clubForm.scrollIntoView?.({ block: 'nearest' })
  refs.clubNameInput.focus({ preventScroll: true })
}

function openEdit(ctx, id) {
  const club = ctx.clubs.find((c) => c.id === id)
  if (!club) return
  const refs = ctx.refs
  setBagUi(ctx, { form: 'edit', editingId: id, confirmDeleteId: null })
  refs.deleteConfirm.classList.add('hidden')
  refs.clubForm.classList.remove('hidden')
  refs.clubFormTitle.textContent = t('config.bag.formEdit', { name: club.name })
  refs.clubSaveButton.textContent = t('config.bag.saveEdit')
  refs.clubIdInput.value = club.id
  refs.clubNameInput.value = club.name
  refs.clubMinInput.value = displayValue(club.minDistance, club.unit, ctx.unit)
  refs.clubMaxInput.value = displayValue(club.maxDistance, club.unit, ctx.unit)
  clearClubError(ctx)
  highlightRow(ctx, id)
  publishDraft(ctx)
  const row = ctx.el.querySelector(`.club-list li[data-id="${id}"]`)
  row?.scrollIntoView?.({ block: 'nearest' })
  refs.clubForm.scrollIntoView?.({ block: 'nearest' })
  refs.clubNameInput.focus({ preventScroll: true })
}

function closeForm(ctx) {
  setBagUi(ctx, { ...ctx.bagUi, form: 'closed', editingId: null })
  ctx.refs.clubForm.classList.add('hidden')
  highlightRow(ctx, null)
  clearClubError(ctx)
}

function askDelete(ctx, id) {
  const club = ctx.clubs.find((c) => c.id === id)
  if (!club) return
  const refs = ctx.refs
  // Opening the confirmation closes an open edit (and its row highlight), so
  // the user never sees two club names in two interactive modes at once.
  setBagUi(ctx, { form: 'closed', editingId: null, confirmDeleteId: id })
  refs.clubForm.classList.add('hidden')
  highlightRow(ctx, null)
  clearClubError(ctx)
  refs.deleteConfirmText.textContent = deleteConfirmMessage(club.name)
  refs.deleteConfirm.classList.remove('hidden')
  refs.deleteConfirm.scrollIntoView?.({ block: 'nearest' })
  ctx.el.querySelector('#cancel-delete')?.focus({ preventScroll: true })
}

function cancelDelete(ctx, { restoreFocus = true } = {}) {
  const cancelledId = ctx.bagUi.confirmDeleteId
  setBagUi(ctx, { ...ctx.bagUi, confirmDeleteId: null })
  ctx.refs.deleteConfirm.classList.add('hidden')
  if (restoreFocus && cancelledId) {
    ctx.el
      .querySelector(`.club-list li[data-id="${cancelledId}"] .club-row-delete`)
      ?.focus({ preventScroll: true })
  }
}

/**
 * Escape means Cancel: the dialog closes, nothing is deleted, and the focus
 * returns to the row's delete button (the confirmation gets the focus when
 * it opens, so the keydown lands inside the view).
 */
function handleEscape(ctx, event) {
  if (event.key !== 'Escape' || ctx.refs.deleteConfirm.classList.contains('hidden')) return
  event.preventDefault()
  cancelDelete(ctx)
}

function storedDistanceConverter(currentEditing, displayUnit) {
  return (value, originalDistance) => {
    if (!currentEditing || currentEditing.unit === displayUnit) return value
    // The displayed value is rounded; preserve the original on a no-op edit
    // and reverse changed values through displayValue's exact convert() path.
    if (value === displayValue(originalDistance, currentEditing.unit, displayUnit)) {
      return originalDistance
    }
    return displayValue(value, displayUnit, currentEditing.unit)
  }
}

function submitClubForm(ctx, event) {
  event.preventDefault()
  const { clubIdInput, clubNameInput, clubMinInput, clubMaxInput } = ctx.refs
  const name = clubNameInput.value.trim()
  const min = Number(clubMinInput.value)
  const max = Number(clubMaxInput.value)

  if (!name) {
    showClubError(ctx, t('errors.form.clubNameRequired'), clubNameInput)
    return
  }
  if (min <= 0 || max <= 0 || min >= max) {
    showClubError(ctx, t('errors.form.clubRange'), clubMinInput)
    return
  }
  clearClubError(ctx)

  const currentEditing = ctx.clubs.find((c) => c.id === clubIdInput.value) ?? null
  const storedUnit = currentEditing?.unit ?? ctx.unit
  const toStoredDistance = storedDistanceConverter(currentEditing, ctx.unit)

  ctx.onSaveClub?.({
    id: clubIdInput.value || undefined,
    name,
    minDistance: toStoredDistance(min, currentEditing?.minDistance),
    maxDistance: toStoredDistance(max, currentEditing?.maxDistance),
    unit: storedUnit,
  })
}

function bindBagControls(ctx, props) {
  const { el, refs } = ctx

  el.addEventListener('keydown', (event) => handleEscape(ctx, event))

  el.querySelector('#add-club')?.addEventListener('click', () => openAdd(ctx))
  el.querySelector('#empty-add-club')?.addEventListener('click', () => openAdd(ctx))
  el.querySelector('#cancel-club')?.addEventListener('click', () => closeForm(ctx))
  el.querySelector('#cancel-delete')?.addEventListener('click', () => cancelDelete(ctx))
  el.querySelector('#confirm-delete')?.addEventListener('click', () => {
    if (ctx.bagUi.confirmDeleteId) ctx.onDeleteClub?.(ctx.bagUi.confirmDeleteId)
  })
  el.querySelector('#undo-delete')?.addEventListener('click', () => ctx.onUndoDelete?.())

  el.querySelectorAll('.club-row-main').forEach((btn) => {
    btn.addEventListener('click', () => openEdit(ctx, btn.dataset.id))
  })
  el.querySelectorAll('.club-row-delete').forEach((btn) => {
    btn.addEventListener('click', () => askDelete(ctx, btn.dataset.id))
  })

  refs.clubNameInput.addEventListener('input', () => publishDraft(ctx))
  refs.clubMinInput.addEventListener('input', () => publishDraft(ctx))
  refs.clubMaxInput.addEventListener('input', () => publishDraft(ctx))

  refs.clubForm.addEventListener('submit', (event) => submitClubForm(ctx, event))

  // On a fresh mount with an open form (e.g. after an async render or returning
  // to the bag), restore the highlight and focus without scrolling.
  if (props.formOpen) {
    highlightRow(ctx, props.isEdit ? ctx.bagUi.editingId : null)
    refs.clubNameInput.focus({ preventScroll: true })
  }
}

/** Renders the bag screen with its open form/confirmation state restored. */
export function renderBagView({
  clubs,
  settings,
  bagUi = { form: 'closed', editingId: null, confirmDeleteId: null },
  undoClub = null,
  onSaveClub,
  onDeleteClub,
  onUndoDelete,
  onBack,
  onBagUiChange,
  onClubDraftChange,
}) {
  const el = document.createElement('section')
  el.className = 'view config-view bag-view'
  const unit = settings?.unit ?? 'yd'
  const derived = deriveBagState({ clubs, unit, bagUi })
  el.innerHTML = bagHtml({ ...derived, unit, bagUi, undoClub })

  const ctx = createBagContext({
    el,
    clubs,
    unit,
    bagUi,
    callbacks: {
      onSaveClub,
      onDeleteClub,
      onUndoDelete,
      onBagUiChange,
      onClubDraftChange,
    },
  })
  bindBagControls(ctx, derived)
  wireBack(el, onBack)
  return el
}
