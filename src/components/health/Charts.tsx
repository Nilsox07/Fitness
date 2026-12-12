// Leichte SVG-Diagramme für die Fortschritt- und Uhr-Seiten im F2-Stil: Linie in Textfarbe mit
// Akzent-Endpunkt, Grautöne für alles andere, eine Akzentfarbe für das Wichtigste.

import { useId, useState, type CSSProperties, type PointerEvent, type ReactNode } from 'react'
import { ZONES, type FactorStatus, type Normal, type ScaleRange } from '../../lib/health'
import { BigNum, Label } from '../ui/f2'
import { enter } from '../home/motion'

const W = 340

/**
 * Linien-Diagramm einer Zeitreihe [[x, y], …] mit Achsenbeschriftung (Einheit an der y-Achse,
 * Anfang/Mitte/Ende an der x-Achse). Linie in Textfarbe, letzter Wert als Akzent-Punkt.
 * Antippen oder Darüberfahren zeigt den Wert an der Stelle.
 */
export function SeriesChart({
  data,
  height = 120,
  color = 'currentColor',
  xLabel = (x) => String(x),
  yLabel = (y) => String(Math.round(y)),
  tipX,
  unit,
  label,
  invert = false,
  band,
  dark = false,
  endDot = true,
}: {
  data: readonly [number, number][]
  height?: number
  /** Linienfarbe (Standard: Textfarbe) */
  color?: string
  xLabel?: (x: number) => string
  yLabel?: (y: number) => string
  /** x-Wert im Tooltip (Standard: wie die Achse) */
  tipX?: (x: number) => string
  /** Einheit der y-Werte, z. B. „bpm“ – steht an der Achse und im Tooltip */
  unit?: string
  /** Name für Screenreader */
  label?: string
  /** true: kleine Werte oben (z. B. Tempo min/km) */
  invert?: boolean
  /** hinterlegter Normalbereich */
  band?: { lo: number; hi: number } | null
  /** in der dunklen Hauptkarte */
  dark?: boolean
  /** Akzent-Punkt am letzten Wert */
  endDot?: boolean
}) {
  const id = useId()
  const [hover, setHover] = useState<number | null>(null)
  if (data.length < 2) return null
  const xs = data.map((d) => d[0])
  const ys = data.map((d) => d[1])
  let lo = Math.min(...ys, band?.lo ?? Infinity)
  let hi = Math.max(...ys, band?.hi ?? -Infinity)
  const pad = (hi - lo) * 0.12 || 1
  lo -= pad
  hi += pad
  const x0 = Math.min(...xs)
  const x1 = Math.max(...xs)
  const L = unit ? 28 + unit.length * 5.5 : 30
  const B = 18
  const px = (x: number) => L + ((x - x0) / (x1 - x0 || 1)) * (W - L - 6)
  const py = (y: number) => {
    const t = (y - lo) / (hi - lo || 1)
    return 6 + (invert ? t : 1 - t) * (height - B - 10)
  }
  const pts = data.map(([x, y]) => `${px(x).toFixed(1)},${py(y).toFixed(1)}`)
  const yTop = invert ? lo + pad : hi - pad
  const yBot = invert ? hi - pad : lo + pad
  const axis = dark ? 'fill-bg/50 dark:fill-cocoa-muted' : 'fill-cocoa-muted'
  const grid = dark ? 'stroke-bg/15 dark:stroke-white/10' : 'stroke-sand-dark/70'
  const ring = dark ? 'stroke-cocoa dark:stroke-sand-light' : 'stroke-cream'
  const xm = data[Math.floor(data.length / 2)][0]
  const onMove = (e: PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const sx = ((e.clientX - r.left) / (r.width || 1)) * W
    let best = 0
    for (let k = 1; k < data.length; k++) if (Math.abs(px(data[k][0]) - sx) < Math.abs(px(data[best][0]) - sx)) best = k
    setHover(best)
  }
  const h = hover != null ? data[hover] : null
  const hx = h ? px(h[0]) : 0
  const last = data[data.length - 1]
  return (
    <div className="relative">
      <svg
        viewBox={`0 0 ${W} ${height}`}
        className="w-full touch-pan-y overflow-visible"
        role="img"
        aria-label={label ?? (unit ? `Verlauf in ${unit}` : 'Verlauf')}
        aria-describedby={id}
        onPointerMove={onMove}
        onPointerDown={onMove}
        onPointerLeave={() => setHover(null)}
      >
        {band && (
          <rect
            x={L}
            width={W - L - 6}
            y={Math.min(py(band.lo), py(band.hi))}
            height={Math.abs(py(band.lo) - py(band.hi))}
            rx={4}
            className={dark ? 'fill-bg/10 dark:fill-white/5' : 'fill-sand/80'}
          />
        )}
        {[yTop, yBot].map((v, i) => (
          <g key={i}>
            <line x1={L} x2={W - 4} y1={py(v)} y2={py(v)} className={grid} strokeDasharray="3 4" />
            <text x={L - 5} y={py(v) + 3} textAnchor="end" className={`${axis} text-[9px]`}>
              {yLabel(v)}
              {unit ? ` ${unit}` : ''}
            </text>
          </g>
        ))}
        <polyline
          points={pts.join(' ')}
          fill="none"
          style={{ stroke: color, '--sweep-from': 1 } as CSSProperties}
          strokeWidth={2.2}
          strokeLinejoin="round"
          strokeLinecap="round"
          pathLength={1}
          strokeDasharray={1}
          className="anim-sweep"
        />
        {endDot && !h && (
          <circle
            cx={px(last[0])}
            cy={py(last[1])}
            r={4.5}
            strokeWidth={2.5}
            className={`fill-brand ${ring} anim-fade`}
            style={{ animationDelay: '800ms', animationFillMode: 'backwards' }}
          />
        )}
        <text x={L} y={height - 4} className={`${axis} text-[9px]`}>
          {xLabel(x0)}
        </text>
        {data.length > 4 && (
          <text x={px(xm)} y={height - 4} textAnchor="middle" className={`${axis} text-[9px]`}>
            {xLabel(xm)}
          </text>
        )}
        <text x={W - 4} y={height - 4} textAnchor="end" className={`${axis} text-[9px]`}>
          {xLabel(x1)}
        </text>
        {h && (
          <g pointerEvents="none">
            <line
              x1={hx}
              x2={hx}
              y1={4}
              y2={height - B}
              className={dark ? 'stroke-bg/40 dark:stroke-cocoa-muted' : 'stroke-cocoa-muted'}
              strokeWidth={1}
            />
            <circle cx={hx} cy={py(h[1])} r={4.5} strokeWidth={2.5} className={`fill-brand ${ring}`} />
          </g>
        )}
      </svg>
      {h && (
        <div
          id={id}
          className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 whitespace-nowrap rounded-[8px] bg-cocoa px-2.5 py-1 text-[11px] font-semibold text-bg dark:bg-sand-dark dark:text-cocoa"
          style={{ left: `${Math.min(85, Math.max(15, (hx / W) * 100))}%` }}
        >
          <span className="tabular">
            {yLabel(h[1])}
            {unit ? ` ${unit}` : ''}
          </span>
          <span className="ml-1.5 font-normal opacity-70">{(tipX ?? xLabel)(h[0])}</span>
        </div>
      )}
    </div>
  )
}

/** Zeit in den fünf Pulszonen: graue Balken, die Zone mit der meisten Zeit in Akzentfarbe. */
export function ZoneBars({ times }: { times: number[] }) {
  const total = times.reduce((a, b) => a + b, 0) || 1
  const top = times.indexOf(Math.max(...times))
  const max = Math.max(1, ...times)
  return (
    <div className="space-y-2">
      {[...ZONES].reverse().map((z, i) => {
        const s = times[z.zone - 1]
        const pct = Math.round((s / total) * 100)
        const main = z.zone - 1 === top
        return (
          <div key={z.zone} className="flex items-center gap-3 text-xs">
            <span className="w-[4.75rem] shrink-0 leading-tight">
              <span className={`block font-semibold ${main ? '' : 'text-cocoa-light'}`}>Zone {z.zone}</span>
              <span className="block text-[11px] text-cocoa-muted">{z.label}</span>
            </span>
            <span className="h-2.5 flex-1 overflow-hidden rounded-full bg-sand">
              <span
                className={`anim-grow-x block h-full rounded-full ${main ? 'bg-brand' : 'bg-cocoa-muted/45'}`}
                style={{ width: `${Math.max(s > 0 ? 3 : 0, (s / max) * 100)}%`, animationDelay: `${i * 50}ms` }}
              />
            </span>
            <span className="tabular w-[4.5rem] shrink-0 whitespace-nowrap text-right">
              <span className={main ? 'font-semibold' : 'text-cocoa-light'}>{Math.round(s / 60)} min</span>
              <span className="text-cocoa-muted"> · {pct} %</span>
            </span>
          </div>
        )
      })}
    </div>
  )
}

/** Farben der Schlafphasen: Tiefschlaf Akzent, der Rest in Grautönen. */
export const STAGE_FILL: Record<number, string> = {
  1: 'fill-cocoa-muted/30',
  2: 'fill-cocoa-muted/55',
  3: 'fill-brand',
  4: 'fill-cocoa/75',
  5: 'fill-cocoa-muted/55',
}
export const STAGE_BG: Record<number, string> = {
  1: 'bg-cocoa-muted/30',
  2: 'bg-cocoa-muted/55',
  3: 'bg-brand',
  4: 'bg-cocoa/75',
  5: 'bg-cocoa-muted/55',
}

/** Schlafphasen-Verlauf: Wach oben, Tiefschlaf unten. */
export function Hypnogram({ stages, start }: { stages: readonly [number, number, number][]; start: string }) {
  const rows: Record<number, number> = { 1: 0, 4: 1, 2: 2, 5: 2, 3: 3 }
  const total = Math.max(...stages.map(([s, d]) => s + d), 1)
  const H = 120
  const rowH = (H - 22) / 4
  const begin = new Date(start)
  const ticks: { x: number; label: string }[] = []
  const first = new Date(begin)
  first.setMinutes(0, 0, 0)
  first.setHours(first.getHours() + 1)
  for (let t = first.getTime(); t < begin.getTime() + total * 60000; t += 2 * 3600000) {
    const min = (t - begin.getTime()) / 60000
    ticks.push({ x: 44 + (min / total) * (W - 48), label: `${new Date(t).getHours()}` })
  }
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Schlafphasen">
      {['Wach', 'REM', 'Leicht', 'Tief'].map((l, i) => (
        <g key={l}>
          <line
            x1={44}
            x2={W - 4}
            y1={i * rowH + rowH / 2}
            y2={i * rowH + rowH / 2}
            className="stroke-sand-dark/70"
            strokeDasharray="2 4"
          />
          <text x={0} y={i * rowH + rowH / 2 + 3} className="fill-cocoa-muted text-[9px]">
            {l}
          </text>
        </g>
      ))}
      {stages.map(([s, d, c], i) => {
        const r = rows[c] ?? 2
        return (
          <rect
            key={i}
            x={44 + (s / total) * (W - 48)}
            width={Math.max(1.5, (d / total) * (W - 48))}
            y={r * rowH + 3}
            height={rowH - 6}
            rx={4}
            className={`${STAGE_FILL[c] ?? 'fill-sand-dark'} anim-fade`}
            style={{ animationDelay: `${Math.min(600, (s / total) * 600)}ms`, animationFillMode: 'backwards' }}
          />
        )
      })}
      {ticks.map((t) => (
        <text key={t.x} x={t.x} y={H - 4} textAnchor="middle" className="fill-cocoa-muted text-[9px]">
          {t.label} Uhr
        </text>
      ))}
    </svg>
  )
}

const STATUS_DOT: Record<FactorStatus, string> = {
  gut: 'bg-good',
  normal: 'bg-cocoa-muted',
  schwach: 'bg-gold',
}
const STATUS_TEXT: Record<FactorStatus, string> = { gut: 'Gut', normal: 'Normal', schwach: 'Achtung' }

/** Bewertung als graue Kapsel mit farbigem Punkt (grün = gut, gold = Achtung). */
export function StatusChip({ status }: { status: FactorStatus }) {
  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-[8px] bg-sand px-2 py-0.5 text-[11px] font-semibold text-cocoa-light">
      <span className={`h-1.5 w-1.5 rounded-full ${STATUS_DOT[status]}`} aria-hidden />
      {STATUS_TEXT[status]}
    </span>
  )
}

/** F2-Kachel: Beschriftung oben, große Zahl mit Nebentext, darunter der Inhalt. */
export function MetricCard({
  title,
  value,
  unit,
  sub,
  children,
  right,
  index,
  style,
}: {
  icon?: ReactNode
  title: string
  value?: ReactNode
  unit?: ReactNode
  sub?: ReactNode
  children?: ReactNode
  right?: ReactNode
  /** Position fürs gestaffelte Einblenden */
  index?: number
  style?: CSSProperties
}) {
  return (
    <section className="card space-y-3" style={style ?? (index != null ? enter(index) : undefined)}>
      <div className="flex min-h-[20px] items-center justify-between gap-2">
        <Label className="truncate">{title}</Label>
        {right}
      </div>
      {value != null && (
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
          <BigNum value={value} unit={unit} />
          {sub && <span className="text-sm text-cocoa-light">{sub}</span>}
        </div>
      )}
      {children}
    </section>
  )
}

/** Trend über Tage mit persönlichem Normalbereich. */
export function TrendChart({
  points,
  normal,
  unit,
  decimals = 0,
  height = 110,
}: {
  points: readonly [string, number][]
  normal?: Normal | null
  unit: string
  decimals?: number
  height?: number
}) {
  if (points.length < 2) return <p className="text-xs text-cocoa-muted">Noch zu wenige Messungen für einen Verlauf.</p>
  const base = new Date(points[0][0] + 'T00:00:00').getTime()
  const data = points.map(([d, v]) => [(new Date(d + 'T00:00:00').getTime() - base) / 86400000, v] as [number, number])
  const fmt = (x: number) => {
    const d = new Date(base + x * 86400000)
    return `${d.getDate()}.${d.getMonth() + 1}.`
  }
  return (
    <>
      <SeriesChart
        data={data}
        height={height}
        xLabel={fmt}
        yLabel={(y) => y.toLocaleString('de-DE', { maximumFractionDigits: decimals, minimumFractionDigits: decimals })}
        unit={unit || undefined}
        band={normal ? { lo: normal.lo, hi: normal.hi } : null}
      />
      {normal && (
        <p className="flex items-center gap-1.5 text-[11px] text-cocoa-muted">
          <span className="inline-block h-2.5 w-4 rounded-sm bg-sand" aria-hidden />
          Dein Normalbereich {de(normal.lo, decimals)}–{de(normal.hi, decimals)} {unit}
        </p>
      )}
    </>
  )
}

const de = (v: number, d = 0) => v.toLocaleString('de-DE', { maximumFractionDigits: d, minimumFractionDigits: d })

/**
 * Wert auf einer Skala: Spur min–max, hinterlegter Normal-/Zielbereich, Punkt für den Wert
 * (Akzent, bei „Achtung“ gold). `dark` für die dunkle Hauptkarte.
 */
export function RangeBar({
  range,
  status,
  dark = false,
  className = '',
}: {
  range: ScaleRange
  status?: FactorStatus
  dark?: boolean
  className?: string
}) {
  const span = range.max - range.min || 1
  const pos = (v: number) => Math.min(100, Math.max(0, ((v - range.min) / span) * 100))
  const lo = pos(range.lo)
  const hi = pos(range.hi)
  const at = pos(range.value)
  return (
    <span className={`relative block h-3 ${className}`} aria-hidden>
      <span
        className={`absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full ${dark ? 'bg-bg/10 dark:bg-white/10' : 'bg-sand'}`}
      />
      <span
        className={`absolute top-1/2 h-1.5 -translate-y-1/2 rounded-full ${dark ? 'bg-bg/25 dark:bg-white/25' : 'bg-sand-dark'}`}
        style={{ left: `${lo}%`, width: `${Math.max(2, hi - lo)}%` }}
      />
      <span
        className={`absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 transition-[left] duration-700 ${
          status === 'schwach' ? 'bg-gold' : 'bg-brand'
        } ${dark ? 'ring-cocoa dark:ring-sand-light' : 'ring-cream'}`}
        style={{ left: `${at}%` }}
      />
    </span>
  )
}

/**
 * Beitrag als Balken von der Mitte aus: nach rechts (Akzent) hebt, nach links (gold) senkt.
 * `scale` = größter Betrag, auf den alle Balken einer Liste bezogen werden.
 */
export function ImpactBar({ effect, scale }: { effect: number; scale: number }) {
  const w = Math.min(50, (Math.abs(effect) / (scale || 1)) * 50)
  return (
    <span className="relative block h-4 w-full" aria-hidden>
      <span className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-sand" />
      <span className="absolute inset-y-0.5 left-1/2 w-0.5 -translate-x-1/2 rounded-full bg-cocoa-muted/50" />
      {effect !== 0 && (
        <span
          className={`anim-grow-x absolute top-1/2 h-1.5 -translate-y-1/2 rounded-full ${
            effect > 0 ? 'left-1/2 bg-brand' : 'right-1/2 bg-gold'
          }`}
          style={{ width: `${Math.max(4, w)}%`, transformOrigin: effect > 0 ? 'left' : 'right' }}
        />
      )}
    </span>
  )
}
