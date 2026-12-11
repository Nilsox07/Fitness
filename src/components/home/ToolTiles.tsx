import type { CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import type { LucideIcon } from 'lucide-react'

export interface ToolTile {
  to: string
  label: string
  sub?: string
  Icon: LucideIcon
}

/** Werkzeuge eines Bereichs als schmale Zeile (eine Ebene tiefer, Zurück oben links). */
export function ToolTiles({ items, style }: { items: ToolTile[]; style?: CSSProperties }) {
  return (
    <nav className={items.length > 3 ? 'grid grid-cols-2 gap-2' : 'flex gap-2'} style={style} aria-label="Werkzeuge">
      {items.map(({ to, label, Icon }) => (
        <Link
          key={to}
          to={to}
          className="flex min-w-0 flex-auto items-center justify-center gap-1 whitespace-nowrap rounded-full bg-cream px-3 py-3 text-[13px] font-semibold text-cocoa transition active:scale-[0.97]"
        >
          <Icon size={15} className="shrink-0 text-cocoa-light" />
          <span>{label}</span>
        </Link>
      ))}
    </nav>
  )
}
