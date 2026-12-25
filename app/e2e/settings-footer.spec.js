import { test, expect, pinBrowserLanguage } from './helpers/lang.js'
import { openSettings } from './helpers/settings.js'

// The settings footer combines the build stamp, the privacy notice and the
// source code link. The stamp format (minutes) is pinned in
// settings-build-stamp.spec.js; this spec covers the GitHub link and the
// localized footer layout.
test.use({ viewport: { width: 390, height: 844 } })

test('settings footer offers the GitHub link next to the privacy notice', async ({ page }) => {
  await openSettings(page)

  const footer = page.locator('#settings-footer')
  const privacy = footer.locator('#open-privacy')
  const github = footer.locator('#open-github')

  await expect(privacy).toBeVisible()
  await expect(github).toBeVisible()
  await expect(github).toHaveText('GitHub')
  await expect(github).toHaveAttribute('href', 'https://github.com/tincher/wedge-game')
  await expect(github).toHaveAttribute('target', '_blank')
  await expect(github).toHaveAttribute('rel', 'noopener noreferrer')
  await expect(github).toHaveAttribute(
    'aria-label',
    'Quellcode auf GitHub öffnen (öffnet in neuem Tab)'
  )

  // DOM order: the privacy link stays first, the source link follows it.
  const links = await footer.locator('button, a').evaluateAll((els) => els.map((el) => el.id))
  expect(links).toEqual(['open-privacy', 'open-github'])
})

test('English footer localizes the GitHub link label', async ({ page }) => {
  await pinBrowserLanguage(page, 'en-US')
  await page.goto('/')
  await page.getByRole('button', { name: 'Settings' }).click()
  await expect(page.locator('.settings-index-view')).toBeVisible()

  const github = page.locator('#settings-footer #open-github')
  await expect(github).toBeVisible()
  await expect(github).toHaveText('GitHub')
  await expect(github).toHaveAttribute('href', 'https://github.com/tincher/wedge-game')
  await expect(github).toHaveAttribute(
    'aria-label',
    'Open source code on GitHub (opens in a new tab)'
  )
  await expect(page.locator('#settings-footer #open-privacy')).toHaveText('Privacy')
})

for (const config of [
  { label: '320x568', width: 320, height: 568, rootPx: null },
  { label: '390x844 root 32px', width: 390, height: 844, rootPx: 32 },
]) {
  test(`footer links stay visible and inside the viewport at ${config.label}`, async ({ page }) => {
    await page.setViewportSize({ width: config.width, height: config.height })
    await openSettings(page)
    if (config.rootPx) {
      await page.evaluate((px) => {
        document.documentElement.style.fontSize = `${px}px`
      }, config.rootPx)
    }

    const metrics = await page.evaluate(() => {
      const footer = document.querySelector('#settings-footer')
      const rect = (el) => {
        const r = el.getBoundingClientRect()
        return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height }
      }
      return {
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
        footer: rect(footer),
        privacy: rect(footer.querySelector('#open-privacy')),
        github: rect(footer.querySelector('#open-github')),
      }
    })

    expect(metrics.scrollWidth).toBe(metrics.clientWidth)
    for (const [name, box] of [
      ['privacy', metrics.privacy],
      ['github', metrics.github],
    ]) {
      expect(box.width, `${name}: width`).toBeGreaterThan(0)
      expect(box.height, `${name}: height`).toBeGreaterThanOrEqual(44)
      expect(box.left, `${name}: left`).toBeGreaterThanOrEqual(-1)
      expect(box.right, `${name}: right`).toBeLessThanOrEqual(metrics.clientWidth + 1)
      expect(box.top, `${name}: top`).toBeGreaterThanOrEqual(metrics.footer.top - 1)
      expect(box.bottom, `${name}: bottom`).toBeLessThanOrEqual(metrics.footer.bottom + 1)
    }
  })
}
