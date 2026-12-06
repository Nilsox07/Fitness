// Die ganze App mit Test-Nutzer. Route per ?route=/today, Daten kommen aus app.cjs (abgefangene Supabase-Aufrufe).
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import '../../../src/index.css'
import App from '../../../src/App'
import { ThemeProvider } from '../../../src/lib/theme'
import { PrefsProvider } from '../../../src/lib/prefs'
import { registerMutationDefaults } from '../../../src/lib/mutationDefaults'
import { queryClient } from '../../../src/lib/queryClient'

registerMutationDefaults(queryClient)
sessionStorage.setItem('splash_shown', '1')
const route = new URLSearchParams(location.search).get('route') ?? '/today'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <PrefsProvider>
          <MemoryRouter initialEntries={[route]}>
            <App />
          </MemoryRouter>
        </PrefsProvider>
      </ThemeProvider>
    </QueryClientProvider>
  </StrictMode>,
)
