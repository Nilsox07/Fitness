// Gemeinsame Bausteine der Fortschritt- und Uhr-Seiten im F2-Stil: dunkle Hauptkarte mit großer Zahl,
// weiße Karten mit Beschriftung, Kapsel-Säulen und Linie in Textfarbe mit Akzent-Endpunkt.

import type { CSSProperties, ReactNode } from 'react'
import { ChevronRight } from 'lucide-react'
import { HeroWithBuddy, type HeroBuddyData } from '../home/HeroBuddy'
import { enter } from '../home/motion'
import { Label } from '../ui/f2'

/** Klassen der dunklen Hauptkarte (genau eine pro Seite). */
export const HERO_CLS =
  'hero relative overflow-hidden bg-cocoa p-5 text-bg shadow-[0_18px_40px_-20px_rgb(0_0_0/0.5)] dark:bg-sand-light dark:text-cocoa dark:shadow-none'

/** Nebentext auf der Hauptkarte */
export const HERO_SUB = 'text-bg/60 dark:text-cocoa-light'

/**
 * Hauptkarte: Beschriftung, große Zahl mit kleiner Einheit, darunter Inhalt.
 * Buddy spricht – nur mit seitenpassendem Tipp – als Sprechblase unter der Karte.
 */
export function Hero({
  overline,
  value,
  unit,
  right,
  children,
  index = 1,
  buddy,
}: {
  overline: ReactNode
  value?: ReactNode
  unit?: ReactNode
  right?: ReactNode
  children?: ReactNode
  index?: number
  buddy?: HeroBuddyData
}) {
  return (
    <div style={enter(index)}>
      <HeroWithBuddy buddy={buddy?.fromTip ? buddy : undefined}>
        <section className={HERO_CLS}>
          <div className="flex min-h-[22px] items-center justify-between gap-2">
            <p className={`truncate text-[12px] font-semibold uppercase tracking-[0.06em] ${HERO_SUB}`}>{overline}</p>
            {right}
          </div>
          {value != null && (
            <p className="mt-2 flex items-baseline gap-1.5">
              <span className="tabular text-[46px] font-bold leading-none tracking-[-0.045em]">{value}</span>
              {unit && <span className={`text-[15px] font-medium ${HERO_SUB}`}>{unit}</span>}
            </p>
          )}
          {children}
        </section>
      </HeroWithBuddy>
    </div>
  )
}

/** Kennzahlen-Zeile unten in der Hauptkarte (mit Haarlinie darüber). */
export function HeroStats({ children, className = '' }: { children: ReactNode; className?: string }) {
  const n = Array.isArray(children) ? children.filter(Boolean).length : 1
  return (
    <div
      className={`mt-5 grid gap-3 border-t border-bg/10 pt-4 dark:border-sand-dark/50 ${
        n >= 3 ? 'grid-cols-3' : n === 2 ? 'grid-cols-2' : 'grid-cols-1'
      } ${className}`}
    >
      {children}
    </div>
  )
}

/** Kennzahl in der Hauptkarte: Zahl groß, Beschriftung klein darunter (ohne Kasten). */
export function HeroPill({ value, label, icon }: { value: ReactNode; label: string; icon?: ReactNode }) {
  return (
    <div className="min-w-0">
      <div className="tabular flex items-center gap-1.5 truncate text-[20px] font-bold leading-tight tracking-[-0.02em]">
        {icon}
        {value}
      </div>
      <div className={`mt-0.5 truncate text-[12px] ${HERO_SUB}`}>{label}</div>
    </div>
  )
}

/** Kleiner Chip oben rechts in der Hauptkarte: `accent` = gute Nachricht, sonst neutral. */
export function HeroChip({ children, accent = false }: { children: ReactNode; accent?: boolean }) {
  return (
    <span
      className={`tabular shrink-0 rounded-[8px] px-2 py-0.5 text-xs font-bold ${
        accent ? 'bg-brand text-on-brand' : 'bg-bg/10 text-bg/75 dark:bg-white/5 dark:text-cocoa-light'
      }`}
    >
      {children}
    </span>
  )
}

/** Weiße Karte mit Beschriftung oben (F2-Kachel). */
export function Tile({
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
      className={`card flex w-full flex-col gap-2.5 text-left ${onClick ? 'press' : ''} ${className}`}
    >
      <span className="flex min-h-[20px] w-full items-center justify-between gap-2">
        <Label className="truncate">{label}</Label>
        {right ?? (onClick && <ChevronRight size={15} className="shrink-0 text-cocoa-muted" />)}
      </span>
      {children}
    </Tag>
  )
}

/** Gruppierte Liste – Zeilen mit Haarlinien in einer weißen Karte. */
export function Group({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  return (
    <div className="divide-y divide-sand-dark/40 overflow-hidden rounded-[24px] bg-cream" style={style}>
      {children}
    </div>
  )
}

/** Zeile einer gruppierten Liste: Titel, Untertitel, Wert rechts, optional tippbar. */
export function GroupRow({
  title,
  sub,
  right,
  leading,
  onClick,
}: {
  title: ReactNode
  sub?: ReactNode
  right?: ReactNode
  leading?: ReactNode
  onClick?: () => void
}) {
  const inner = (
    <>
      {leading}
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">{title}</span>
        {sub && <span className="block truncate text-sm text-cocoa-light">{sub}</span>}
      </span>
      {right}
      {onClick && <ChevronRight size={18} className="shrink-0 text-cocoa-muted" />}
    </>
  )
  return onClick ? (
    <button
      className="flex min-h-[3.5rem] w-full items-center gap-3 px-4 py-3 text-left transition-colors active:bg-sand/60"
      onClick={onClick}
    >
      {inner}
    </button>
  ) : (
    <div className="flex min-h-[3.5rem] items-center gap-3 px-4 py-3">{inner}</div>
  )
}

/** Wert in einer weißen Karte: Beschriftung klein darüber, Zahl fett (ohne Kasten). */
export function Stat({ value, label }: { value: ReactNode; label: string }) {
  return (
    <div className="min-w-0">
      <div className="truncate text-[12px] text-cocoa-muted">{label}</div>
      <div className="tabular mt-0.5 truncate text-[17px] font-bold leading-tight tracking-[-0.01em]">{value}</div>
    </div>
  )
}

/** Neutrales Symbol-Kästchen (wie bei den Mahlzeiten). */
export function IconBox({ children }: { children: ReactNode }) {
  return (
    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[14px] bg-sand text-cocoa-light">
      {children}
    </span>
  )
}

/** Akzentfarbe in Abstufungen (0–1) – z. B. für Strecken auf Karten. */
export const ruby = (a = 1) => `rgb(var(--c-ruby) / ${a})`

/**
 * Kapsel-Säulen mit Auswahl: gewählte (Standard: letzte) Säule Akzent, die anderen grau.
 * `dark` für die Hauptkarte, `target` als gestrichelte Linie, `onPick` macht Säulen antippbar.
 */
export function Capsules({
  values,
  height = 64,
  active,
  dark = false,
  target,
  labels,
  onPick,
  className = '',
  ariaLabel,
  max: maxProp,
}: {
  values: (number | null)[]
  /** feste Obergrenze (sonst größter Wert) */
  max?: number
  height?: number
  /** Index der hervorgehobenen Säule (Standard: letzte); -1 = keine */
  active?: number
  dark?: boolean
  target?: number
  labels?: ReactNode[]
  onPick?: (i: number) => void
  className?: string
  ariaLabel?: string
}) {
  const nums = values.map((v) => v ?? 0)
  const max = maxProp ?? Math.max(1, target ?? 0, ...nums)
  const hi = active ?? values.length - 1
  const muted = dark ? 'bg-bg/[0.16] dark:bg-white/10' : 'bg-sand'
  const empty = dark ? 'bg-bg/[0.08] dark:bg-white/5' : 'bg-sand/60'
  return (
    <div className={className} role={ariaLabel ? 'img' : undefined} aria-label={ariaLabel}>
      <div className="relative flex items-end gap-1.5" style={{ height }}>
        {target != null && (
          <span
            aria-hidden
            className={`pointer-events-none absolute inset-x-0 z-10 border-t border-dashed ${
              dark ? 'border-bg/50 dark:border-cocoa-muted/70' : 'border-cocoa-muted/70'
            }`}
            style={{ bottom: (target / max) * height }}
          />
        )}
        {values.map((v, i) => {
          const h = v == null || v <= 0 ? 8 : Math.max(8, (v / max) * height)
          const bar = (
            <span
              className={`anim-grow-y block w-full rounded-full transition-colors duration-300 ${
                i === hi ? 'bg-brand' : v == null || v <= 0 ? empty : muted
              }`}
              style={{ height: h, animationDelay: `${i * 40}ms` }}
            />
          )
          return onPick ? (
            <button
              key={i}
              type="button"
              onClick={() => onPick(i)}
              aria-pressed={i === hi}
              className="flex h-full min-w-0 flex-1 items-end"
            >
              {bar}
            </button>
          ) : (
            <span key={i} className="flex h-full min-w-0 flex-1 items-end">
              {bar}
            </span>
          )
        })}
      </div>
      {labels && (
        <div
          className={`mt-1.5 flex gap-1.5 text-[10px] ${dark ? 'text-bg/50 dark:text-cocoa-muted' : 'text-cocoa-muted'}`}
        >
          {labels.map((l, i) => (
            <span key={i} className={`tabular min-w-0 flex-1 truncate text-center ${i === hi ? 'font-bold' : ''}`}>
              {l}
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

/** Kleine Linie in Textfarbe mit Akzent-Punkt am letzten Wert; Lücken werden übersprungen. */
export function Spark({
  values,
  height = 34,
  className = '',
  dark = false,
}: {
  values: (number | null)[]
  height?: number
  className?: string
  /** auf der dunklen Hauptkarte */
  dark?: boolean
}) {
  const pts = values.map((v, i) => ({ v, i })).filter((p): p is { v: number; i: number } => p.v != null)
  const w = 120
  if (pts.length < 2) return <span className={`block ${className}`} style={{ height }} />
  const min = Math.min(...pts.map((p) => p.v))
  const max = Math.max(...pts.map((p) => p.v))
  const span = max - min || 1
  const x = (i: number) => (i / Math.max(1, values.length - 1)) * (w - 8) + 4
  const y = (v: number) => height - 5 - ((v - min) / span) * (height - 10)
  const d = pts.map((p, k) => `${k ? 'L' : 'M'}${x(p.i).toFixed(1)} ${y(p.v).toFixed(1)}`).join(' ')
  const last = pts[pts.length - 1]
  return (
    <span className={`relative block ${className}`} style={{ height }} aria-hidden>
      <svg
        viewBox={`0 0 ${w} ${height}`}
        className="anim-fade absolute inset-0 h-full w-full"
        preserveAspectRatio="none"
      >
        <path
          d={d}
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <EndDot
        left={`${(x(last.i) / w) * 100}%`}
        top={y(last.v)}
        ring={dark ? 'ring-cocoa dark:ring-sand-light' : 'ring-cream'}
      />
    </span>
  )
}

/** Akzent-Punkt am Ende einer Linie (als HTML, damit er bei gestreckten Diagrammen rund bleibt). */
export function EndDot({ left, top, ring = 'ring-cream' }: { left: string; top: number | string; ring?: string }) {
  return (
    <span
      className={`anim-fade absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-brand ring-2 ${ring}`}
      style={{ left, top, animationDelay: '700ms', animationFillMode: 'backwards' }}
    />
  )
}

/** Strecke als Linie in Textfarbe: Start als kleiner Ring, Ziel als Akzent-Punkt. `d` aus routePath(). */
export function RouteLine({
  d,
  width,
  height,
  strokeWidth = 3,
  dark = false,
  className = '',
}: {
  d: string
  width: number
  height: number
  strokeWidth?: number
  dark?: boolean
  className?: string
}) {
  const nums = d.match(/-?\d+(\.\d+)?/g)?.map(Number) ?? []
  if (nums.length < 4) return null
  const [sx, sy] = nums
  const [ex, ey] = nums.slice(-2)
  const ring = dark ? 'stroke-cocoa dark:stroke-sand-light' : 'stroke-cream'
  return (
    <svg viewBox={`0 0 ${width} ${height}`} className={className} aria-hidden>
      <path
        d={d}
        fill="none"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinejoin="round"
        strokeLinecap="round"
        pathLength={1}
        strokeDasharray={1}
        className="anim-sweep"
        style={{ '--sweep-from': 1 } as CSSProperties}
      />
      <circle
        cx={sx}
        cy={sy}
        r={strokeWidth * 1.2}
        strokeWidth={strokeWidth * 0.8}
        className={`fill-none ${dark ? 'stroke-bg/60 dark:stroke-cocoa-muted' : 'stroke-cocoa-muted'}`}
      />
      <circle cx={ex} cy={ey} r={strokeWidth * 1.4} strokeWidth={strokeWidth * 0.7} className={`fill-brand ${ring}`} />
    </svg>
  )
}
