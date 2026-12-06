import { useHasBackBar } from '../TopBar'
import type { CSSProperties, ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { Search, User } from 'lucide-react'
import { openSearch } from '../search/SearchSheet'

/** Suche und Profil – rechts in der Titelzeile (Buddy schwebt unten rechts über der Menüleiste). */
export function HeaderActions() {
  const navigate = useNavigate()
  return (
    <div className="flex shrink-0 items-center gap-2">
      <button
        type="button"
        onClick={openSearch}
        aria-label="Suchen"
        className="glass grid h-11 w-11 place-items-center rounded-[15px] text-cocoa"
      >
        <Search size={18} />
      </button>
      <button
        type="button"
        onClick={() => navigate('/profile')}
        aria-label="Profil"
        className="glass grid h-11 w-11 place-items-center rounded-[15px] text-cocoa"
      >
        <User size={18} />
      </button>
    </div>
  )
}

/**
 * Einheitlicher Kopf aller vier Tabs:
 *   Zeile 1: Datum/Untertitel · rechts Buddy & Profil
 *   Zeile 2: großer Tab-Name · rechts die Aktion der Seite (Ziel, Zeitraum, …)
 */
export function TabHeader({
  overline,
  title,
  action,
  style,
}: {
  overline?: ReactNode
  title: string
  action?: ReactNode
  style?: CSSProperties
}) {
  // Unter der Zurück-Zeile kein zweiter Statusleisten-Abstand (sonst große Lücke zwischen „Zurück“ und Titel)
  const backBar = useHasBackBar()
  return (
    <header className={`${backBar ? '' : 'pt-[env(safe-area-inset-top)]'}`} style={style}>
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="tabular truncate text-[13px] font-medium text-cocoa-light">{overline}</p>
          <h1 className="truncate text-[30px] font-extrabold leading-tight tracking-[-0.03em]">{title}</h1>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {action}
          <HeaderActions />
        </div>
      </div>
    </header>
  )
}
