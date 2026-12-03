// Rahmen für Vorschau-Seiten: Styles, Hell/Dunkel (#dark in der URL), Query-Cache, Router, Prefs.
import type { ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import '../../src/index.css'
import { PrefsProvider } from '../../src/lib/prefs'
import { normalizePrefs } from '../../src/lib/userPrefs'

if (location.hash.includes('dark')) document.documentElement.classList.add('dark')

export const qc = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } })
qc.setQueryData(['user_prefs', 'u'], { prefs: normalizePrefs({ onboarded: true }), source: 'db' })

/** Seite rendern; `seed` füllt vorher den Query-Cache (z. B. qc.setQueryData([...], daten)). */
export function show(node: ReactNode, seed?: (c: QueryClient) => void) {
  seed?.(qc)
  createRoot(document.getElementById('root')!).render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <PrefsProvider>
          <div style={{ padding: 16, maxWidth: 390 }} className="min-h-screen space-y-3 bg-bg">
            {node}
          </div>
        </PrefsProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}
