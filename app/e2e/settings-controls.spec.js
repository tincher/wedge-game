import { test, expect } from './helpers/lang.js'
import {
  openSettings,
  openBag,
  openUnit,
  openVoice,
  openData,
  openSync,
  addClub,
  writeSettings,
  expandSyncAdvanced,
} from './helpers/settings.js'
import { installVoiceMocks, VOICE_MODEL_KEYS } from './helpers/voiceMocks.js'
import { mockAuthMode } from './helpers/accountMocks.js'

/**
 * Settings system controls (Change 2, `settings-system-controls`):
 * global control typography and 44 px hit areas, one green primary action on
 * non-sync screens, the single empty-bag CTA, `.field` grouping, the Design
 * System switch, dark loading/progress styling and the alert focus after a
 * failed speech model download.
 */

test.use({ viewport: { width: 390, height: 844 } })

// Saving/typing a sync URL probes the public auth mode; answer it so no
// request leaves the browser.
test.beforeEach(async ({ page }) => {
  await mockAuthMode(page, 'single')
})

const MODEL_CHUNK_BYTES = 1024
const MODEL_TOTAL_BYTES = 100 * 1024

/** Streams a model archive chunk by chunk so the loading state stays visible. */
async function installSlowModelDownload(page) {
  await page.addInitScript(
    ({ chunkSize, total }) => {
      const originalFetch = window.fetch.bind(window)
      window.__modelDownload = { started: false, sent: chunkSize }

      window.fetch = (input, init) => {
        const url = typeof input === 'string' ? input : input?.url ?? ''
        if (!url.includes('/models/') || !url.endsWith('.zip')) {
          return originalFetch(input, init)
        }
        if (window.__modelDownload.started) {
          return Promise.resolve(new Response('', { status: 500 }))
        }
        window.__modelDownload.started = true

        let controller
        const stream = new ReadableStream({
          start(c) {
            controller = c
            c.enqueue(new Uint8Array(chunkSize))
          },
        })
        window.__pushModelChunk = () => {
          controller.enqueue(new Uint8Array(chunkSize))
          window.__modelDownload.sent += chunkSize
        }

        return Promise.resolve(
          new Response(stream, {
            status: 200,
            headers: { 'content-length': String(total) },
          })
        )
      }
    },
    { chunkSize: MODEL_CHUNK_BYTES, total: MODEL_TOTAL_BYTES }
  )
}

/** Metrics of every visible button, text input, select and textarea. */
async function visibleControlMetrics(page) {
  return page.evaluate(() => {
    const bodyFont = getComputedStyle(document.body).fontFamily
    const isVisible = (el) => {
      const rect = el.getBoundingClientRect()
      const style = getComputedStyle(el)
      return (
        rect.width > 0 &&
        rect.height > 0 &&
        style.display !== 'none' &&
        style.visibility !== 'hidden'
      )
    }
    const selector =
      'button, input:not([type="checkbox"]):not([type="radio"]):not([type="hidden"]), select, textarea'
    const declaredLineHeights = (el) => {
      const values = []
      const scan = (rules) => {
        for (const rule of rules) {
          if (rule.cssRules) scan(rule.cssRules)
          if (!rule.selectorText || !rule.style?.lineHeight) continue
          for (const selector of rule.selectorText.split(',')) {
            try {
              if (el.matches(selector.trim())) values.push(rule.style.lineHeight)
            } catch {
              // Ignore pseudo-element/unparseable selectors.
            }
          }
        }
      }
      for (const sheet of document.styleSheets) {
        try {
          scan(sheet.cssRules)
        } catch {
          // Cross-origin sheet; not expected for the app bundle.
        }
      }
      return values
    }

    return {
      bodyFont,
      controls: [...document.querySelectorAll(selector)].filter(isVisible).map((el) => {
        const style = getComputedStyle(el)
        const rect = el.getBoundingClientRect()
        const fontSize = Number.parseFloat(style.fontSize)
        const lineHeight = Number.parseFloat(style.lineHeight)
        return {
          tag: el.tagName.toLowerCase(),
          name: el.id || el.dataset.voiceAction || el.getAttribute('aria-label') || '',
          fontFamily: style.fontFamily,
          lineHeightRatio: lineHeight / fontSize,
          declaredLineHeights: declaredLineHeights(el),
          height: rect.height,
        }
      }),
    }
  })
}

async function expectControlsUseDesignSystem(page, label) {
  const { bodyFont, controls } = await visibleControlMetrics(page)
  expect(controls.length, `${label}: visible controls`).toBeGreaterThan(0)
  for (const control of controls) {
    const name = `${label} ${control.tag}#${control.name}`
    expect(control.fontFamily, `${name}: font family`).toBe(bodyFont)
    if (Number.isFinite(control.lineHeightRatio)) {
      expect(control.lineHeightRatio, `${name}: line-height`).toBeCloseTo(1.4, 1)
    } else {
      // Chromium computes `line-height: normal` for a native-appearance select
      // even when the author rule applies; the cascade still declares 1.4.
      expect(control.tag, `${name}: non-select line-height`).toBe('select')
      expect(control.declaredLineHeights, `${name}: declared line-height`).toContain('1.4')
    }
    expect(control.height, `${name}: hit height`).toBeGreaterThanOrEqual(44)
  }
}

async function visiblePrimaryCount(page) {
  return page.evaluate(
    () =>
      [...document.querySelectorAll('.btn-primary')].filter((el) => {
        const rect = el.getBoundingClientRect()
        const style = getComputedStyle(el)
        return (
          rect.width > 0 &&
          rect.height > 0 &&
          style.display !== 'none' &&
          style.visibility !== 'hidden'
        )
      }).length
  )
}

async function expectFieldGrouping(page, label, minimumFields = 3) {
  const fields = await page.evaluate(() =>
    [...document.querySelectorAll('.config-view .field')]
      .filter((field) => field.getClientRects().length > 0)
      .map((field) => {
        const labelEl = field.querySelector('label')
        const control = field.querySelector('select, input, textarea')
        const labelRect = labelEl.getBoundingClientRect()
        const controlRect = control.getBoundingClientRect()
        const fieldRect = field.getBoundingClientRect()
        return {
          labelFor: labelEl.getAttribute('for'),
          controlId: control.id,
          gap: controlRect.top - labelRect.bottom,
          top: fieldRect.top,
          bottom: fieldRect.bottom,
        }
      })
  )
  expect(fields.length, `${label}: field count`).toBeGreaterThanOrEqual(minimumFields)
  for (const field of fields) {
    expect(field.labelFor, `${label}: label/control association`).toBe(field.controlId)
    expect(field.gap, `${label}: label-control gap`).toBeGreaterThanOrEqual(5)
    expect(field.gap, `${label}: label-control gap`).toBeLessThanOrEqual(7)
  }
  for (let i = 1; i < fields.length; i += 1) {
    const separation = fields[i].top - fields[i - 1].bottom
    expect(separation, `${label}: field ${i - 1} -> ${i}`).toBeGreaterThanOrEqual(15.9)
  }
}

test('controls inherit typography and stay at least 44 px high on every settings screen', async ({
  page,
}) => {
  await installVoiceMocks(page, [], { loadedModels: [] })

  await openSettings(page)
  await expectControlsUseDesignSystem(page, 'index')

  await openBag(page)
  await expectControlsUseDesignSystem(page, 'clubs')
  await addClub(page, { name: 'SW', min: '60', max: '110' })
  await expectControlsUseDesignSystem(page, 'clubs with club row')

  await openUnit(page)
  await expectControlsUseDesignSystem(page, 'unit')

  await openVoice(page)
  await expectControlsUseDesignSystem(page, 'voice')

  await openData(page)
  await expectControlsUseDesignSystem(page, 'data')

  await openSync(page)
  await expectControlsUseDesignSystem(page, 'sync')
})

test('one primary action where scoped and a single empty-state CTA', async ({ page }) => {
  await installVoiceMocks(page, [], { loadedModels: [] })

  await openSettings(page)
  expect(await visiblePrimaryCount(page), 'index').toBe(0)

  await openUnit(page)
  expect(await visiblePrimaryCount(page), 'unit').toBe(0)

  await openData(page)
  expect(await visiblePrimaryCount(page), 'data').toBe(0)

  await openVoice(page)
  const downloads = page.locator('[data-voice-action="download"]')
  await expect(downloads).toHaveCount(2)
  for (let i = 0; i < 2; i += 1) {
    await expect(downloads.nth(i)).toHaveText('Herunterladen')
    await expect(downloads.nth(i)).toHaveClass(/\bbtn-secondary\b/)
    await expect(downloads.nth(i)).not.toHaveClass(/\bbtn-primary\b/)
  }
  await expect(page.locator('.btn-primary')).toHaveCount(0)
  expect(await visiblePrimaryCount(page), 'voice with two downloads').toBe(0)

  await openBag(page)
  const addActions = page.getByRole('button', { name: '+ Hinzufügen' })
  await expect(addActions).toHaveCount(1)
  await expect(addActions).toBeVisible()
  await expect(addActions).toHaveAttribute('id', 'empty-add-club')
  await expect(page.locator('.settings-header #add-club')).toHaveCount(0)
  expect(await visiblePrimaryCount(page), 'empty bag').toBe(1)
  const emptyBox = await addActions.boundingBox()
  expect(emptyBox.height).toBeGreaterThanOrEqual(44)

  // With a club the empty state disappears and the header carries the action.
  await addClub(page, { name: 'SW', min: '60', max: '110' })
  await expect(page.locator('#empty-add-club')).toHaveCount(0)
  const headerAdd = page.locator('.settings-header #add-club')
  await expect(headerAdd).toBeVisible()
  await expect(headerAdd).toHaveText('+ Hinzufügen')
  await expect(headerAdd).toHaveClass(/\bbtn-secondary\b/)
  expect(await visiblePrimaryCount(page), 'bag with a club').toBe(0)
})

test('sync keeps its existing primary action and sticky save bar structure', async ({ page }) => {
  await openSettings(page)
  await openSync(page)

  const save = page.locator('#save-sync')
  const bar = page.locator('#sync-save-bar')

  // Clean: no visible save button and no sticky bar covering content.
  await expect(save).toBeHidden()
  expect(await bar.evaluate((el) => getComputedStyle(el).position)).not.toBe('sticky')

  // Dirty: the save button is visible, primary, thumb-sized and sticky in view.
  await page.check('#settings-sync-enabled')
  await expect(save).toBeVisible()
  await expect(save).toHaveClass(/\bbtn-primary\b/)
  const saveBox = await save.boundingBox()
  expect(saveBox.height).toBeGreaterThanOrEqual(44)
  expect(saveBox.y + saveBox.height).toBeLessThanOrEqual(844)
  await expect(bar).toBeVisible()
  expect(await bar.evaluate((el) => getComputedStyle(el).position)).toBe('sticky')
})

test('keyboard focus draws the 2 px Sight-Green outline instead of the browser default', async ({
  page,
}) => {
  await openSettings(page)
  await page.keyboard.press('Tab')
  const focus = await page.evaluate(() => {
    const el = document.activeElement
    const style = getComputedStyle(el)
    return {
      tag: el?.tagName ?? '',
      focusVisible: Boolean(el?.matches?.(':focus-visible')),
      outlineStyle: style.outlineStyle,
      outlineWidth: style.outlineWidth,
      outlineColor: style.outlineColor,
      outlineOffset: style.outlineOffset,
    }
  })
  expect(focus.focusVisible).toBe(true)
  expect(focus.tag).toBe('BUTTON')
  expect(focus.outlineStyle).toBe('solid')
  expect(focus.outlineWidth).toBe('2px')
  expect(focus.outlineColor).toBe('rgb(74, 222, 128)')
  expect(focus.outlineOffset).toBe('2px')
})

test('unit and sync group labels and controls in .field with 16 px field spacing', async ({
  page,
}) => {
  await openSettings(page)
  await openUnit(page)
  await expectFieldGrouping(page, 'unit', 4)

  // A single-mode sync screen adds the shared-secret credential field.
  await page.goto('/')
  await expect(page.locator('.setup-view')).toBeVisible()
  await writeSettings(page, { serverUrl: 'https://sync.example.test', authMode: 'single' })
  await page.reload()
  await expect(page.locator('.setup-view')).toBeVisible()
  await openSettings(page)
  await openSync(page)
  await expandSyncAdvanced(page)
  await page.check('#settings-sync-enabled')
  await expect(page.locator('#settings-sync-secret')).toBeVisible()
  await expectFieldGrouping(page, 'sync', 4)

  // The account flow fields (email + code) are grouped the same way.
  await page.goto('/')
  await expect(page.locator('.setup-view')).toBeVisible()
  await writeSettings(page, { serverUrl: 'https://sync.example.test', authMode: 'multi' })
  await page.unroute('**/api/auth/mode')
  await mockAuthMode(page, 'multi')
  await page.reload()
  await expect(page.locator('.setup-view')).toBeVisible()
  await openSettings(page)
  await openSync(page)
  await expandSyncAdvanced(page)
  await page.check('#settings-sync-enabled')
  const email = page.locator('#settings-auth-email')
  await expect(email).toBeVisible()
  await expect(email).toHaveValue('')
  await expectFieldGrouping(page, 'sync-multi', 4)
})

test('switches are design-system switches, report role=switch and show Sight-Green focus', async ({
  page,
}) => {
  await installVoiceMocks(page, [], { loadedModels: [] })

  await openSettings(page)
  await openVoice(page)

  const voiceRow = page.locator('label.toggle-row', { hasText: 'Spracheingabe' })
  expect((await voiceRow.boundingBox()).height).toBeGreaterThanOrEqual(44)

  // Keyboard focus lands on the switch and draws the shared focus ring.
  await page.keyboard.press('Tab')
  const voiceSwitch = page.getByRole('switch', { name: 'Spracheingabe' })
  await expect(voiceSwitch).toBeFocused()
  await expect(voiceSwitch).toHaveAttribute('aria-checked', 'false')
  const focus = await voiceSwitch.evaluate((el) => {
    const style = getComputedStyle(el)
    return {
      outlineStyle: style.outlineStyle,
      outlineWidth: style.outlineWidth,
      outlineColor: style.outlineColor,
      outlineOffset: style.outlineOffset,
    }
  })
  expect(focus.outlineStyle).toBe('solid')
  expect(focus.outlineWidth).toBe('2px')
  expect(focus.outlineColor).toBe('rgb(74, 222, 128)')
  expect(focus.outlineOffset).toBe('2px')

  const unchecked = await voiceSwitch.evaluate((el) => {
    const style = getComputedStyle(el)
    const rect = el.getBoundingClientRect()
    return {
      appearance: style.appearance,
      width: rect.width,
      height: rect.height,
      background: style.backgroundColor,
    }
  })
  expect(unchecked.appearance).toBe('none')
  expect(Math.round(unchecked.width)).toBe(48)
  expect(Math.round(unchecked.height)).toBe(28)
  expect(unchecked.background).toBe('rgb(31, 41, 55)')

  // page.check keeps working with the custom switch control.
  await page.check('#settings-voice-enabled')
  await expect(voiceSwitch).toHaveAttribute('aria-checked', 'true')
  await expect(voiceSwitch).toBeChecked()
  await expect
    .poll(() =>
      voiceSwitch.evaluate((el) => ({
        appearance: getComputedStyle(el).appearance,
        background: getComputedStyle(el).backgroundColor,
        thumbColor: getComputedStyle(el, '::before').backgroundColor,
      }))
    )
    .toEqual({
      appearance: 'none',
      background: 'rgb(21, 128, 61)',
      thumbColor: 'rgb(255, 255, 255)',
    })

  await openSync(page)
  const syncRow = page.locator('label.toggle-row', { hasText: 'Sync aktivieren' })
  expect((await syncRow.boundingBox()).height).toBeGreaterThanOrEqual(44)
  const syncSwitch = page.getByRole('switch', { name: 'Sync aktivieren' })
  await expect(syncSwitch).toHaveAttribute('aria-checked', 'false')
  await syncSwitch.click()
  await expect(syncSwitch).toHaveAttribute('aria-checked', 'true')
  await expect(syncSwitch).toBeChecked()
  await expect
    .poll(() =>
      syncSwitch.evaluate((el) => ({
        appearance: getComputedStyle(el).appearance,
        background: getComputedStyle(el).backgroundColor,
      }))
    )
    .toEqual({ appearance: 'none', background: 'rgb(21, 128, 61)' })
})

test('loading status uses Sight Green and progress renders dark with Sight-Green accent', async ({
  page,
}) => {
  await installSlowModelDownload(page)
  await openSettings(page)
  await openVoice(page)

  const row = page.locator(`[data-voice-model="${VOICE_MODEL_KEYS.en}"]`)
  await row.locator('[data-voice-action="download"]').click()
  const status = row.locator('[data-voice-status]')
  await expect(status).toContainText('Wird geladen …')
  await expect(status).toHaveClass(/is-loading/)

  const meta = await page.evaluate(() => ({
    metaContent: document.querySelector('meta[name="color-scheme"]')?.getAttribute('content') ?? null,
    rootScheme: getComputedStyle(document.documentElement).colorScheme,
  }))
  expect(meta.metaContent).toBe('dark')
  expect(meta.rootScheme).toBe('dark')

  const loading = await status.evaluate((el) => {
    const parse = (value) => value.match(/[\d.]+/g).slice(0, 3).map(Number)
    const luminance = ([r, g, b]) => {
      const channel = (c) => {
        const s = c / 255
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
      }
      return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b)
    }
    const style = getComputedStyle(el)
    let bgEl = el
    let bg = 'rgba(0, 0, 0, 0)'
    while (bgEl && (bg === 'rgba(0, 0, 0, 0)' || bg === 'transparent')) {
      bg = getComputedStyle(bgEl).backgroundColor
      bgEl = bgEl.parentElement
    }
    const fgL = luminance(parse(style.color))
    const bgL = luminance(parse(bg))
    const [high, low] = fgL > bgL ? [fgL, bgL] : [bgL, fgL]
    return {
      className: el.className,
      color: style.color,
      background: bg,
      contrast: (high + 0.05) / (low + 0.05),
      text: el.textContent,
    }
  })
  expect(loading.className).toContain('is-loading')
  expect(loading.color).toBe('rgb(74, 222, 128)')
  expect(loading.contrast).toBeGreaterThanOrEqual(4.5)
  expect(loading.text).toMatch(/Wird geladen … \d+ %/)

  const progress = await row.locator('progress.voice-model-progress').evaluate((el) => {
    const style = getComputedStyle(el)
    return {
      colorScheme: style.colorScheme,
      accentColor: style.accentColor,
      width: el.getBoundingClientRect().width,
    }
  })
  expect(progress.colorScheme).toBe('dark')
  expect(progress.accentColor).toBe('rgb(74, 222, 128)')
  expect(Math.round(progress.width)).toBe(96)
})

test('failed model download focuses the English alert banner and returns the row to retry', async ({
  page,
}) => {
  await installVoiceMocks(page, [], {
    loadedModels: [],
    modelDownloads: { [VOICE_MODEL_KEYS.en]: { fail: true } },
  })
  await openSettings(page)
  await openVoice(page)

  const row = page.locator(`[data-voice-model="${VOICE_MODEL_KEYS.en}"]`)
  const download = row.locator('[data-voice-action="download"]')
  await expect(download).toHaveText('Herunterladen')
  await expect(download).toHaveClass(/\bbtn-secondary\b/)
  await download.click()

  const banner = page.locator('.error-banner')
  await expect(banner).toBeVisible()
  await expect(banner).toHaveAttribute('role', 'alert')
  await expect(banner).toHaveAttribute('tabindex', '-1')
  await expect(banner).toContainText(
    'The speech model could not be downloaded. Check the connection and try again.'
  )
  await expect(banner).toBeFocused()
  const active = await page.evaluate(() => ({
    tag: document.activeElement?.tagName ?? '',
    className: document.activeElement?.className ?? '',
  }))
  expect(active.tag).not.toBe('BODY')
  expect(active.className).toContain('error-banner')

  // The row returns to the not-loaded state with the secondary retry action.
  await expect(page.locator('.voice-model-status.is-loading')).toHaveCount(0)
  await expect(row.locator('[data-voice-status]')).toHaveText('Nicht geladen')
  await expect(download).toBeVisible()
  await expect(download).toHaveText('Herunterladen')
  await expect(download).toHaveClass(/\bbtn-secondary\b/)
  await expect(download).not.toHaveClass(/\bbtn-primary\b/)
})
