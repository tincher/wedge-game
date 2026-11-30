import { test, expect } from './helpers/lang.js'
import { openSettings, openBag, addClub, readClubRows } from './helpers/settings.js'

// The bag is the phone list: assert order, targets and truncation at 390 px.
test.use({ viewport: { width: 390, height: 844 } })

/** WCAG relative-luminance contrast for an element's text vs its background. */
async function contrastRatio(page, selector) {
  return page.locator(selector).evaluate((el) => {
    const parse = (value) => value.match(/[\d.]+/g).slice(0, 3).map(Number)
    const luminance = ([r, g, b]) => {
      const channel = (c) => {
        const s = c / 255
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
      }
      return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b)
    }
    const style = getComputedStyle(el)
    const fg = luminance(parse(style.color))
    const bg = luminance(parse(style.backgroundColor))
    const [high, low] = fg > bg ? [fg, bg] : [bg, fg]
    return (high + 0.05) / (low + 0.05)
  })
}

test('clubs are sorted ascending and the form appears only behind + Hinzufügen', async ({ page }) => {
  await openSettings(page)
  await openBag(page)

  // No permanently open form: the empty state offers the CTA instead.
  await expect(page.locator('.bag-empty')).toBeVisible()
  await expect(page.locator('#club-form')).toBeHidden()

  // Add in a non-ascending order; UUID order would not produce this list.
  await addClub(page, { name: 'AW', min: '90', max: '150' })
  await addClub(page, { name: 'SW', min: '60', max: '110' })
  await addClub(page, { name: 'PW', min: '40', max: '80' })

  const rows = await readClubRows(page)
  expect(rows.map((row) => row.name)).toEqual(['PW', 'SW', 'AW'])
  expect(rows.map((row) => row.range)).toEqual(['40–80 yd', '60–110 yd', '90–150 yd'])
})

test('tapping a row opens the explicit edit mode with title, highlight, focus and cancel', async ({ page }) => {
  await openSettings(page)
  await addClub(page, { name: 'SW', min: '60', max: '110' })

  await page.click('.club-row-main')
  await expect(page.locator('#club-form')).toBeVisible()
  await expect(page.locator('#club-form-title')).toHaveText('Schläger bearbeiten – SW')
  await expect(page.locator('#save-club')).toHaveText('Änderungen speichern')
  await expect(page.locator('.club-list li')).toHaveClass(/editing/)
  await expect(page.locator('#club-name')).toBeFocused()
  await expect(page.locator('#club-name')).toHaveValue('SW')
  await expect(page.locator('#club-min')).toHaveValue('60')
  await expect(page.locator('#club-max')).toHaveValue('110')

  // Abbrechen leaves the club untouched and closes the panel.
  await page.fill('#club-name', 'Weg damit')
  await page.click('#cancel-club')
  await expect(page.locator('#club-form')).toBeHidden()
  await expect(page.locator('.club-list li')).not.toHaveClass(/editing/)
  await expect(page.locator('.club-list li')).toContainText('SW')
  await expect(page.locator('.club-list li')).not.toContainText('Weg damit')
})

test('deleting asks by name in-app and undo restores the club with its id', async ({ page }) => {
  await openSettings(page)
  await addClub(page, { name: 'SW', min: '60', max: '110' })
  await addClub(page, { name: 'PW', min: '40', max: '80' })

  const swRow = page.locator('.club-list li', { hasText: 'SW' })
  const swId = await swRow.getAttribute('data-id')

  // Quiet row action: an in-app confirmation, not a browser dialog.
  await swRow.locator('.club-row-delete').click()
  await expect(page.locator('#delete-confirm')).toBeVisible()
  await expect(page.locator('#delete-confirm-text')).toContainText('SW')

  // Cancelling keeps the club.
  await page.click('#cancel-delete')
  await expect(page.locator('#delete-confirm')).toBeHidden()
  await expect(page.locator('.club-list li')).toHaveCount(2)

  // Confirming removes it and offers undo.
  await swRow.locator('.club-row-delete').click()
  await page.click('#confirm-delete')
  await expect(page.locator('.club-list li')).toHaveCount(1)
  const snackbar = page.locator('.undo-snackbar')
  await expect(snackbar).toBeVisible()
  await expect(snackbar).toContainText('SW')

  await page.click('#undo-delete')
  await expect(page.locator('.club-list li')).toHaveCount(2)
  const restored = page.locator(`.club-list li[data-id="${swId}"]`)
  await expect(restored).toBeVisible()
  await expect(restored).toContainText('SW')
})

test('the delete confirmation closes on Escape and never coexists with an edit', async ({ page }) => {
  await openSettings(page)
  await addClub(page, { name: 'SW', min: '60', max: '110' })
  await addClub(page, { name: 'PW', min: '40', max: '80' })

  // Escape = Cancel: nothing is deleted and the focus returns to the row.
  const swRow = page.locator('.club-list li', { hasText: 'SW' })
  await swRow.locator('.club-row-delete').click()
  await expect(page.locator('#delete-confirm')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.locator('#delete-confirm')).toBeHidden()
  await expect(page.locator('.club-list li')).toHaveCount(2)
  expect(
    await page.evaluate(() => document.activeElement?.classList.contains('club-row-delete'))
  ).toBe(true)

  // An open edit is closed when a delete confirmation for another club opens.
  await swRow.locator('.club-row-main').click()
  await expect(page.locator('#club-form')).toBeVisible()
  await page.locator('.club-list li', { hasText: 'PW' }).locator('.club-row-delete').click()
  await expect(page.locator('#delete-confirm')).toBeVisible()
  await expect(page.locator('#delete-confirm-text')).toContainText('PW')
  await expect(page.locator('#club-form')).toBeHidden()
  await expect(page.locator('.club-list li.editing')).toHaveCount(0)

  // ... and the edit closes the confirmation again.
  await swRow.locator('.club-row-main').click()
  await expect(page.locator('#delete-confirm')).toBeHidden()
  await expect(page.locator('#club-form')).toBeVisible()
})

test('saving a club focuses its row and the edit actions stay one line', async ({ page }) => {
  await openSettings(page)
  await addClub(page, { name: 'SW', min: '60', max: '110' })

  // The saved row is the visible result: focus lands there, not on <body>.
  const focused = await page.evaluate(() => ({
    className: document.activeElement?.className ?? '',
    text: document.activeElement?.textContent ?? '',
  }))
  expect(focused.className).toContain('club-row-main')
  expect(focused.text).toContain('SW')

  // "Änderungen speichern" must not wrap into a 60 px button.
  await page.click('.club-row-main')
  for (const selector of ['#cancel-club', '#save-club']) {
    const box = await page.locator(selector).boundingBox()
    expect(box.height).toBeGreaterThanOrEqual(44)
    expect(box.height).toBeLessThanOrEqual(50)
  }
})

test('empty state explains the bag and its CTA opens the add form', async ({ page }) => {
  await openSettings(page)
  await openBag(page)

  const empty = page.locator('.bag-empty')
  await expect(empty).toBeVisible()
  await expect(empty).toContainText('Noch keine Schläger')
  await expect(page.locator('#club-form')).toBeHidden()

  await page.click('#empty-add-club')
  await expect(page.locator('#club-form')).toBeVisible()
  await expect(page.locator('#club-form-title')).toHaveText('Schläger hinzufügen')
  await expect(page.locator('#save-club')).toHaveText('Hinzufügen')
})

test('long names truncate, no horizontal scroll, 44px targets with 12px spacing', async ({ page }) => {
  await openSettings(page)
  await addClub(page, {
    name: 'SandwedgeSpezialEditionLangversionXL',
    min: '60',
    max: '110',
  })

  // The name is clipped with an ellipsis instead of widening the page.
  const overflow = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }))
  expect(overflow.scrollWidth).toBe(overflow.clientWidth)

  const name = page.locator('.club-row-name')
  const nameBox = await name.evaluate((el) => ({
    clientWidth: el.clientWidth,
    scrollWidth: el.scrollWidth,
    overflow: getComputedStyle(el).textOverflow,
  }))
  expect(nameBox.scrollWidth).toBeGreaterThan(nameBox.clientWidth)
  expect(nameBox.overflow).toBe('ellipsis')

  // Row buttons are thumb-sized (>= 44x44) and at least 12 px apart.
  const main = await page.locator('.club-row-main').boundingBox()
  const del = await page.locator('.club-row-delete').boundingBox()
  expect(main.width).toBeGreaterThanOrEqual(44)
  expect(main.height).toBeGreaterThanOrEqual(44)
  expect(del.width).toBeGreaterThanOrEqual(44)
  expect(del.height).toBeGreaterThanOrEqual(44)
  expect(del.x - (main.x + main.width)).toBeGreaterThanOrEqual(12)

  // Accessible names identify the club.
  await expect(page.getByRole('button', { name: 'SandwedgeSpezialEditionLangversionXL löschen' })).toBeVisible()
  const mainName = await page.locator('.club-row-main').evaluate((el) => el.getAttribute('aria-label') ?? el.textContent)
  expect(mainName).toContain('SandwedgeSpezialEditionLangversionXL')
})

test('primary and danger buttons clear the AA contrast threshold', async ({ page }) => {
  await openSettings(page)
  await addClub(page, { name: 'SW', min: '60', max: '110' })

  // Primary: "Änderungen speichern" in the open edit panel.
  await page.click('.club-row-main')
  expect(await contrastRatio(page, '#save-club')).toBeGreaterThanOrEqual(4.5)

  // Danger: the confirmation's destructive action.
  await page.click('#cancel-club')
  await page.click('.club-row-delete')
  await expect(page.locator('#delete-confirm')).toBeVisible()
  expect(await contrastRatio(page, '#confirm-delete')).toBeGreaterThanOrEqual(4.5)
})
