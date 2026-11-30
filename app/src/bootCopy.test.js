import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, it, expect } from 'vitest'
import de from './i18n/locales/de.json'
import en from './i18n/locales/en.json'

/**
 * The boot watchdog is a classic script (CSP forbids inline scripts and module
 * imports there), so it carries its own copy of the boot copy. This test keeps
 * that copy from drifting away from the catalogs: every `boot.*` string must
 * match the embedded dictionary in `public/boot.js`.
 */
const BOOT_SOURCE = readFileSync(resolve(process.cwd(), 'public/boot.js'), 'utf8')

function embeddedCopy() {
  const match = BOOT_SOURCE.match(/var COPY = (\{[\s\S]*?\})\n\n  var BOOT_TIMEOUT_MS/)
  if (!match) throw new Error('boot.js no longer exposes a COPY dictionary')
  // The literal is a plain JS object (no functions, no references) by design.
  return new Function(`return ${match[1]}`)()
}

const CATALOG_TO_COPY = {
  loading: 'loading',
  details: 'details',
  retry: 'retry',
  title: 'title',
  baseCause: 'baseCause',
  escalatedCause: 'escalatedCause',
  detailsLine: 'detailsLine',
  online: 'online',
  offline: 'offline',
}

describe('boot copy drift', () => {
  const copy = embeddedCopy()

  for (const [language, catalog] of [
    ['de', de],
    ['en', en],
  ]) {
    it(`matches the ${language} catalog`, () => {
      for (const [copyKey, catalogKey] of Object.entries(CATALOG_TO_COPY)) {
        const catalogValue = catalog.boot[catalogKey].replace(/\{\{(\w+)\}\}/g, '{$1}')
        expect(copy[language][copyKey], `boot.${catalogKey}`).toBe(catalogValue)
      }
    })
  }
})
