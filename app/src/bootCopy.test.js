import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, it, expect } from 'vitest'
import de from './i18n/locales/de.json'
import en from './i18n/locales/en.json'
import errors from './i18n/locales/errors.json'

/**
 * The boot watchdog is a classic script (CSP forbids inline scripts and module
 * imports there), so it carries its own copy of the boot copy. This test keeps
 * that copy from drifting away from the catalogs: localized shell strings must
 * match `boot.*` in the locale catalog, diagnostic strings (title, cause,
 * escalation, details line) must match the English-only `errors.boot.*` in both
 * language branches.
 */
const BOOT_SOURCE = readFileSync(resolve(process.cwd(), 'public/boot.js'), 'utf8')

function embeddedCopy() {
  const match = BOOT_SOURCE.match(/var COPY = (\{[\s\S]*?\})\n\n  var BOOT_TIMEOUT_MS/)
  if (!match) throw new Error('boot.js no longer exposes a COPY dictionary')
  // The literal is a plain JS object (no functions, no references) by design.
  return new Function(`return ${match[1]}`)()
}

const LOCALIZED_TO_CATALOG = {
  loading: 'loading',
  details: 'details',
  retry: 'retry',
  online: 'online',
  offline: 'offline',
}

const DIAGNOSTIC_TO_CATALOG = {
  title: 'title',
  baseCause: 'baseCause',
  escalatedCause: 'escalatedCause',
  detailsLine: 'detailsLine',
}

const placeholders = (value) => value.replace(/\{\{(\w+)\}\}/g, '{$1}')

describe('boot copy drift', () => {
  const copy = embeddedCopy()

  for (const [language, catalog] of [
    ['de', de],
    ['en', en],
  ]) {
    it(`matches the ${language} catalog for localized shell text`, () => {
      for (const [copyKey, catalogKey] of Object.entries(LOCALIZED_TO_CATALOG)) {
        expect(copy[language][copyKey], `boot.${catalogKey}`).toBe(
          placeholders(catalog.boot[catalogKey])
        )
      }
    })

    it(`uses the English error copy for ${language}`, () => {
      for (const [copyKey, catalogKey] of Object.entries(DIAGNOSTIC_TO_CATALOG)) {
        expect(copy[language][copyKey], `errors.boot.${catalogKey}`).toBe(
          placeholders(errors.boot[catalogKey])
        )
      }
    })
  }

  it('never localizes the failure surface', () => {
    for (const copyKey of Object.keys(DIAGNOSTIC_TO_CATALOG)) {
      expect(copy.de[copyKey], copyKey).toBe(copy.en[copyKey])
    }
  })
})
