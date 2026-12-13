// F2-Baukasten: wenige, wiederkehrende Formen mit weichen Animationen.
// Halbkreis-Tacho, Wochen-Säulen, Segmente, Kapsel-Balken, Kachel-Beschriftung.
// Abwechslung entsteht durch die Form der Daten – Karten, Farben und Radien bleiben gleich.

import type { CSSProperties, ReactNode } from 'react'
import { Check } from 'lucide-react'
import { useMounted } from './CountUp'

/** Kleine Großbuchstaben-Beschriftung über Kacheln und Abschnitten. */
export function Label({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <p className={`text-[12px] font-semibold uppercase tracking-[0.06em] text-cocoa-muted ${className}`}>{children}</p>
  )
}

/** Abschnittskopf: Titel links, optional Link rechts. */
export function SectionHead({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return (
    <div className="flex items-baseline justify-between px-1 pt-1">
      <h2 className="text-[20px] font-bold tracking-[-0.02em]">{title}</h2>
      {action && onAction && (
        <button type="button" onClick={onAction} className="text-sm font-semibold text-brand active:opacity-60">
          {action}
        </button>
      )}
    </div>
  )
}

/** Große Zahl mit kleiner Einheit. */
export function BigNum({
  value,
  unit,
  size = 'md',
  className = '',
}: {
  value: ReactNode
  unit?: ReactNode
  size?: 'sm' | 'md' | 'lg' | 'xl'
  className?: string
}) {
  const cls = { sm: 'text-[20px]', md: 'text-[26px]', lg: 'text-[34px]', xl: 'text-[44px]' }[size]
  return (
    <p className={`tabular font-bold leading-none tracking-[-0.035em] ${cls} ${className}`}>
      {value}
      {unit != null && <span className="ml-1 text-[13px] font-medium tracking-normal opacity-60">{unit}</span>}
    </p>
  )
}

/**
 * Halbkreis-Tacho: füllt sich beim Erscheinen weich von links nach rechts.
 * `trackClass`/`barClass` als stroke-Klassen (auf dunklen Karten z. B. stroke-white/15).
 */
export function Gauge({
  pct,
  width = 150,
  stroke = 12,
  trackClass = 'stroke-sand',
  barClass = 'stroke-brand',
  overClass = 'stroke-gold',
  basePct,
  baseClass = 'stroke-cocoa/25',
  fluid = false,
  children,
}: {
  pct: number
  width?: number
  stroke?: number
  trackClass?: string
  barClass?: string
  overClass?: string
  /** Schon vorhandener Teil (z. B. bisher gegessen): blasser Bogen bis hier, `pct` zeigt dann den Zuwachs. */
  basePct?: number
  baseClass?: string
  /** Schmaler als `width`, wenn der Platz fehlt (z. B. schmale Widgets auf kleinen Handys) */
  fluid?: boolean
  children?: ReactNode
}) {
  const r = (width - stroke) / 2
  const h = r + stroke
  const c = Math.PI * r
  const p = Number.isFinite(pct) ? Math.max(0, pct) : 0
  const main = Math.min(1, p)
  const base = basePct != null && Number.isFinite(basePct) ? Math.min(main, Math.max(0, basePct)) : 0
  const d = `M ${stroke / 2} ${r + stroke / 2} A ${r} ${r} 0 0 1 ${width - stroke / 2} ${r + stroke / 2}`
  return (
    <div
      className="relative mx-auto"
      style={fluid ? { width: '100%', maxWidth: width, aspectRatio: `${width} / ${h}` } : { width, height: h }}
    >
      <svg
        width={fluid ? '100%' : width}
        height={fluid ? '100%' : h}
        viewBox={`0 0 ${width} ${h}`}
        aria-hidden
        className="overflow-visible"
      >
        <path d={d} fill="none" strokeWidth={stroke} strokeLinecap="round" className={trackClass} />
        {main > 0 && (
          <path
            d={d}
            fill="none"
            strokeWidth={stroke}
            strokeLinecap="round"
            className={`anim-sweep ${p > 1.05 ? overClass : barClass}`}
            strokeDasharray={c}
            strokeDashoffset={c * (1 - main)}
            style={{ '--sweep-from': c, transition: 'stroke-dashoffset .8s cubic-bezier(.2,.8,.2,1)' } as CSSProperties}
          />
        )}
        {base > 0 && (
          <path
            d={d}
            fill="none"
            strokeWidth={stroke}
            strokeLinecap="round"
            className={baseClass}
            strokeDasharray={c}
            strokeDashoffset={c * (1 - base)}
            style={{ transition: 'stroke-dashoffset .8s cubic-bezier(.2,.8,.2,1)' }}
          />
        )}
      </svg>
      <div className="absolute inset-x-0 bottom-0 text-center">{children}</div>
    </div>
  )
}

/**
 * Woche als Säulen: trainiert = hohe Akzent-Säule mit Haken, heute = gestrichelt, Rest flach.
 * Für dunkle Karten (`dark`) mit hellen Linien.
 */
export function WeekBars({
  days,
  dark = true,
  onClick,
}: {
  days: { label: string; done: boolean; today: boolean; planned?: boolean }[]
  dark?: boolean
  onClick?: () => void
}) {
  const muted = dark ? 'bg-white/[0.12]' : 'bg-sand'
  const Tag = onClick ? 'button' : 'div'
  return (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className="flex w-full items-end gap-1.5"
      aria-label={`Diese Woche: ${days.filter((d) => d.done).length} Trainings`}
    >
      {days.map((d, i) => (
        <span key={i} className="flex h-[68px] flex-1 flex-col items-center justify-end gap-1.5">
          {d.done ? (
            <span
              className="anim-grow-y grid h-[46px] w-full place-items-end justify-center rounded-xl bg-brand pb-1.5 text-on-brand"
              style={{ animationDelay: `${120 + i * 50}ms` }}
            >
              <Check size={14} strokeWidth={3} />
            </span>
          ) : d.today ? (
            <span
              className={`h-[46px] w-full rounded-xl border-2 border-dashed ${dark ? 'border-white/50' : 'border-cocoa/40'}`}
            />
          ) : (
            <span
              className={`w-full rounded-full ${d.planned ? 'h-6' : 'h-3.5'} ${muted} anim-grow-y`}
              style={{ animationDelay: `${120 + i * 50}ms` }}
            />
          )}
          <span className={`text-[11px] font-semibold ${d.today ? '' : dark ? 'opacity-50' : 'text-cocoa-muted'}`}>
            {d.label}
          </span>
        </span>
      ))}
    </Tag>
  )
}

/** Fortschritt als Segmente (z. B. Wasser in Gläsern). Senkrecht füllt von unten. */
export function Segments({
  value,
  total,
  vertical = false,
  thick = false,
  className = '',
}: {
  value: number
  total: number
  vertical?: boolean
  /** Kräftiger (große Widgets): senkrecht breiter, waagerecht höher */
  thick?: boolean
  className?: string
}) {
  const n = Math.max(1, Math.min(12, Math.round(total)))
  const filled = Math.max(0, Math.min(n, Math.round(value)))
  const mounted = useMounted()
  return (
    <div
      aria-hidden
      className={`${vertical ? `flex ${thick ? 'w-6 gap-1' : 'w-3.5 gap-[3px]'} flex-col-reverse` : `flex ${thick ? 'gap-1' : 'gap-[3px]'}`} ${className}`}
    >
      {Array.from({ length: n }, (_, i) => (
        <span
          key={i}
          className={`${vertical ? 'h-full min-h-[6px] w-full flex-1' : `${thick ? 'h-3' : 'h-1.5'} flex-1`} ${thick ? 'rounded-[6px]' : 'rounded-full'} transition-colors duration-500 ${
            mounted && i < filled ? 'bg-brand' : 'bg-sand'
          }`}
          style={{ transitionDelay: `${i * 40}ms` }}
        />
      ))}
    </div>
  )
}

/**
 * Kapsel-Säulen (Verlauf über Wochen); die letzte ist hervorgehoben (`highlight="max"`: die höchste).
 * `mutedClass` für die übrigen Säulen (auf dunklen Karten z. B. `bg-bg/[0.14] dark:bg-white/10`).
 */
export function CapsuleBars({
  values,
  height = 64,
  highlight = 'last',
  mutedClass = 'bg-sand',
  className = '',
}: {
  values: number[]
  height?: number
  highlight?: 'last' | 'max' | 'none'
  mutedClass?: string
  className?: string
}) {
  const max = Math.max(1, ...values)
  const hi = highlight === 'last' ? values.length - 1 : highlight === 'max' ? values.indexOf(Math.max(...values)) : -1
  return (
    <div aria-hidden className={`flex items-end gap-1.5 ${className}`} style={{ height }}>
      {values.map((v, i) => (
        <span
          key={i}
          className={`anim-grow-y flex-1 rounded-full ${i === hi ? 'bg-brand' : mutedClass}`}
          style={{ height: `${Math.max(8, (v / max) * 100)}%`, animationDelay: `${i * 45}ms` }}
        />
      ))}
    </div>
  )
}

/** Senkrechter Füllstand (z. B. Makros auf der Kalorienkarte). */
export function VFill({
  pct,
  className = '',
  barClass = 'bg-white',
}: {
  pct: number
  className?: string
  barClass?: string
}) {
  const p = Math.max(0, Math.min(1, Number.isFinite(pct) ? pct : 0))
  return (
    <span aria-hidden className={`flex h-11 w-2.5 items-end overflow-hidden rounded-full ${className}`}>
      <span className={`anim-grow-y block w-full rounded-full ${barClass}`} style={{ height: `${p * 100}%` }} />
    </span>
  )
}

/**
 * Erholungs-Regler: links erschöpft, rechts ausgeruht. Der Punkt gleitet beim Erscheinen an seine Stelle.
 * `dark` = auf der dunklen Hauptkarte.
 */
export function RecoveryScale({ value, dark = false }: { value: number; dark?: boolean }) {
  const mounted = useMounted()
  const v = Math.max(0, Math.min(100, value))
  return (
    <div
      className="space-y-1.5"
      role="meter"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(v)}
      aria-label="Erholung"
    >
      <div className="relative h-7">
        {/* Spur mit Teilstrichen */}
        <div
          className={`absolute inset-x-0 top-1/2 h-2 -translate-y-1/2 rounded-full ${dark ? 'bg-bg/[0.14] dark:bg-white/10' : 'bg-sand'}`}
        >
          <div
            className="h-full rounded-full bg-brand/80 transition-[width] duration-1000 ease-[cubic-bezier(0.2,0.8,0.2,1)]"
            style={{ width: `${mounted ? v : 0}%` }}
          />
        </div>
        {[25, 50, 75].map((t) => (
          <span
            key={t}
            aria-hidden
            className={`absolute top-1/2 h-3.5 w-px -translate-y-1/2 ${dark ? 'bg-bg/25 dark:bg-white/20' : 'bg-cocoa/15'}`}
            style={{ left: `${t}%` }}
          />
        ))}
        <span
          aria-hidden
          className={`absolute top-1/2 h-7 w-7 -translate-x-1/2 -translate-y-1/2 rounded-full border-[5px] border-brand shadow-md transition-[left] duration-1000 ease-[cubic-bezier(0.2,0.8,0.2,1)] ${
            dark ? 'bg-cocoa dark:bg-sand-light' : 'bg-cream'
          }`}
          style={{ left: `${mounted ? Math.max(4, Math.min(96, v)) : 4}%` }}
        />
      </div>
      <div
        className={`flex justify-between text-[11px] font-semibold ${dark ? 'text-bg/50 dark:text-cocoa-muted' : 'text-cocoa-muted'}`}
      >
        <span>Erschöpft</span>
        <span>Ausgeruht</span>
      </div>
    </div>
  )
}
