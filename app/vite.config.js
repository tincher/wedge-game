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
        // *.zip: the Vosk model archive (public/models/) is precached with the
        // app shell. Runtime caching alone is not enough for the model: if the
        // iPhone is outside the home network, the server is unreachable and a
        // cache miss ends in a Workbox "no-response" error instead of offline
        // speech input. Precaching guarantees the model is there after the
        // first load at home – same as in airplane mode.
        globPatterns: ['**/*.{js,css,html,ico,png,svg,webmanifest,zip}'],
        // globPatterns never matches "/" (no file extension), so the root URL
        // would only be served offline via the NavigationRoute fallback.
        // Precache it explicitly – on iOS cold starts after a reboot the
        // navigation request should hit the precache, not a route handler.
        additionalManifestEntries: [{ url: '/', revision: null }],
        // vosk-browser bundles the WASM binary inline (~5.5 MB) and the model
        // archive is ~44 MiB; the limit must cover the largest precached file
        // (currently the zip), otherwise workbox-build silently skips it.
        maximumFileSizeToCacheInBytes: 48 * 1024 * 1024,
        // Fallback for /models/ requests that miss the precache (e.g. after
        // iOS evicted the precache but kept this runtime cache). The precache
        // route is registered before this one and normally serves the zip.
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
