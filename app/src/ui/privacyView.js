/**
 * In-app privacy notice (`#/datenschutz`).
 *
 * The content lives entirely in the bundled i18n catalogs (`privacy` tree), so
 * the notice ships with the precached shell and works offline. The German text
 * is authoritative; the English catalog is a faithful translation. Controller
 * details are deliberately marked as placeholders until the operator fills
 * them in (see the notice content).
 */
import { t } from '../i18n/index.js'
import { escapeHtml } from './escapeHtml.js'
import { renderViewHeader } from './viewHeader.js'

function renderBlock(block) {
  if (typeof block?.p === 'string') {
    return `<p>${escapeHtml(block.p)}</p>`
  }
  if (Array.isArray(block?.ul)) {
    const items = block.ul.map((item) => `<li>${escapeHtml(item)}</li>`).join('')
    return `<ul>${items}</ul>`
  }
  return ''
}

function renderSections(sections) {
  if (!Array.isArray(sections)) return ''
  return sections
    .map(
      (section) => `
        <section class="privacy-section">
          <h2>${escapeHtml(section?.title ?? '')}</h2>
          ${(section?.blocks ?? []).map(renderBlock).join('')}
        </section>
      `
    )
    .join('')
}

/** Renders the privacy notice screen; back is wired to `onBack`. */
export function renderPrivacyView({ onBack } = {}) {
  const el = document.createElement('section')
  el.className = 'view privacy-view'
  el.innerHTML = `
    ${renderViewHeader({ title: escapeHtml(t('privacy.title')), backId: 'privacy-back' })}
    <article class="privacy-document">
      <p class="privacy-updated">${escapeHtml(t('privacy.updated'))}</p>
      <p class="privacy-intro">${escapeHtml(t('privacy.intro'))}</p>
      ${renderSections(t('privacy.sections', { returnObjects: true }))}
    </article>
  `
  el.querySelector('#privacy-back')?.addEventListener('click', () => onBack?.())
  return el
}
