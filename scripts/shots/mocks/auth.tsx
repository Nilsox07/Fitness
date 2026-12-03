// Angemeldeter Test-Nutzer ohne Supabase.
import type { ReactNode } from 'react'

const user = { id: 'u', email: 'test@example.com' }

export function AuthProvider({ children }: { children: ReactNode }) {
  return <>{children}</>
}

export function useAuth() {
  return { session: { user }, user, loading: false, recovery: false, clearRecovery: () => {} } as never
}
