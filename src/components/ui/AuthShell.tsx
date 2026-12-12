import type { ReactNode } from 'react'
import { Buddy } from '../buddy/Buddy'
import type { BuddyMood } from '../../lib/buddyMood'

/** Tagline der App (noch ohne App-Namen). */
export const APP_TAGLINE = 'Training & Ernährung – mit deinem Buddy'

/**
 * Vollbild-Willkommen für Anmeldung/Passwort: großer Buddy, darunter Überschrift und
 * Inhalt in weißen Karten auf grauem Grund. Gilt für alle Nutzer
 * (noch nicht eingeloggt → kein Modus bekannt).
 */
export function AuthShell({
  mood = 'happy',
  title,
  subtitle,
  children,
}: {
  mood?: BuddyMood
  title: ReactNode
  subtitle?: ReactNode
  children: ReactNode
}) {
  return (
    <div className="relative h-full overflow-y-auto overflow-x-hidden bg-bg">
      <div className="relative mx-auto flex min-h-full max-w-md flex-col justify-center px-4 pb-[calc(2rem+env(safe-area-inset-bottom))] pt-[calc(2rem+env(safe-area-inset-top))]">
        <div
          className="mb-7 flex flex-col items-center text-center"
          style={{ animation: 'fade-in .35s ease-out backwards' }}
        >
          <Buddy size={120} mood={mood} stage={3} title="Buddy" />
          <h1 className="mt-3 max-w-[19rem] text-[28px] font-bold leading-[1.1] tracking-[-0.035em] text-cocoa">
            {title}
          </h1>
          {subtitle && <p className="mt-1.5 max-w-[20rem] text-sm text-cocoa-light">{subtitle}</p>}
        </div>
        <div style={{ animation: 'fade-in .35s ease-out backwards', animationDelay: '80ms' }}>{children}</div>
      </div>
    </div>
  )
}

/** Hinweis-Box (Fehler dezent rot, Info grün). */
export function AuthNote({ kind, children }: { kind: 'error' | 'info'; children: ReactNode }) {
  return (
    <p
      role={kind === 'error' ? 'alert' : 'status'}
      className={`anim-fade rounded-2xl px-3.5 py-2.5 text-sm ${
        kind === 'error' ? 'bg-red-500/10 text-red-600 dark:text-red-400' : 'bg-cream text-cocoa'
      }`}
    >
      {children}
    </p>
  )
}
