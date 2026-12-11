// Vorschau einzelner Bausteine für Screenshots (Playwright) – ohne Login und ohne Datenbank.
// Start:  node node_modules/vite/bin/vite.js --config scripts/shots/vite.config.mjs
// MOCK_WORKOUTS=1 ersetzt zusätzlich die Training-Hooks (Satz-Zeilen ohne Supabase).
import { defineConfig } from 'vite'
import { fileURLToPath } from 'node:url'

const here = fileURLToPath(new URL('.', import.meta.url))
const repo = fileURLToPath(new URL('../..', import.meta.url))

export default defineConfig({
  root: here,
  publicDir: repo + 'public',
  esbuild: { jsx: 'automatic' },
  css: { postcss: repo },
  resolve: {
    dedupe: ['react', 'react-dom'],
    alias: [
      { find: /^(?:\.\.\/)+lib\/auth$/, replacement: here + 'mocks/auth.tsx' },
      { find: /^\.\/lib\/auth$/, replacement: here + 'mocks/auth.tsx' },
      ...(process.env.MOCK_WORKOUTS
        ? [{ find: /^(?:\.\.\/)+hooks\/useWorkouts$/, replacement: here + 'mocks/workouts.ts' }]
        : []),
    ],
  },
  server: { port: Number(process.env.SHOTS_PORT) || 5211, fs: { allow: [repo] } },
  envDir: repo,
})
