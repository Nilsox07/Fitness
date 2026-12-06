// Verspielte Anzeigen aus Glas und Flüssigkeit (Design D). Alles nur Rubin + Weiß-Abstufungen,
// Bewegung per CSS – wer „Bewegung reduzieren“ eingestellt hat, sieht die Endstände.

import { useId, type CSSProperties, type ReactNode } from 'react'
import { Check, Plus } from 'lucide-react'

const RUBY = 'rgb(var(--c-ruby))'
const clamp = (v: number) => Math.max(0, Math.min(1, v))

/** Welle als Oberkante einer Flüssigkeit (läuft endlos seitwärts). */
function Wave({ color, height = 12, speed = 4 }: { color: string; height?: number; speed?: number }) {
  return (
    <div
      aria-hidden
      className="absolute left-0"
      style={{ top: -height + 3, width: '200%', height, animation: `liquid-wave ${speed}s linear infinite` }}
    >
      <svg width="100%" height={height} viewBox="0 0 200 12" preserveAspectRatio="none">
        <path d="M0 6 Q12.5 0 25 6 T50 6 T75 6 T100 6 T125 6 T150 6 T175 6 T200 6 V12 H0Z" fill={color} />
      </svg>
    </div>
  )
}

function Bubbles({ n = 2 }: { n?: number }) {
  const spots = [
    [24, 12, 6, 0.9, 3],
    [62, 6, 4, 1.8, 3.6],
    [80, 10, 5, 1.2, 2.8],
  ].slice(0, n)
  return (
    <>
      {spots.map(([left, bottom, size, delay, dur], i) => (
        <span
          key={i}
          aria-hidden
          className="absolute rounded-full bg-white/60"
          style={{
            left: `${left}%`,
            bottom: `${bottom}%`,
            width: size,
            height: size,
            animation: `bubble-up ${dur}s ${delay}s ease-in infinite`,
          }}
        />
      ))}
    </>
  )
}

/**
 * Die ganze Karte als Glas, das sich bis `pct` mit Flüssigkeit füllt. In eine Karte mit
 * `relative overflow-hidden` legen; Inhalt danach mit `relative` darüber.
 */
export function LiquidFill({ pct, strong = false }: { pct: number; strong?: boolean }) {
  const p = clamp(pct) * 100
  const top = strong ? 'rgb(var(--c-ruby) / 0.55)' : 'rgb(var(--c-ruby) / 0.32)'
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-x-0 bottom-0"
      style={{ height: `${p}%`, animation: 'liquid-rise 1.6s .2s cubic-bezier(.2,.9,.3,1) both' }}
    >
      <Wave color={top} />
      <div
        className="absolute inset-0"
        style={{ background: `linear-gradient(180deg, ${top}, rgb(var(--c-ruby) / 0.1))` }}
      />
      <Bubbles />
    </div>
  )
}

/** Glasröhre (Säule) mit Flüssigkeit, Meniskus und Glanzstreifen. */
export function GlassTube({
  pct,
  height,
  width,
  on = false,
  delay = 0.2,
  radius,
  className = '',
}: {
  pct: number
  height: number
  width?: number
  on?: boolean
  delay?: number
  radius?: number
  className?: string
}) {
  const r = radius ?? (width && width <= 30 ? 999 : 16)
  const liquid = on
    ? `linear-gradient(180deg, ${RUBY}, rgb(var(--c-ruby-dark)))`
    : 'linear-gradient(180deg, rgb(var(--glass-light) / 0.75), rgb(var(--glass-light) / 0.18))'
  return (
    <div
      className={`relative overflow-hidden ${className}`}
      style={{
        width: width ?? '100%',
        height,
        borderRadius: r,
        background:
          'linear-gradient(90deg, rgb(var(--c-text) / 0.07), rgb(var(--c-text) / 0.015) 35%, rgb(var(--c-text) / 0.015) 65%, rgb(var(--c-text) / 0.05))',
        boxShadow:
          'inset 1.5px 0 0 rgb(255 255 255 / 0.3), inset -1px 0 0 rgb(255 255 255 / 0.1), inset 0 1.5px 0 rgb(255 255 255 / 0.35), inset 0 -8px 14px -8px rgb(0 0 0 / 0.35)',
      }}
    >
      <div
        className="absolute inset-x-0 bottom-0 origin-bottom"
        style={{
          height: `${clamp(pct) * 100}%`,
          animation: `grow-y 1s ${delay}s cubic-bezier(.2,.9,.3,1.15) both`,
          filter: on ? 'drop-shadow(0 0 10px rgb(var(--c-ruby) / 0.55))' : undefined,
        }}
      >
        <div className="absolute inset-0" style={{ background: liquid }} />
        <div className="absolute inset-x-0 top-0 h-[3px] bg-white/60 shadow-[0_0_8px_rgb(255_255_255/0.4)]" />
        {on && <Bubbles n={2} />}
      </div>
      <div
        aria-hidden
        className="absolute bottom-2.5 top-1.5 rounded-full"
        style={{
          left: '18%',
          width: '16%',
          background: 'linear-gradient(180deg, rgb(255 255 255 / 0.5), rgb(255 255 255 / 0.08) 45%, transparent)',
        }}
      />
    </div>
  )
}

/** Säulendiagramm aus Glasröhren (z. B. Wochen). `goal` = Ziellinie als Anteil der Höhe. */
export function TubeChart({
  values,
  labels,
  highlight,
  height = 110,
  goal,
  gap = 8,
}: {
  values: number[]
  labels?: string[]
  highlight?: number
  height?: number
  goal?: number
  gap?: number
}) {
  const max = Math.max(1, ...values, goal ?? 0)
  return (
    <div>
      <div className="relative flex items-end" style={{ gap, height }}>
        {goal != null && goal > 0 && (
          <span
            aria-hidden
            className="absolute -inset-x-1 z-10 border-t-[1.5px] border-dashed border-brand/80"
            style={{ bottom: (goal / max) * height }}
          />
        )}
        {values.map((v, i) => (
          <GlassTube
            key={i}
            pct={v / max}
            height={height}
            on={i === highlight}
            delay={0.2 + i * 0.05}
            className="flex-1"
          />
        ))}
      </div>
      {labels && (
        <div className="mt-1.5 flex" style={{ gap }}>
          {labels.map((l, i) => (
            <span
              key={i}
              className={`flex-1 truncate text-center text-[10px] ${i === highlight ? 'font-bold text-brand' : 'text-cocoa-muted'}`}
            >
              {l}
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

/** Liegender Glastank: Flüssigkeit läuft von links ein, Vorderkante wellt sich. */
export function GlassTank({ pct, height = 40, over = false }: { pct: number; height?: number; over?: boolean }) {
  const p = clamp(pct) * 100
  const col = over ? 'rgb(var(--c-gold))' : 'rgb(var(--tank-c, var(--c-ruby)))'
  return (
    <div
      className="relative overflow-hidden rounded-2xl"
      style={{
        height,
        background:
          'linear-gradient(180deg, rgb(255 255 255 / 0.12), rgb(255 255 255 / 0.02) 50%, rgb(255 255 255 / 0.06))',
        boxShadow:
          'inset 0 1.5px 0 rgb(255 255 255 / 0.35), inset 1px 0 0 rgb(255 255 255 / 0.2), inset 0 -8px 14px -8px rgb(0 0 0 / 0.4), inset 0 0 0 1px rgb(255 255 255 / 0.08)',
      }}
    >
      <div
        className="absolute inset-y-0 left-0 origin-left"
        style={{ width: `${p}%`, animation: 'grow-x 1.4s .25s cubic-bezier(.2,.9,.3,1) both' }}
      >
        <div
          className="absolute inset-y-0 left-0 right-2"
          style={{ background: `linear-gradient(90deg, rgb(var(--tank-c, var(--c-ruby-dark)) / 0.6), ${col})` }}
        />
        <svg className="absolute right-0 top-0 h-full w-3.5" viewBox="0 0 14 40" preserveAspectRatio="none" aria-hidden>
          <path d="M0 0 H6 Q12 5 6 10 T6 20 T6 30 T6 40 H0Z" fill={col}>
            <animateTransform
              attributeName="transform"
              type="translate"
              values="0 0;0 -10;0 0"
              dur="2s"
              repeatCount="indefinite"
            />
          </path>
        </svg>
        <span className="absolute left-[30%] top-[40%] h-1.5 w-1.5 rounded-full bg-white/60" />
        <span className="absolute left-[62%] top-[62%] h-1 w-1 rounded-full bg-white/50" />
      </div>
      <div
        aria-hidden
        className="absolute inset-x-3 top-1.5 h-1.5 rounded-full"
        style={{ background: 'linear-gradient(90deg, rgb(255 255 255 / 0.45), rgb(255 255 255 / 0.05))' }}
      />
    </div>
  )
}

/** Regler aus Glas (z. B. Tagesform): Verlauf dunkel → Rubin, Glasknopf an der Stelle. */
export function GlassGauge({ pct, left, right }: { pct: number; left?: string; right?: string }) {
  const p = clamp(pct) * 100
  return (
    <div>
      <div
        className="relative h-3 rounded-full"
        style={{
          background:
            'linear-gradient(90deg, rgb(var(--c-text) / 0.1), rgb(var(--c-ruby) / 0.35) 50%, rgb(var(--c-ruby)))',
          boxShadow: 'inset 0 1px 0 rgb(255 255 255 / 0.2), 0 0 14px rgb(var(--c-ruby) / 0.2)',
        }}
      >
        <span
          className="glass absolute top-1/2 h-7 w-7 -translate-x-1/2 -translate-y-1/2 rounded-[10px]"
          style={
            {
              left: `${p}%`,
              animation: 'gauge-in 1.1s .3s cubic-bezier(.34,1.56,.64,1) both',
              ['--to' as string]: `${p}%`,
            } as CSSProperties
          }
        />
      </div>
      {(left || right) && (
        <div className="mt-2.5 flex justify-between text-[10px] text-cocoa-muted">
          <span>{left}</span>
          <span>{right}</span>
        </div>
      )}
    </div>
  )
}

/** Gläser in einer Reihe (z. B. 250-ml-Gläser): gefüllte leuchten. */
export function Cups({ filled, total, size = 18 }: { filled: number; total: number; size?: number }) {
  return (
    <div className="flex flex-wrap" style={{ gap: size < 16 ? 4 : 6 }} aria-label={`${filled} von ${total} Gläsern`}>
      {Array.from({ length: total }, (_, i) => (
        <span
          key={i}
          className="relative overflow-hidden"
          style={{
            width: size,
            height: Math.round(size * 1.25),
            borderRadius: '4px 4px 8px 8px',
            background: 'rgb(var(--c-text) / 0.05)',
            boxShadow: 'inset 0 0 0 1px rgb(var(--c-text) / 0.14), inset 0 1px 0 rgb(255 255 255 / 0.35)',
          }}
        >
          {i < filled && (
            <>
              <span
                className="absolute inset-x-0 bottom-0 h-[78%]"
                style={{
                  background: `linear-gradient(180deg, ${RUBY}, rgb(var(--c-ruby-dark)))`,
                  animation: `liquid-rise .6s ${0.25 + i * 0.07}s ease-out both`,
                }}
              />
              <span className="absolute inset-x-0 bottom-[78%] h-0.5 bg-white/60" />
            </>
          )}
        </span>
      ))}
    </div>
  )
}

export type SquareState = 'done' | 'open' | 'today' | 'future'

/** Raster aus abgerundeten Quadraten mit Häkchen (z. B. Wochentage). */
export function CheckSquares({
  items,
  size = 34,
  onClick,
}: {
  items: { label: string; state: SquareState }[]
  size?: number
  onClick?: (i: number) => void
}) {
  return (
    <div className="flex justify-between">
      {items.map((it, i) => {
        const inner =
          it.state === 'done' ? (
            <span
              className="grid place-items-center rounded-[11px] bg-brand text-on-brand shadow-[inset_0_1px_0_rgb(255_255_255/0.45),0_0_14px_rgb(var(--c-ruby)/0.45)]"
              style={{ width: size, height: size, animation: `check-pop .45s ${0.15 + i * 0.05}s both` }}
            >
              <Check size={size * 0.45} strokeWidth={3.2} />
            </span>
          ) : it.state === 'today' ? (
            <span
              className="grid place-items-center rounded-[11px] border-[1.5px] border-dashed border-brand text-brand"
              style={{ width: size, height: size }}
            >
              <Plus size={size * 0.4} strokeWidth={3} />
            </span>
          ) : (
            <span
              className="rounded-[11px]"
              style={{
                width: size,
                height: size,
                background: 'rgb(var(--c-text) / 0.05)',
                boxShadow: 'inset 0 0 0 1px rgb(var(--c-text) / 0.1), inset 0 1px 0 rgb(255 255 255 / 0.15)',
                opacity: it.state === 'future' ? 0.5 : 1,
              }}
            />
          )
        const label = (
          <span
            className={`text-[10px] ${it.state === 'today' ? 'font-bold text-brand' : 'font-semibold text-cocoa-muted'}`}
          >
            {it.label}
          </span>
        )
        return onClick ? (
          <button key={i} type="button" onClick={() => onClick(i)} className="flex flex-col items-center gap-1.5">
            {inner}
            {label}
          </button>
        ) : (
          <div key={i} className="flex flex-col items-center gap-1.5">
            {inner}
            {label}
          </div>
        )
      })}
    </div>
  )
}

/** Weiche Linie mit Flächen-Verlauf, zeichnet sich beim Erscheinen. Breite passt sich an. */
export function FlowLine({ points, height = 48, dot = true }: { points: number[]; height?: number; dot?: boolean }) {
  const id = useId().replace(/:/g, '')
  if (points.length < 2) return null
  const W = 100
  const lo = Math.min(...points)
  const hi = Math.max(...points)
  const xs = points.map((_, i) => (i * W) / (points.length - 1))
  const ys = points.map((p) => height - 5 - ((p - lo) / (hi - lo || 1)) * (height - 10))
  let d = `M${xs[0]} ${ys[0]}`
  for (let i = 1; i < xs.length; i++) {
    const cx = (xs[i - 1] + xs[i]) / 2
    d += ` C${cx} ${ys[i - 1]} ${cx} ${ys[i]} ${xs[i]} ${ys[i]}`
  }
  const last = ys[ys.length - 1]
  return (
    <div className="relative w-full" style={{ height }}>
      <svg
        width="100%"
        height={height}
        viewBox={`0 0 ${W} ${height}`}
        preserveAspectRatio="none"
        className="overflow-visible"
        aria-hidden
      >
        <defs>
          <linearGradient id={`${id}a`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={RUBY} stopOpacity="0.3" />
            <stop offset="1" stopColor={RUBY} stopOpacity="0" />
          </linearGradient>
          <linearGradient id={`${id}l`} x1="0" x2="1">
            <stop offset="0" stopColor={RUBY} stopOpacity="0.25" />
            <stop offset="1" stopColor={RUBY} />
          </linearGradient>
        </defs>
        <path d={`${d} L${W} ${height} L0 ${height}Z`} fill={`url(#${id}a)`} />
        <path
          d={d}
          fill="none"
          stroke={`url(#${id}l)`}
          strokeWidth={2.6}
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
          pathLength={600}
          strokeDasharray={600}
          style={{
            animation: 'draw-line 1.8s .25s ease-out both',
            filter: 'drop-shadow(0 0 5px rgb(var(--c-ruby) / 0.5))',
          }}
        />
      </svg>
      {dot && (
        <span
          aria-hidden
          className="absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow-[0_0_10px_white,0_0_16px_rgb(var(--c-ruby))]"
          style={{ left: '100%', top: last, animation: 'fade-in .4s 1.9s both' }}
        />
      )}
    </div>
  )
}

/** Laufende Herzschlag-Linie. */
export function EcgLine({ height = 34 }: { height?: number }) {
  return (
    <svg
      width="100%"
      height={height}
      viewBox="0 0 140 34"
      preserveAspectRatio="none"
      className="overflow-visible"
      aria-hidden
    >
      <path
        d="M0 20 H30 L36 20 L41 6 L47 30 L52 14 L56 20 H86 L92 20 L97 6 L103 30 L108 14 L112 20 H140"
        fill="none"
        stroke={RUBY}
        strokeWidth={2.4}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray="130 260"
        vectorEffect="non-scaling-stroke"
        style={{ animation: 'ecg-run 2.4s linear infinite', filter: 'drop-shadow(0 0 5px rgb(var(--c-ruby) / 0.5))' }}
      />
    </svg>
  )
}

/** Dünne Glas-Leiste mit leuchtender Füllung (statt flacher Balken). */
export function GlassBar({ pct, height = 8, dim = false }: { pct: number; height?: number; dim?: boolean }) {
  return (
    <span
      className="relative block overflow-hidden rounded-full"
      style={{ height, background: 'rgb(var(--c-text) / 0.08)', boxShadow: 'inset 0 1px 0 rgb(255 255 255 / 0.12)' }}
    >
      <span
        className="absolute inset-y-0 left-0 origin-left rounded-full"
        style={{
          width: `${clamp(pct) * 100}%`,
          background: dim ? 'rgb(var(--c-text) / 0.45)' : `linear-gradient(90deg, rgb(var(--c-ruby) / 0.55), ${RUBY})`,
          boxShadow: dim ? undefined : '0 0 10px rgb(var(--c-ruby) / 0.45)',
          animation: 'grow-x 1s .3s cubic-bezier(.2,.9,.3,1) both',
        }}
      />
    </span>
  )
}

/** Großer Hintergrund-Schriftzug (z. B. „03“), sehr blass. */
export function GhostNumber({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute select-none font-extrabold leading-none tracking-tighter text-white/[0.06]"
      style={{ fontSize: 140, right: -8, top: -26, ...style }}
    >
      {children}
    </span>
  )
}
