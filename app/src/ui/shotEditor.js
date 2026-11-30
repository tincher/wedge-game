/**
 * Inline editor of a shot row in the session summary: opens below the data row,
 * validates the entered display value and converts it back into the shot's
 * stored unit.
 *
 * Only one editor is open at a time. It never re-renders the data row, so the
 * row and its neighbours keep their height.
 */

import { t } from '../i18n/index.js'
import { convert } from '../logic/units.js'
import { escapeHtml } from './escapeHtml.js'

function editorMarkup({ editorId, position, unit, shot }) {
  return `
    <td colspan="4" class="shot-edit-cell">
      <div class="shot-edit">
        <label class="sr-only" for="${editorId}">${t('stats.editDistanceAria', { count: position, unit })}</label>
        <div class="shot-edit-field">
          <input id="${editorId}" class="shot-edit-input" type="text" inputmode="decimal" autocomplete="off" value="${escapeHtml(shot.actualDistance)}" />
          <span class="shot-edit-unit" aria-hidden="true">${unit}</span>
        </div>
        <p class="shot-edit-error error" role="alert"></p>
        <div class="shot-edit-actions">
          <button type="button" class="btn btn-primary" data-action="save">${t('common.save')}</button>
          <button type="button" class="btn btn-secondary" data-action="cancel">${t('common.cancel')}</button>
          <button type="button" class="btn btn-danger" data-action="delete">${t('common.delete')}</button>
        </div>
      </div>
    </td>
  `
}

/** Parses the entered display value; `NaN` when it is not a positive number. */
function parseDisplayDistance(raw) {
  const entered = Number(String(raw).trim().replace(',', '.'))
  return Number.isFinite(entered) && entered > 0 ? entered : NaN
}

/** Validates the entered value, converts it and hands the patch to the app. */
function createSaveHandler({ input, error, shot, unit, editButton, closeEditor, onUpdateShot }) {
  return () => {
    const entered = parseDisplayDistance(input.value)
    if (Number.isNaN(entered)) {
      input.setAttribute('aria-invalid', 'true')
      error.textContent = t('errors.form.distancePositive')
      input.focus()
      return
    }
    // The field shows the display unit; stored data keeps the shot's unit.
    const actualDistance = convert(entered, unit, shot.unit)
    closeEditor()
    editButton?.focus()
    onUpdateShot?.(shot.id, { actualDistance })
  }
}

function wireEditorActions(editRow, { input, error, shot, save, editButton, closeEditor, onDeleteShot }) {
  input.addEventListener('input', () => {
    input.setAttribute('aria-invalid', 'false')
    error.textContent = ''
  })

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
    onDeleteShot?.(shot.id)
  })
}

/**
 * Inserts the editor row below `row` and wires save, cancel, delete and Enter.
 *
 * @returns {HTMLTableRowElement} The editor row (removed again by `closeEditor`).
 */
function openShotEditor({ row, shot, position, unit, editButton, closeEditor, onUpdateShot, onDeleteShot }) {
  const editorId = `shot-edit-${position}`
  const editRow = document.createElement('tr')
  editRow.className = 'shot-edit-row'
  editRow.innerHTML = editorMarkup({ editorId, position, unit, shot })
  row.after(editRow)

  const input = editRow.querySelector('.shot-edit-input')
  const error = editRow.querySelector('.shot-edit-error')
  input.focus()
  input.select?.()

  const save = createSaveHandler({
    input,
    error,
    shot,
    unit,
    editButton,
    closeEditor,
    onUpdateShot,
  })
  wireEditorActions(editRow, {
    input,
    error,
    shot,
    save,
    editButton,
    closeEditor,
    onDeleteShot,
  })

  return editRow
}

/**
 * Wires the "Bearbeiten" action of every shot row in the rendered summary.
 *
 * @param {HTMLElement} el - The rendered stats view.
 * @param {Object} options
 * @param {object[]} options.shots
 * @param {'yd'|'m'} options.unit - Display unit of the view.
 * @param {(shotId: string, patch: object) => void} [options.onUpdateShot]
 * @param {(shotId: string) => void} [options.onDeleteShot]
 */
export function wireShotEditors(el, { shots, unit, onUpdateShot, onDeleteShot }) {
  let openEditorRow = null

  function closeEditor() {
    openEditorRow?.remove()
    openEditorRow = null
  }

  el.querySelectorAll('.shot-row').forEach((row) => {
    const shot = shots.find((candidate) => candidate.id === row.dataset.shotId)
    if (!shot) return

    const editButton = row.querySelector('[data-action="edit"]')
    const position = Number(row.dataset.shotIndex)
    editButton?.addEventListener('click', () => {
      closeEditor()
      openEditorRow = openShotEditor({
        row,
        shot,
        position,
        unit,
        editButton,
        closeEditor,
        onUpdateShot,
        onDeleteShot,
      })
    })
  })
}
