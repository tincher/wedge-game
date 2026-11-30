import { describe, it, expect, beforeAll } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

/**
 * Guards the document Content Security Policy against being "tightened" back
 * into an unsafe one for voice input.
 *
 * vosk-browser 0.0.8 builds its recognizer worker from a `blob:` URL, and a
 * blob worker inherits the document policy. The vendored emscripten worker
 * calls `new Function`, so `script-src` needs `'unsafe-eval'` next to
 * `'wasm-unsafe-eval'`; without it the worker dies with EvalError, the model
 * never starts and voice input is silently deaf (only visible as the
 * model-load error after the bounded wait). See
 * openspec/changes/restore-voice-input/ for the decision and the residual risk.
 *
 * The E2E proof lives in `app/e2e/voice-model.spec.js` and is slow (real
 * 46 MB model); this test is the cheap tripwire that fails on every `npm test`
 * run if the pair disappears.
 *
 * Only the `script-src` directive is asserted: the other directives have their
 * own requirements and must stay free to change.
 */

// jsdom installs its own URL class, which node:fs does not accept, so resolve
// the path from the test file's directory instead of a URL object.
const indexHtmlPath = resolve(import.meta.dirname, '..', 'index.html')

function readScriptSrc() {
  const html = readFileSync(indexHtmlPath, 'utf8')
  const meta = html.match(
    /<meta\s[^>]*http-equiv=["']Content-Security-Policy["'][^>]*>/i
  )?.[0]
  expect(meta, 'index.html must carry a Content-Security-Policy meta tag').toBeTruthy()

  // The policy value itself is full of single quotes ('self'), so match the
  // opening and closing quote explicitly instead of excluding both quote kinds.
  const content =
    meta.match(/content="([^"]*)"/i)?.[1] ?? meta.match(/content='([^']*)'/i)?.[1]
  expect(content).toBeTruthy()

  const directive = content
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith('script-src '))
  expect(directive, 'the policy must declare script-src').toBeTruthy()

  return directive.split(/\s+/).slice(1)
}

describe('document Content Security Policy', () => {
  let scriptSrc

  beforeAll(() => {
    scriptSrc = readScriptSrc()
  })

  it('permits the generated code of the Vosk recognizer worker', () => {
    // Both sources are needed and neither is redundant: 'wasm-unsafe-eval'
    // covers WebAssembly compilation, 'unsafe-eval' covers the worker's
    // new Function. Dropping either breaks voice input on the real device.
    expect(scriptSrc).toContain("'wasm-unsafe-eval'")
    expect(scriptSrc).toContain("'unsafe-eval'")
  })

  it('still forbids inline script in the same directive', () => {
    expect(scriptSrc).not.toContain("'unsafe-inline'")
  })

  it('does not open script-src to remote or wildcard sources', () => {
    const remoteSources = scriptSrc.filter((source) =>
      /^(?:\*|https?:|data:|blob:)/i.test(source) || source.includes('*')
    )
    expect(remoteSources).toEqual([])
  })
})
