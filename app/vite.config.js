import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import { readFileSync } from 'fs'
import { resolve } from 'path'

const useHttps = process.env.HTTPS === 'true'
function loadCert(file) {
  try {
    return readFileSync(resolve(process.cwd(), 'certs', file))
  } catch {
    return undefined
  }
}

export default defineConfig({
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
      registerType: 'autoUpdate',
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,webmanifest}'],
        // vosk-browser bundles the WASM binary inline (~5.5 MB); exclude the
        // main bundle from precache and let the runtime wasm rule handle the rest.
        maximumFileSizeToCacheInBytes: 8 * 1024 * 1024,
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
          },
          {
            src: '/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
          },
        ],
      },
    }),
  ],
})
