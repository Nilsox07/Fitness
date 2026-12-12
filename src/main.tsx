import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client'
import { defaultShouldDehydrateQuery } from '@tanstack/react-query'
import { createSyncStoragePersister } from '@tanstack/query-sync-storage-persister'
import { BrowserRouter } from 'react-router-dom'
import '@fontsource-variable/geist'
import App from './App'
import { AuthProvider } from './lib/auth'
import { ThemeProvider } from './lib/theme'
import { PrefsProvider } from './lib/prefs'
import { registerMutationDefaults } from './lib/mutationDefaults'
import { applyAccent, getAccentId, getDarkStyle } from './lib/cosmetics'
import { PERSIST_KEY, queryClient } from './lib/queryClient'
import { ErrorBoundary } from './components/ErrorBoundary'
import './index.css'

// Freigeschaltete Akzentfarbe anwenden, bevor die App rendert.
applyAccent(getAccentId())
document.documentElement.classList.toggle('midnight', getDarkStyle() === 'midnight')

// Wenn ein neuer Service Worker die Kontrolle übernimmt (nach einem Update),
// die Seite EINMAL neu laden. So landet man nie in einem halb aktualisierten
// Zustand (neues HTML, aber altes/fehlendes CSS → „nur HTML").
// - Erstinstallation (vorher kein Controller): kein Reload nötig — die Seite
//   kam gerade frisch vom Netz.
// - Nicht mitten in der Benutzung neu laden (z. B. während eines Trainings):
//   das Update wird vorgemerkt und erst angewendet, sobald die App in den
//   Hintergrund geht (visibilitychange → hidden).
if ('serviceWorker' in navigator) {
  let hasController = Boolean(navigator.serviceWorker.controller)
  let updateReady = false
  let reloaded = false
  // Frisch gestartet (z. B. über das Teilen-Menü) und noch nichts getan → sofort
  // auf die neue Version wechseln statt die alte bis zum nächsten Start zu zeigen.
  const startedAt = Date.now()
  const freshStart = () => Date.now() - startedAt < 15000 && queryClient.isMutating() === 0
  const tryReload = () => {
    if (reloaded || !updateReady) return
    if (document.visibilityState !== 'hidden' && !freshStart()) return
    // Laufende Schreibvorgänge nicht abwürgen — beim nächsten Verstecken erneut.
    if (queryClient.isMutating() > 0) return
    reloaded = true
    window.location.reload()
  }
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hasController) {
      hasController = true
      return
    }
    updateReady = true
    setTimeout(tryReload, 700)
  })
  document.addEventListener('visibilitychange', () => {
    // Kurz warten, damit der (gedrosselte) Cache-Persister noch schreiben kann.
    if (updateReady && document.visibilityState === 'hidden') setTimeout(tryReload, 700)
    // Installierte Apps bleiben oft lange im Speicher und laden nie neu →
    // beim Zurückkehren aktiv nach einer neuen Version fragen.
    if (document.visibilityState === 'visible') {
      navigator.serviceWorker
        .getRegistration()
        .then((r) => r?.update())
        .catch(() => {})
    }
  })
}

// Wiederaufnehmbare Schreibvorgänge registrieren, BEVOR der persistierte Cache
// eingespielt wird — sonst könnten pausierte Mutationen nach Reload keine
// mutationFn finden.
registerMutationDefaults(queryClient)

// Cache (inkl. offline-pausierter Schreibvorgänge) auf der Platte sichern, damit
// im Gym erfasste Sätze auch einen App-Neustart überstehen.
const persister = createSyncStoragePersister({
  storage: window.localStorage,
  key: PERSIST_KEY,
  throttleTime: 500,
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <PersistQueryClientProvider
        client={queryClient}
        persistOptions={{
          persister,
          maxAge: 1000 * 60 * 60 * 24 * 14, // 14 Tage
          buster: 'v1',
          dehydrateOptions: {
            // Pausierte (offline) Mutationen mitsichern, damit sie fortgesetzt werden.
            // Nur solche mit hinterlegter Funktion (Training) – andere ließen sich nach dem Neustart nicht fortsetzen.
            shouldDehydrateMutation: (m) => m.state.isPaused && !!m.options.mutationKey,
            // Kurzlebige Daten (z. B. ablaufende Foto-Links) nicht auf die Platte
            shouldDehydrateQuery: (q) => defaultShouldDehydrateQuery(q) && q.meta?.persist !== false,
          },
        }}
        onSuccess={() => {
          // Nach dem Wiederherstellen die offline gepufferten Schreibvorgänge senden.
          queryClient.resumePausedMutations()
        }}
      >
        <ThemeProvider>
          <PrefsProvider>
            <AuthProvider>
              <BrowserRouter>
                <App />
              </BrowserRouter>
            </AuthProvider>
          </PrefsProvider>
        </ThemeProvider>
      </PersistQueryClientProvider>
    </ErrorBoundary>
  </StrictMode>,
)
