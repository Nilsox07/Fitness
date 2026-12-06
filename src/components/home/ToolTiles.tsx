import type { CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import type { LucideIcon } from 'lucide-react'

export interface ToolTile {
  to: string
  label: string
  sub?: string
  Icon: LucideIcon
}

/** Werkzeuge eines Bereichs als Glas-Kacheln (Symbol, Name, kurzer Hinweis). */
export function ToolTiles({ items, style }: { items: ToolTile[]; style?: CSSProperties }) {
  // Seltener gebraucht: ruhige Textzeile statt weiterer Kacheln
  return (
    <nav className="flex flex-wrap justify-center gap-x-5 gap-y-2 px-1 py-1" style={style} aria-label="Werkzeuge">
      {items.map(({ to, label, Icon }) => (
        <Link
          key={to}
          to={to}
          className="flex min-h-10 items-center gap-1.5 text-[14px] font-semibold text-cocoa-light"
        >
          <Icon size={16} className="text-brand" />
          {label}
        </Link>
      ))}
    </nav>
  )
}
