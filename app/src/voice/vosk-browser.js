/**
 * Lazy entry point for the Vosk speech bundle.
 *
 * This file exists for one build reason: the ASR code is imported with
 * `import('./vosk-browser.js')` instead of `import('vosk-browser')`, so the
 * emitted lazy chunk keeps the stable, documented name `vosk-browser-<hash>.js`
 * (the package's own entry is `dist/vosk.js`, which would name the chunk
 * `vosk-<hash>.js`). The build check and the offline precache check refer to
 * that prefix.
 *
 * Never import this module statically from the app shell: it pulls in the
 * ~13 MB WASM recognizer. Only asr.js may load it, on demand.
 */
export { createModel } from 'vosk-browser'
