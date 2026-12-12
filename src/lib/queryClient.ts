import { QueryClient } from '@tanstack/react-query'

/** localStorage-Schlüssel des persistierten Query-Caches (inkl. pausierter Mutationen). */
export const PERSIST_KEY = 'fitness-rq-cache'

/**
 * Der eine QueryClient der App. Eigenes Modul, damit auch Nicht-Komponenten
 * (z. B. Abmelden/Kontowechsel in `auth.tsx`) den Cache leeren können, ohne
 * `main.tsx` zu importieren (sonst zirkuläre Imports).
 */
/** Datenbank-Fehler (SQLSTATE/PostgREST-Code, z. B. Rechte, Doppelung) – Wiederholen hilft nicht. */
export function isPermanentDbError(error: unknown): boolean {
  const code = (error as { code?: unknown } | null)?.code
  // 08xxx (Verbindung), 53xxx (Ressourcen), 57xxx (Abbruch) sind vorübergehend
  return typeof code === 'string' && /^([0-9A-Z]{5}|PGRST\w+)$/.test(code) && !/^(08|53|57)/.test(code)
}

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 30,
      retry: 2,
    },
    mutations: {
      // Schreibvorgänge bei schwachem Netz mehrfach wiederholen; networkMode
      // 'online' pausiert sie offline und setzt sie fort, sobald wieder
      // Verbindung besteht.
      // nur Netzfehler wiederholen – Datenbank-Fehler sofort melden statt 30 s zu warten
      retry: (count, error) => count < 5 && !isPermanentDbError(error),
      retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 20000),
      networkMode: 'online',
    },
  },
})
