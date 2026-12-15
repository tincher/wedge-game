import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import { readFileSync } from 'fs'
import { resolve } from 'path'
import { execSync } from 'child_process'

// Build stamp: short git HEAD + UTC build time, baked into the bundle. The
// settings footer shows it, so a device that still runs an old precached shell
// can be recognised in one glance (see src/buildInfo.js).
//
// Precedence: WEDGE_BUILD_STAMP (trimmed, used verbatim) -> git HEAD + UTC ->
// "unknown". Docker contexts have no .git (.dockerignore), so the image build
// cannot read HEAD itself; scripts/docker-build.sh passes the stamp in as a
// build arg instead. An empty value falls through to the git path, so plain
// `npm run build` and `docker compose build` behave as before.
function readEnvStamp() {
  const value = process.env.WEDGE_BUILD_STAMP?.trim()
  return value ? value : null
}

function readGitHead() {
  try {
    return execSync('git rev-parse --short HEAD', {
      stdio: ['ignore', 'pipe', 'ignore'],
    })
      .toString()
      .trim()
  } catch {
    return 'unknown'
  }
}

const buildStamp = readEnvStamp() ?? `${readGitHead()} ${new Date().toISOString()}`

// Privacy notice identity: build-time only, never committed (public repo) and
// never read by the server. scripts/check-legal-config.sh guards container
// builds; development builds fall back to localized placeholders.
const legalConfig = {
  name: process.env.WEDGE_LEGAL_NAME ?? '',
  street: process.env.WEDGE_LEGAL_STREET ?? '',
  postalCode: process.env.WEDGE_LEGAL_POSTAL_CODE ?? '',
  city: process.env.WEDGE_LEGAL_CITY ?? '',
  country: process.env.WEDGE_LEGAL_COUNTRY ?? '',
  email: process.env.WEDGE_LEGAL_EMAIL ?? '',
  updated: process.env.WEDGE_LEGAL_UPDATED ?? '',
}

const useHttps = process.env.HTTPS === 'true'
function loadCert(file) {
  try {
    return readFileSync(resolve(process.cwd(), 'certs', file))
  } catch {
    return undefined
  }
}

// Pin browserslist targets explicitly. Without this, browserslist walks up
// from the project root looking for a config (browserslist / .browserslistrc /
// package.json#"browserslist") and can die with EPERM on directories it may
// not stat (observed: $HOME/package.json on macOS in a sandboxed shell).
// During `vite build`, workbox-build runs browserslist while bundling the
// generated service worker – a failure there aborts the build with
// "Unable to write the service worker file" and NO sw.js is emitted, which
// silently disables offline support (the app then fails in airplane mode).
process.env.BROWSERSLIST = process.env.BROWSERSLIST || '>= 0.5%, last 2 versions, not dead'

export default defineConfig({
  define: {
    __WEDGE_BUILD__: JSON.stringify(buildStamp),
    __WEDGE_LEGAL__: JSON.stringify(legalConfig),
  },
  server: useHttps
    ? {
        https: {
          key: loadCert('key.pem'),
          cert: loadCert('cert.pem'),
        },
      }
    : undefined,
  preview: useHttps
    ? {
        https: {
          key: loadCert('key.pem'),
          cert: loadCert('cert.pem'),
        },
      }
    : undefined,
  plugins: [
    VitePWA({
      // main.js registers /sw.js itself with updateViaCache: 'none' (see
      // src/main.js); disable the generated registerSW.js so there is exactly
      // one registration path.
      injectRegister: false,
      workbox: {
        // Single self-contained sw.js with the Workbox runtime inlined.
        // The default (inlineWorkboxRuntime: false) makes sw.js pull in a
        // separate workbox-<hash>.js via importScripts(). iOS Safari does not
        // reliably cache importScripts()'d files for home-screen PWAs, so a
        // cold start in airplane mode after the app was killed fails with
        // "Safari kann die Seite nicht öffnen" even though all precache entries
        // are stored. One file avoids that class of bugs entirely.
        inlineWorkboxRuntime: true,
        // Engine-only precache: the app shell and the vosk-browser bundle
        // (WASM inlined) are precached. Speech model archives (*.zip) are NOT:
        // they are explicit user downloads from the settings model list and
        // live only in the runtime cache below.
        globPatterns: ['**/*.{js,css,html,ico,png,svg,webmanifest}'],
        // globPatterns never matches "/" (no file extension), so the root URL
        // would only be served offline via the NavigationRoute fallback.
        // Precache it explicitly – on iOS cold starts after a reboot the
        // navigation request should hit the precache, not a route handler.
        additionalManifestEntries: [{ url: '/', revision: null }],
        // vosk-browser bundles the WASM binary inline (~5.5 MB); the limit must
        // cover the engine chunk, otherwise workbox-build silently skips it.
        maximumFileSizeToCacheInBytes: 16 * 1024 * 1024,
        // Downloaded model archives stay in `vosk-models` (shared with the
        // explicit download in asr.js): CacheFirst serves them offline after
        // the user's download, and the service worker also stores the fetched
        // archive for the Vosk worker's re-request.
        runtimeCaching: [
          {
            urlPattern: /\/models\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'vosk-models',
              expiration: {
                maxEntries: 10,
                maxAgeSeconds: 60 * 60 * 24 * 365,
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
          {
            urlPattern: /\.wasm$/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'wasm-binaries',
              expiration: {
                maxEntries: 10,
                maxAgeSeconds: 60 * 60 * 24 * 365,
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
        ],
      },
      manifest: {
        name: 'Wedge Game',
        short_name: 'Wedge Game',
        description: 'Offline-first Golf-Distanztraining',
        theme_color: '#1a1a1a',
        background_color: '#1a1a1a',
        display: 'standalone',
        start_url: '/',
        scope: '/',
        id: '/',
        icons: [
          {
            src: '/icon-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any',
          },
        ],
      },
    }),
  ],
})
