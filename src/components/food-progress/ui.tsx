import type { CSSProperties, ReactNode } from 'react'
import { ProgressSwitch } from '../ProgressSwitch'
import { InfoTip } from '../ui/InfoTip'

/** Großer Seitentitel mit gedämpfter Unterzeile (wie auf den neuen Startseiten). */
export function PageHeader({ title, subtitle, style }: { title: string; subtitle?: ReactNode; style?: CSSProperties }) {
  return (
    <header style={style} className="space-y-3">
      <div>
        <h1 className="text-[34px] font-bold leading-[1.1] tracking-[-0.035em]">{title}</h1>
        {subtitle && <p className="tabular mt-0.5 text-sm text-cocoa-light">{subtitle}</p>}
      </div>
      {/* Wie bei Fitness: Titel oben, darunter der Umschalter Tage | Statistik */}
      <ProgressSwitch />
    </header>
  )
}

/** Kleine Abschnittsüberschrift in Versalien. */
export function SectionTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-1.5 flex items-baseline justify-between gap-2 px-1">
      <h2 className="text-xs font-semibold uppercase tracking-wide text-cocoa-muted">{children}</h2>
      {right && <span className="tabular text-xs text-cocoa-muted">{right}</span>}
    </div>
  )
}

/** Kartenbeschriftung wie `Label`, mit (i): die Erklärung erscheint erst beim Antippen. */
export function TipLabel({
  children,
  info,
  className = 'min-w-0 flex-1 text-cocoa-muted',
}: {
  children: ReactNode
  info: ReactNode
  className?: string
}) {
  return (
    <InfoTip className={className} info={info}>
      <span className="text-[12px] font-semibold uppercase tracking-[0.06em]">{children}</span>
    </InfoTip>
  )
}
