// Kleine dunkle Kachel (F2 „ink“): ein Highlight weiter unten auf einer Seite – Kennzahl, Aktion oder Tipp.
// Im Dunkelmodus automatisch Graphit (index.css); die Schrift bleibt hell (dark:text-cocoa).

import type { CSSProperties, ReactNode } from 'react'
import { ChevronRight } from 'lucide-react'

/** Klassen der dunklen Kachel – auch für eigene Kacheln (z. B. Raster-Kacheln). */
export const INK_CLS = 'ink rounded-[24px] bg-cocoa p-4 text-bg dark:text-cocoa'

/** Nebentext auf der dunklen Kachel */
export const INK_SUB = 'text-bg/60 dark:text-cocoa-light'

/** Beschriftung oben auf der dunklen Kachel (wie Label, nur hell) */
export function InkLabel({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <span className={`truncate text-[12px] font-semibold uppercase tracking-[0.06em] ${INK_SUB} ${className}`}>
      {children}
    </span>
  )
}

/** Dunkle Kachel mit Beschriftung oben; mit `onClick` ganz tippbar (Pfeil rechts). */
export function Ink({
  label,
  right,
  children,
  onClick,
  className = '',
  style,
}: {
  label: ReactNode
  right?: ReactNode
  children?: ReactNode
  onClick?: () => void
  className?: string
  style?: CSSProperties
}) {
  const Tag = onClick ? 'button' : 'section'
  return (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      style={style}
      className={`${INK_CLS} flex w-full flex-col gap-2 text-left ${onClick ? 'press' : ''} ${className}`}
    >
      <span className="flex min-h-[20px] w-full items-center justify-between gap-2">
        <InkLabel>{label}</InkLabel>
        {right ?? (onClick && <ChevronRight size={15} className={`shrink-0 ${INK_SUB}`} />)}
      </span>
      {children}
    </Tag>
  )
}
