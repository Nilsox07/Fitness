import { useHasBackBar } from '../TopBar'
import type { CSSProperties, ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { Search, User } from 'lucide-react'
import { openSearch } from '../search/SearchSheet'

/** Runde Knöpfe rechts in der Titelzeile: optional Seitenaktion, Suche, Profil. */
export function HeaderActions({ extra }: { extra?: ReactNode }) {
  const navigate = useNavigate()
  return (
    <div className="flex shrink-0 items-center gap-2">
      {extra}
      <button
        type="button"
        onClick={openSearch}
        aria-label="Suchen"
        className="grid h-11 w-11 place-items-center rounded-full bg-cream text-cocoa transition active:scale-90"
      >
        <Search size={19} />
      </button>
      <button
        type="button"
        onClick={() => navigate('/profile')}
        aria-label="Profil"
        className="grid h-11 w-11 place-items-center rounded-full bg-cream text-cocoa transition active:scale-90"
      >
        <User size={19} />
      </button>
    </div>
  )
}

/**
 * Einheitlicher Kopf aller Tabs: Datum klein, großer Titel, rechts runde Knöpfe (Suche, Profil);
 * eine Seitenaktion (Ziel, Zeitraum …) steht darunter links.
 */
export function TabHeader({
  overline,
  title,
  action,
  icon,
  style,
}: {
  overline?: ReactNode
  title: string
  action?: ReactNode
  /** Zusätzlicher runder Knopf neben Suche/Profil (z. B. „Seite anpassen“) */
  icon?: ReactNode
  style?: CSSProperties
}) {
  // Unter der Zurück-Zeile kein zweiter Statusleisten-Abstand (sonst große Lücke zwischen „Zurück“ und Titel)
  const backBar = useHasBackBar()
  return (
    <header className={backBar ? '' : 'pt-[env(safe-area-inset-top)]'} style={style}>
      <div className="flex items-center justify-between gap-3">
        <p className="tabular min-w-0 truncate text-sm font-medium text-cocoa-light">{overline}</p>
        <HeaderActions extra={icon} />
      </div>
      <div className="mt-0.5 flex items-end justify-between gap-3">
        <h1 className="min-w-0 truncate text-[34px] font-bold leading-[1.1] tracking-[-0.035em]">{title}</h1>
        {action && <div className="shrink-0 pb-0.5">{action}</div>}
      </div>
    </header>
  )
}
