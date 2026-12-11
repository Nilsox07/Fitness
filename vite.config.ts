/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { execSync } from 'node:child_process'

// Android-App (Capacitor): ohne Service Worker – die Dateien liegen ohnehin in der App.
const ANDROID = process.env.BUILD_TARGET === 'android'

// Stand der App (Commit + Datum) – steht unten im Profil, damit man alte Installationen erkennt
function buildStamp(): string {
  let hash = (process.env.VERCEL_GIT_COMMIT_SHA || process.env.GITHUB_SHA || '').slice(0, 7)
  try {
    hash ||= execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim()
  } catch {
    /* kein git */
  }
  const d = new Date()
  const date = `${d.getDate()}.${d.getMonth() + 1}.${d.getFullYear()}`
  return hash ? `${hash} · ${date}` : date
}

// https://vitejs.dev/config/
export default defineConfig({
  define: { __BUILD__: JSON.stringify(buildStamp()) },
  plugins: [
    react(),
    !ANDROID &&
    VitePWA({
      registerType: 'autoUpdate',
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.js',
      injectManifest: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2}'],
        // App-Paket ist > 2 MiB (Übungsfiguren, Bibliothek, Charts) – trotzdem offline cachen
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
      },
      includeAssets: ['favicon.svg', 'icon.svg'],
      manifest: {
        name: 'Fitness Tracker',
        short_name: 'Fitness',
        description: 'Tracke deine Gym-Performance: Übungen, Sätze, Auswertung.',
        theme_color: '#0B0F19',
        background_color: '#0B0F19',
        display: 'standalone',
        orientation: 'portrait',
        // Android: App erscheint im Teilen-Menü (TikTok, Instagram, Browser …) → Rezept-Import
        share_target: {
          action: '/share',
          method: 'GET',
          params: { title: 'title', text: 'text', url: 'url' },
        },
        id: '/',
        lang: 'de',
        // PNG 192/512 sind Pflicht, damit Android die App richtig installiert (WebAPK)
        // statt nur eine Verknüpfung anzulegen – sonst gibt es kein Teilen-Menü.
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
        ],
      },
    }),
  ],
  test: {
    globals: true,
    environment: 'node',
    // Arbeitskopien (z. B. .claude/worktrees) nicht mittesten
    exclude: ['**/node_modules/**', '**/dist/**', '.claude/**'],
  },
})
