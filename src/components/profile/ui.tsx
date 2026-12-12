import type { CSSProperties, ReactNode } from 'react'
import { ChevronLeft, ChevronRight, type LucideIcon } from 'lucide-react'

/** Schalter: an = success (folgt der App-Farbe), aus = sand-dark. */
export function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean
  onChange: (v: boolean) => void
  label?: string
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative h-7 w-12 shrink-0 rounded-full transition-colors duration-200 before:absolute before:-inset-2 before:content-[''] ${
        checked ? 'bg-success' : 'bg-sand-dark'
      }`}
    >
      <span
        className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow-sm transition-all duration-300 ease-[cubic-bezier(0.3,1.3,0.5,1)] ${
          checked ? 'left-[22px]' : 'left-0.5'
        }`}
      />
    </button>
  )
}

/** Segment-Schalter (F2): Kapsel-Spur, aktiver Teil schwarz wie `ViewSwitch`. */
export const SEG_TRACK = 'grid gap-1 rounded-[14px] bg-sand p-1'
export const segBtn = (active: boolean, size = 'text-sm') =>
  `min-h-[40px] rounded-[10px] px-2 py-1.5 ${size} font-semibold transition-colors duration-200 ${
    active ? 'bg-cocoa text-bg' : 'text-cocoa-light'
  }`
export const TILE = 'btn gap-1.5 bg-sand text-cocoa'

/** Gruppierte Liste (F2): Beschriftung, weiße Karte, Zeilen mit Haarlinien. */
export function Group({
  title,
  children,
  footer,
  style,
}: {
  title?: string
  children: ReactNode
  footer?: ReactNode
  style?: CSSProperties
}) {
  return (
    <section className="space-y-2" style={style}>
      {title && (
        <h2 className="px-1 text-[12px] font-semibold uppercase tracking-[0.06em] text-cocoa-muted">{title}</h2>
      )}
      <div className="divide-y divide-sand-dark/40 overflow-hidden rounded-[24px] bg-cream">{children}</div>
      {footer && <p className="px-1 text-xs leading-relaxed text-cocoa-muted">{footer}</p>}
    </section>
  )
}

/** Farbton der Icon-Kachel (wie iOS-Einstellungen, aber mit App-Tokens). */
export type RowTint = 'brand' | 'success' | 'gold' | 'sky' | 'violet' | 'neutral'

const TINT: Record<RowTint, string> = {
  brand: 'bg-sand text-cocoa',
  success: 'bg-sand text-cocoa',
  gold: 'bg-sand text-cocoa',
  sky: 'bg-sand text-cocoa',
  violet: 'bg-sand text-cocoa',
  neutral: 'bg-sand text-cocoa-light',
}

/** Neutrale Icon-Kachel für Listenzeilen. */
export function IconTile({ icon: Icon, tint = 'brand' }: { icon: LucideIcon; tint?: RowTint }) {
  return (
    <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-[12px] ${TINT[tint]}`}>
      <Icon size={18} strokeWidth={2.2} />
    </span>
  )
}

/**
 * Listenzeile: Icon-Kachel + Label (+ Hinweis) + optionaler Wert rechts.
 * Mit `onClick` → tippbare Zeile mit Chevron; sonst `trailing` (z. B. Toggle).
 */
export function Row({
  icon: Icon,
  tint = 'brand',
  label,
  hint,
  value,
  onClick,
  trailing,
  danger,
  chevron = true,
}: {
  icon?: LucideIcon
  tint?: RowTint
  label: string
  hint?: string
  value?: ReactNode
  onClick?: () => void
  trailing?: ReactNode
  danger?: boolean
  /** Pfeil rechts bei tippbaren Zeilen (aus, wenn `trailing` schon die Aktion zeigt) */
  chevron?: boolean
}) {
  const inner = (
    <>
      {Icon &&
        (danger ? (
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[12px] bg-sand text-red-500 dark:text-red-400">
            <Icon size={18} strokeWidth={2.2} />
          </span>
        ) : (
          <IconTile icon={Icon} tint={tint} />
        ))}
      <div className="min-w-0 flex-1">
        <div
          className={`text-[15px] font-semibold leading-snug ${danger ? 'text-red-500 dark:text-red-400' : 'text-cocoa'}`}
        >
          {label}
        </div>
        {hint && <div className="text-xs leading-snug text-cocoa-light">{hint}</div>}
      </div>
      {value != null && value !== '' && (
        <span className="tabular min-w-0 max-w-[40%] truncate text-right text-[15px] text-cocoa-light">{value}</span>
      )}
      {trailing}
      {onClick && !danger && chevron && <ChevronRight size={16} className="shrink-0 text-cocoa-muted" />}
    </>
  )
  const cls = 'flex min-h-[3.5rem] w-full items-center gap-3 px-4 py-2.5 text-left'
  return onClick ? (
    <button type="button" onClick={onClick} className={`${cls} transition-colors duration-150 active:bg-sand/60`}>
      {inner}
    </button>
  ) : (
    <div className={cls}>{inner}</div>
  )
}

/** Kopfzeile einer Unterseite: großer Titel (+ eine Zeile darunter); Zurück steht oben in der Leiste. */
export function SubHeader({
  title,
  subtitle,
  onBack,
}: {
  title: string
  subtitle?: ReactNode
  /** Eigener Zurück-Knopf (neue App: Zurück steht oben in der Leiste) */
  onBack?: () => void
}) {
  return (
    <header className="flex items-center gap-3">
      {onBack && (
        <button
          type="button"
          className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-cream text-cocoa transition active:scale-90"
          onClick={onBack}
          aria-label="Zurück"
        >
          <ChevronLeft size={20} />
        </button>
      )}
      <div className="min-w-0">
        <h1 className="truncate text-[30px] font-bold leading-[1.1] tracking-[-0.035em]">{title}</h1>
        {subtitle && <p className="mt-0.5 truncate text-sm text-cocoa-light">{subtitle}</p>}
      </div>
    </header>
  )
}

/** Weiße Abschnittskarte einer Unterseite (gleiche Rundung wie die Listen). */
export function SubCard({
  children,
  className = '',
  style,
}: {
  children: ReactNode
  className?: string
  style?: CSSProperties
}) {
  return (
    <div className={`space-y-3 rounded-[24px] bg-cream p-4 ${className}`} style={style}>
      {children}
    </div>
  )
}
