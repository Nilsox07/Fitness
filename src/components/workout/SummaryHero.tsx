import type { CSSProperties, ReactNode } from 'react'
import { BigNum, CapsuleBars } from '../ui/f2'

export interface SummaryStat {
  value: string
  label: string
  /** Optionaler Anteil 0…1 als kleiner Füllbalken (z. B. erledigte von allen Sätzen) */
  pct?: number
}

/**
 * Dunkle Hauptkarte für den Trainingsabschluss: eine große Zahl (meist Volumen), daneben die Übungen
 * als Kapsel-Säulen (die stärkste in Akzent), darunter drei kleine Kennzahlen und die Knöpfe.
 */
export function SummaryHero({
  overline,
  title,
  headline,
  bars,
  stats,
  children,
  className = '',
  style,
}: {
  overline: ReactNode
  title?: ReactNode
  headline: { label: string; value: string; unit?: string }
  /** Werte je Übung; ab zwei Übungen als Säulen gezeigt */
  bars?: number[]
  stats: SummaryStat[]
  children?: ReactNode
  className?: string
  style?: CSSProperties
}) {
  const showBars = !!bars && bars.length >= 2
  return (
    <section
      className={`hero relative overflow-hidden bg-cocoa p-5 text-bg shadow-[0_18px_40px_-20px_rgb(0_0_0/0.5)] dark:bg-sand-light dark:text-cocoa dark:shadow-none ${className}`}
      style={style}
    >
      <p className="flex min-w-0 items-center gap-1.5 text-[13px] font-medium text-bg/60 dark:text-cocoa-light">
        {overline}
      </p>
      {title && <h2 className="mt-1 truncate text-[24px] font-bold leading-tight tracking-[-0.03em]">{title}</h2>}
      <div className="mt-4 flex items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[12px] font-semibold uppercase tracking-[0.06em] text-bg/60 dark:text-cocoa-light">
            {headline.label}
          </p>
          <BigNum className="mt-2" size="xl" value={headline.value} unit={headline.unit} />
        </div>
        {showBars && (
          // schmale Kapseln (12 px) – bei vielen Übungen höchstens so breit wie gut die Hälfte der Karte
          <div className="shrink-0" style={{ width: `min(46%, ${bars.length * 12 + (bars.length - 1) * 6}px)` }}>
            <CapsuleBars values={bars} height={60} highlight="max" mutedClass="bg-bg/[0.14] dark:bg-white/10" />
          </div>
        )}
      </div>
      <div className="mt-5 grid grid-cols-3 gap-3">
        {stats.map((s) => (
          <div key={s.label} className="min-w-0">
            <BigNum value={s.value} size="sm" />
            <p className="mt-1 truncate text-xs text-bg/60 dark:text-cocoa-light">{s.label}</p>
            {s.pct != null && (
              <span aria-hidden className="mt-2 block h-1.5 overflow-hidden rounded-full bg-bg/[0.14] dark:bg-white/10">
                <span
                  className="anim-grow-x block h-full rounded-full bg-brand"
                  style={{ width: `${Math.max(0, Math.min(1, s.pct)) * 100}%` }}
                />
              </span>
            )}
          </div>
        ))}
      </div>
      {children && <div className="mt-5">{children}</div>}
    </section>
  )
}
