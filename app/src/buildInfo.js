/**
 * Build stamp of the bundle that is actually running.
 *
 * The phone kept showing the old settings behaviour while every Chromium test
 * was green – possibly because the installed PWA still ran an old precached
 * shell. A visible stamp makes that checkable in one glance: it is baked in at
 * build time (`vite.config.js`, define `__WEDGE_BUILD__` = short git HEAD +
 * UTC build time to the minute, `YYYY-MM-DDTHH:MMZ`) and rendered in the
 * settings footer (#build-stamp).
 *
 * Without the define (vitest, a plain source import) it falls back to "dev".
 */
export function getBuildStamp() {
  return typeof __WEDGE_BUILD__ === 'undefined' ? 'dev' : __WEDGE_BUILD__
}
