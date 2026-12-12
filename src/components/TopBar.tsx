import { useLocation, useNavigate } from 'react-router-dom'
import { ChevronLeft } from 'lucide-react'
import { historyIndex, previousNav, type NavEntry } from '../lib/navHistory'

/** Bereich (Tab) bzw. übergeordnete Seite zur aktuellen Route – für Titel und Zurück-Pfeil. */
type NavInfo = { title: string; back?: { to: string; label: string } }

export function navInfo(pathname: string, search = ''): NavInfo {
  if (pathname === '/plans' && /[?&](edit|rhythm|program)=/.test(search))
    return { title: 'Plan', back: { to: '/plans', label: 'Pläne' } }
  if (pathname === '/today') return { title: /view=fortschritt/.test(search) ? 'Fortschritt' : 'Heute' }
  if (pathname.startsWith('/cardio/')) return { title: 'Aktivität', back: { to: '/cardio', label: 'Ausdauer' } }
  // Training-Auswertungen gehören zu Training › Verlauf …
  if (['/analytics', '/history', '/cardio'].includes(pathname))
    return { title: 'Verlauf', back: { to: '/?view=verlauf', label: 'Verlauf' } }
  // … Körper, Schlaf, Herz & Co. zu Heute › Fortschritt
  if (['/sleep', '/vitals', '/badges', '/body', '/cycle', '/insights', '/journal'].includes(pathname))
    return { title: 'Fortschritt', back: { to: '/today?view=fortschritt', label: 'Fortschritt' } }
  if (pathname === '/nutrition')
    return { title: /view=planen/.test(search) ? 'Planen' : /view=woche/.test(search) ? 'Auswertung' : 'Ernährung' }
  if (pathname === '/recipes') return { title: 'Rezepte', back: { to: '/nutrition?view=planen', label: 'Planen' } }
  if (pathname === '/shopping') return { title: 'Wochenplan', back: { to: '/nutrition?view=planen', label: 'Planen' } }
  if (pathname === '/') return { title: /view=verlauf/.test(search) ? 'Verlauf' : 'Training' }
  if (pathname === '/plans') return { title: 'Pläne', back: { to: '/', label: 'Training' } }
  if (pathname === '/exercises') return { title: 'Übungen', back: { to: '/', label: 'Training' } }
  if (pathname.startsWith('/exercises/')) return { title: 'Übung', back: { to: '/exercises', label: 'Übungen' } }
  if (pathname === '/quick') return { title: 'Home-Workout', back: { to: '/', label: 'Training' } }
  if (pathname === '/social') return { title: 'Community' }
  if (pathname === '/feed') return { title: 'Aktivitäten', back: { to: '/social', label: 'Community' } }
  if (pathname === '/profile') return { title: 'Profil', back: { to: '', label: 'Zurück' } }
  return { title: '' }
}

/**
 * Schmale Zurück-Zeile – nur auf Unterseiten (Rezepte, Pläne, Verlauf, Profil …).
 * Hauptseiten haben keine eigene Leiste: Buddy & Profil sitzen dort in der
 * Titelzeile (TabHeader), damit der Inhalt höher beginnt.
 */
/** Elternseite für die Zurück-Zeile (null = Hauptseite ohne Zurück-Zeile). */
function parentOf(pathname: string, search: string) {
  // Profil-Unterseiten (?s=…) gehen zurück zur Profil-Übersicht
  return pathname === '/profile' && search.includes('s=')
    ? { to: '/profile', label: 'Profil' }
    : navInfo(pathname, search).back
}

/** Zeigt die aktuelle Seite die Zurück-Zeile? Dann deckt die schon den Statusleisten-Abstand ab. */
export function useHasBackBar(): boolean {
  const { pathname, search } = useLocation()
  return !!parentOf(pathname, search)
}

export function TopBar() {
  const navigate = useNavigate()
  const { pathname, search } = useLocation()
  const parent = parentOf(pathname, search)
  if (!parent) return null
  // Zurück dorthin, wo man herkam (Verlauf) – sonst zur Elternseite
  const prev = previousNav(historyIndex(), { pathname, search })
  const prevLabel = prev ? backLabel(prev) : null

  return (
    <header className="sticky top-0 z-20 bg-bg/85 px-4 pt-[env(safe-area-inset-top)] backdrop-blur-md">
      <div className="flex items-center py-1.5">
        <button
          type="button"
          onClick={() => (prev ? navigate(-1) : parent.to ? navigate(parent.to, { replace: true }) : navigate(-1))}
          className="flex min-w-0 items-center gap-2.5 py-1 pr-3 text-[15px] font-semibold text-cocoa transition active:opacity-60"
        >
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-cream">
            <ChevronLeft size={21} strokeWidth={2.4} className="-ml-0.5" />
          </span>
          <span className="truncate">{prevLabel ?? parent.label}</span>
        </button>
      </div>
    </header>
  )
}

/** Beschriftung für „Zurück zu …“ aus der vorherigen Seite. */
function backLabel(prev: NavEntry): string {
  if (prev.pathname === '/profile') return 'Profil'
  const t = navInfo(prev.pathname, prev.search).title
  return t || 'Zurück'
}
