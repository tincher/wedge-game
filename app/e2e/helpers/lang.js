import { test as base, expect } from '@playwright/test'

/**
 * Deterministic UI language for the E2E suite.
 *
 * The app follows the browser language on its first start (`de*` → German,
 * everything else English). Every existing spec asserts German copy, so the
 * default fixture pins the browser language to German before the first render.
 * That keeps the suite independent of the runner's locale and of the machine
 * running it.
 *
 * Specs that need another language call `pinBrowserLanguage(page, 'en-US')`
 * inside the test (its init script runs after the fixture's, so the explicit
 * choice wins) – see `i18n.spec.js`.
 */

/** Registers a browser-language override before any page script runs. */
export async function pinBrowserLanguage(page, language) {
  await page.addInitScript((lang) => {
    Object.defineProperty(navigator, 'language', {
      get: () => lang,
      configurable: true,
    })
    Object.defineProperty(navigator, 'languages', {
      get: () => [lang],
      configurable: true,
    })
  }, language)
}

/** Pins the browser language to German (the suite's assertion language). */
export function pinGerman(page) {
  return pinBrowserLanguage(page, 'de-DE')
}

// Auto fixture: runs before every test body, i.e. before its first `goto`.
export const test = base.extend({
  languagePinning: [
    async ({ page }, use) => {
      await pinGerman(page)
      await use()
    },
    { auto: true },
  ],
})

export { expect }
