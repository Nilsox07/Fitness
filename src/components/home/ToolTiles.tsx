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
  return (
    <nav
      className={`grid gap-2.5 ${items.length === 4 ? 'grid-cols-2' : items.length === 2 ? 'grid-cols-2' : 'grid-cols-3'}`}
      style={style}
      aria-label="Werkzeuge"
    >
      {items.map(({ to, label, sub, Icon }, i) => (
        <Link
          key={to}
          to={to}
          className="glass flex min-w-0 flex-col items-start gap-2 rounded-[22px] p-3.5 text-cocoa"
          style={{ animation: `review-rise .45s ${0.1 + i * 0.06}s both` }}
        >
          <span className="grid h-9 w-9 place-items-center rounded-[12px] bg-brand/10 text-brand">
            <Icon size={18} />
          </span>
          <span className="w-full min-w-0">
            <span className="block truncate text-[14px] font-bold">{label}</span>
            {sub && <span className="block truncate text-[11px] text-cocoa-light">{sub}</span>}
          </span>
        </Link>
      ))}
    </nav>
  )
}
