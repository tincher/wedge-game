import { test, expect } from './helpers/lang.js'
import { openSettings, addClub } from './helpers/settings.js'
import { mockAuthMode } from './helpers/accountMocks.js'

// Saving sync with the switch on probes the public auth mode (single here);
// answer it so no request leaves the browser.
test.beforeEach(async ({ page }) => {
  await mockAuthMode(page)
})

const SCREENS = [
  ['#settings-row-clubs', '.bag-view', 'Schläger'],
  ['#settings-row-unit', '.unit-view', 'Einheit und Schwelle'],
  ['#settings-row-voice', '.voice-view', 'Spracheingabe'],
  ['#settings-row-data', '.data-view', 'Daten'],
  ['#settings-row-sync', '.sync-view', 'Sync'],
]

async function setRootFontSize(page, px) {
  await page.evaluate((size) => {
    document.documentElement.style.fontSize = `${size}px`
  }, px)
}

/** Opens the settings index at the given viewport and root font size. */
async function openAt(page, viewport, rootPx = null) {
  await page.setViewportSize(viewport)
  await openSettings(page)
  if (rootPx) await setRootFontSize(page, rootPx)
  await expect(page.locator('.settings-index-view')).toBeVisible()
}

async function backToIndex(page) {
  for (let i = 0; i < 5 && !(await page.locator('.settings-index-view').isVisible()); i += 1) {
    await page.click('#config-back')
  }
  await expect(page.locator('.settings-index-view')).toBeVisible()
}

/** Geometry of the visible settings header and its controls. */
async function headerGeometry(page) {
  return page.evaluate(() => {
    const header = document.querySelector('.settings-header')
    const title = header.querySelector('h1')
    const back = header.querySelector('.settings-back')
    const action = header.querySelector('#add-club')
    const rect = (el) => {
      if (!el) return null
      const r = el.getBoundingClientRect()
      return { x: r.x, y: r.y, width: r.width, height: r.height, right: r.right, bottom: r.bottom }
    }
    return {
      header: rect(header),
      title: rect(title),
      back: rect(back),
      action: action && action.getClientRects().length > 0 ? rect(action) : null,
      titleScrollWidth: title.scrollWidth,
      titleClientWidth: title.clientWidth,
      titleWhiteSpace: getComputedStyle(title).whiteSpace,
    }
  })
}

function overlaps(a, b) {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height
}

test('header title and action stay clear at 320x568 and 390x844 with root 32 px', async ({ page }) => {
  for (const { width, height, rootPx } of [
    { width: 320, height: 568, rootPx: null },
    { width: 390, height: 844, rootPx: 32 },
  ]) {
    await openAt(page, { width, height }, rootPx)
    // The header add action only exists once the bag holds a club.
    await addClub(page, { name: 'SW', min: '60', max: '110' })
    await backToIndex(page)

    const check = async (expectedTitle) => {
      const geo = await headerGeometry(page)
      expect(geo.back, `${expectedTitle}: back chevron`).not.toBeNull()
      expect(Math.abs(geo.back.width - 44)).toBeLessThanOrEqual(1)
      expect(Math.abs(geo.back.height - 44)).toBeLessThanOrEqual(1)
      expect(geo.title.y).toBeGreaterThanOrEqual(geo.header.y)
      expect(geo.title.bottom).toBeLessThanOrEqual(geo.header.bottom + 1)
      // Nothing overlaps the title (or the title runs under the chevron).
      expect(overlaps(geo.title, geo.back), `${expectedTitle}: title vs back`).toBe(false)
      if (geo.action) {
        expect(overlaps(geo.title, geo.action), `${expectedTitle}: title vs action`).toBe(false)
      }
      // The title wraps instead of being clipped at narrow / 200 % text.
      expect(geo.titleWhiteSpace).toBe('normal')
      expect(geo.titleScrollWidth).toBeLessThanOrEqual(geo.titleClientWidth + 1)
    }

    await expect(page.locator('.settings-header h1')).toHaveText('Einstellungen')
    await check('index')

    for (const [rowId, viewClass, heading] of SCREENS) {
      await page.click(rowId)
      await expect(page.locator(viewClass)).toBeVisible()
      await expect(page.locator('.settings-header h1')).toHaveText(heading)
      await check(heading)

      if (viewClass === '.bag-view') {
        const geo = await headerGeometry(page)
        expect(geo.action, 'add-club action').not.toBeNull()
        // The action leaves its absolute slot and becomes its own full-width
        // row below the title.
        expect(geo.action.y).toBeGreaterThanOrEqual(geo.title.bottom - 1)
        expect(Math.abs(geo.action.x - geo.title.x)).toBeLessThanOrEqual(1)
        expect(Math.abs(geo.action.width - geo.title.width)).toBeLessThanOrEqual(1)
        expect(overlaps(geo.action, geo.back), 'action vs back').toBe(false)
      } else {
        const geo = await headerGeometry(page)
        expect(geo.action).toBeNull()
      }
      await backToIndex(page)
    }
  }
})

test('index stacks label and summary without overflow and keeps the chevron inside the row', async ({ page }) => {
  for (const { width, height, rootPx } of [
    { width: 320, height: 568, rootPx: null },
    { width: 390, height: 844, rootPx: 32 },
  ]) {
    await openAt(page, { width, height }, rootPx)

    const overflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }))
    expect(overflow.scrollWidth).toBe(overflow.clientWidth)

    const rows = await page.locator('.settings-row').evaluateAll((els) =>
      els.map((row) => {
        const rr = row.getBoundingClientRect()
        const label = row.querySelector('.settings-row-label')
        const summary = row.querySelector('.settings-row-summary')
        const chevron = row.querySelector('.settings-row-chevron')
        const lr = label.getBoundingClientRect()
        const sr = summary.getBoundingClientRect()
        const cr = chevron.getBoundingClientRect()
        return {
          id: row.id,
          row: { left: rr.left, right: rr.right, top: rr.top, bottom: rr.bottom },
          label: {
            left: lr.left,
            right: lr.right,
            top: lr.top,
            bottom: lr.bottom,
            scrollWidth: label.scrollWidth,
            clientWidth: label.clientWidth,
          },
          summary: {
            left: sr.left,
            right: sr.right,
            top: sr.top,
            bottom: sr.bottom,
            width: sr.width,
            height: sr.height,
            scrollWidth: summary.scrollWidth,
            clientWidth: summary.clientWidth,
          },
          chevron: { left: cr.left, right: cr.right, top: cr.top, bottom: cr.bottom },
        }
      })
    )
    expect(rows).toHaveLength(5)

    for (const row of rows) {
      expect(row.row.left, `${row.id}: row left`).toBeGreaterThanOrEqual(0)
      expect(row.row.right, `${row.id}: row right`).toBeLessThanOrEqual(overflow.clientWidth)
      // The chevron lies inside the row's right boundary.
      expect(row.chevron.left, `${row.id}: chevron left`).toBeGreaterThanOrEqual(row.row.left)
      expect(row.chevron.right, `${row.id}: chevron right`).toBeLessThanOrEqual(row.row.right)
      // Label and summary stay visible, readable and do not overlap each other.
      expect(row.label.right, `${row.id}: label inside row`).toBeLessThanOrEqual(row.row.right)
      expect(row.label.scrollWidth, `${row.id}: label readable`).toBeLessThanOrEqual(
        row.label.clientWidth + 1
      )
      expect(row.summary.width, `${row.id}: summary width`).toBeGreaterThan(0)
      expect(row.summary.height, `${row.id}: summary height`).toBeGreaterThan(0)
      expect(row.summary.right, `${row.id}: summary inside row`).toBeLessThanOrEqual(row.row.right)
      expect(row.summary.scrollWidth, `${row.id}: summary readable`).toBeLessThanOrEqual(
        row.summary.clientWidth + 1
      )
      const overlap =
        row.label.left < row.summary.right &&
        row.summary.left < row.label.right &&
        row.label.top < row.summary.bottom &&
        row.summary.top < row.label.bottom
      expect(overlap, `${row.id}: label/summary overlap`).toBe(false)
    }
  }
})

for (const config of [
  { label: '320x568', width: 320, height: 568, rootPx: null },
  { label: '390x844 root 32px', width: 390, height: 844, rootPx: 32 },
]) {
  test(`bag keeps club names visible with range and delete below at ${config.label}`, async ({ page }) => {
    await openAt(page, { width: config.width, height: config.height }, config.rootPx)
    const longName = 'Callaway Paradym Driver Long Name'
    await addClub(page, { name: 'SW', min: '60', max: '110' })
    await addClub(page, { name: longName, min: '200', max: '260' })
    await expect(page.locator('.bag-view')).toBeVisible()

    const overflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }))
    expect(overflow.scrollWidth).toBe(overflow.clientWidth)

    const rows = await page.locator('.club-list li').evaluateAll((lis) =>
      lis.map((li) => {
        const rect = (el) => {
          const r = el.getBoundingClientRect()
          return { x: r.x, y: r.y, width: r.width, height: r.height, right: r.right, bottom: r.bottom }
        }
        const name = li.querySelector('.club-row-name')
        const range = li.querySelector('.club-row-range')
        const del = li.querySelector('.club-row-delete')
        const main = li.querySelector('.club-row-main')
        return {
          row: rect(li),
          name: rect(name),
          range: rect(range),
          delete: rect(del),
          main: rect(main),
          nameScrollWidth: name.scrollWidth,
          nameClientWidth: name.clientWidth,
          accessibleEdit: main.getAttribute('aria-label') ?? main.textContent,
          accessibleDelete: del.getAttribute('aria-label') ?? del.textContent,
        }
      })
    )
    expect(rows).toHaveLength(2)

    for (const row of rows) {
      expect(row.name.width, 'name width').toBeGreaterThan(0)
      expect(row.name.height, 'name height').toBeGreaterThan(0)
      expect(row.name.x, 'name inside row').toBeGreaterThanOrEqual(row.row.x)
      expect(row.name.right, 'name inside row').toBeLessThanOrEqual(row.row.right)
      expect(row.nameScrollWidth, 'name does not overflow').toBeLessThanOrEqual(
        row.nameClientWidth + 1
      )
      // Range and delete sit on the second line below the name, inside the row.
      expect(row.range.y, 'range below name').toBeGreaterThanOrEqual(row.name.bottom - 1)
      expect(row.delete.y, 'delete below name').toBeGreaterThanOrEqual(row.name.bottom - 1)
      expect(row.range.x, 'range inside row').toBeGreaterThanOrEqual(row.row.x)
      expect(row.range.right, 'range inside row').toBeLessThanOrEqual(row.row.right)
      expect(row.delete.x, 'delete inside row').toBeGreaterThanOrEqual(row.row.x)
      expect(row.delete.right, 'delete inside row').toBeLessThanOrEqual(row.row.right)
      expect(row.range.bottom, 'range inside row').toBeLessThanOrEqual(row.row.bottom)
      expect(row.delete.bottom, 'delete inside row').toBeLessThanOrEqual(row.row.bottom)
      // Neither overlaps the name or each other.
      expect(overlaps(row.name, row.range), 'name vs range').toBe(false)
      expect(overlaps(row.name, row.delete), 'name vs delete').toBe(false)
      expect(overlaps(row.range, row.delete), 'range vs delete').toBe(false)
      // Both row actions remain thumb-sized.
      expect(row.main.height, 'edit height').toBeGreaterThanOrEqual(44)
      expect(row.delete.width, 'delete width').toBeGreaterThanOrEqual(44)
      expect(row.delete.height, 'delete height').toBeGreaterThanOrEqual(44)
    }

    // Accessible names include the full club name, even for the long name.
    for (const fullName of ['SW', longName]) {
      const row = rows.find((r) => r.accessibleEdit.includes(fullName))
      expect(row, `row for ${fullName}`).toBeTruthy()
      expect(row.accessibleEdit).toContain(fullName)
      expect(row.accessibleDelete).toContain(fullName)
    }

    // The bag header title and action still do not overlap with clubs listed.
    const geo = await headerGeometry(page)
    expect(overlaps(geo.title, geo.back), 'title vs back').toBe(false)
    expect(geo.action).not.toBeNull()
    expect(overlaps(geo.title, geo.action), 'title vs action').toBe(false)
    expect(overlaps(geo.action, geo.back), 'action vs back').toBe(false)
  })
}

for (const config of [
  { label: '320x568', width: 320, height: 568, rootPx: null },
  { label: '390x844 root 32px', width: 390, height: 844, rootPx: 32 },
]) {
  test(`all settings screens avoid horizontal overflow and keep unit/voice content inside at ${config.label}`, async ({ page }) => {
    await openAt(page, { width: config.width, height: config.height }, config.rootPx)

    const assertNoOverflow = async (label) => {
      const overflow = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      }))
      expect(overflow.scrollWidth, `${label}: horizontal overflow`).toBeLessThanOrEqual(
        overflow.clientWidth
      )
      return overflow
    }

    await assertNoOverflow('index')

    for (const [rowId, viewClass, heading] of SCREENS) {
      await page.click(rowId)
      await expect(page.locator(viewClass)).toBeVisible()
      await expect(page.locator('.settings-header h1')).toHaveText(heading)
      const overflow = await assertNoOverflow(heading)

      if (viewClass === '.unit-view') {
        // The "Einheit und Schwelle" title wraps instead of being cut off.
        const title = page.locator('.settings-header h1')
        const titleBox = await title.evaluate((el) => ({
          scrollWidth: el.scrollWidth,
          clientWidth: el.clientWidth,
          whiteSpace: getComputedStyle(el).whiteSpace,
          text: el.textContent.trim(),
        }))
        expect(titleBox.text).toBe('Einheit und Schwelle')
        expect(titleBox.whiteSpace).toBe('normal')
        expect(titleBox.scrollWidth).toBeLessThanOrEqual(titleBox.clientWidth + 1)
      }

      if (viewClass === '.voice-view') {
        // Every voice model name/status fits inside its row, and the action
        // stays a visible thumb-sized control in the same row.
        const rows = await page.locator('.voice-model-row').evaluateAll((els) =>
          els.map((row) => {
            const rr = row.getBoundingClientRect()
            const info = row.querySelector('.voice-model-info')
            const name = row.querySelector('.voice-model-name')
            const status = row.querySelector('.voice-model-status')
            const action = row.querySelector('.btn, .voice-model-progress')
            const ir = info.getBoundingClientRect()
            const ar = action?.getBoundingClientRect()
            return {
              row: { left: rr.left, right: rr.right, top: rr.top, bottom: rr.bottom },
              info: {
                left: ir.left,
                right: ir.right,
                bottom: ir.bottom,
                scrollWidth: info.scrollWidth,
                clientWidth: info.clientWidth,
              },
              name: {
                scrollWidth: name.scrollWidth,
                clientWidth: name.clientWidth,
                width: name.getBoundingClientRect().width,
              },
              status: {
                scrollWidth: status.scrollWidth,
                clientWidth: status.clientWidth,
                width: status.getBoundingClientRect().width,
              },
              action: action
                ? { left: ar.left, right: ar.right, top: ar.top, bottom: ar.bottom, width: ar.width, height: ar.height }
                : null,
            }
          })
        )
        expect(rows.length).toBeGreaterThan(0)
        for (const row of rows) {
          expect(row.info.scrollWidth).toBeLessThanOrEqual(row.info.clientWidth + 1)
          expect(row.info.left).toBeGreaterThanOrEqual(row.row.left - 1)
          expect(row.info.right).toBeLessThanOrEqual(row.row.right + 1)
          expect(row.name.width).toBeGreaterThan(0)
          expect(row.name.scrollWidth).toBeLessThanOrEqual(row.name.clientWidth + 1)
          expect(row.status.width).toBeGreaterThan(0)
          expect(row.status.scrollWidth).toBeLessThanOrEqual(row.status.clientWidth + 1)
          expect(row.action).not.toBeNull()
          expect(row.action.width).toBeGreaterThan(0)
          expect(row.action.height).toBeGreaterThan(0)
          // The action/progress sits on its own line below the full-width info.
          expect(row.action.top).toBeGreaterThanOrEqual(row.info.bottom - 1)
          expect(row.action.left).toBeGreaterThanOrEqual(row.row.left - 1)
          expect(row.action.right).toBeLessThanOrEqual(Math.max(overflow.clientWidth, row.row.right) + 1)
          expect(row.action.right).toBeLessThanOrEqual(row.row.right + 1)
        }
      }

      await backToIndex(page)
    }
  })
}

test('390x844 with normal text keeps the 57 px header, centred title and 44 px chevron', async ({ page }) => {
  await openAt(page, { width: 390, height: 844 })

  const check = async (label) => {
    const geo = await headerGeometry(page)
    expect(Math.abs(geo.header.height - 57), `${label}: header height`).toBeLessThanOrEqual(1)
    expect(geo.titleWhiteSpace, `${label}: title stays one line`).toBe('nowrap')
    const titleCenter = geo.title.x + geo.title.width / 2
    expect(Math.abs(titleCenter - 195), `${label}: title centre`).toBeLessThanOrEqual(1)
    expect(Math.abs(geo.back.width - 44), `${label}: back width`).toBeLessThanOrEqual(1)
    expect(Math.abs(geo.back.height - 44), `${label}: back height`).toBeLessThanOrEqual(1)
  }

  await expect(page.locator('.settings-header h1')).toHaveText('Einstellungen')
  await check('index')

  for (const [rowId, viewClass, heading] of SCREENS) {
    await page.click(rowId)
    await expect(page.locator(viewClass)).toBeVisible()
    await expect(page.locator('.settings-header h1')).toHaveText(heading)
    await check(heading)
    await backToIndex(page)
  }
})
