// Erkenntnis-Zeilen: links ein Pfeil (hoch/runter/gleich gegenüber sonst) oder ein Symbol, daneben die
// Überschrift mit Zahl und Zeitraum und eine kurze Zeile, was das heißt. Die Erklärung kommt erst beim
// Antippen (i). Farbe des Pfeils: grün = gut, gold = Hinweis, sonst neutral.

import { useState, type CSSProperties } from 'react'
import {
  Activity,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  BedDouble,
  CalendarDays,
  Clock,
  Flame,
  Footprints,
  Gauge,
  HeartPulse,
  Hourglass,
  Info,
  Link2,
  Sparkles,
  WavesHorizontal,
  Zap,
  type LucideIcon,
} from 'lucide-react'
import { Group } from '../health/ui'
import type { Insight, InsightIcon, InsightTone, InsightTrend } from '../../lib/insights'

const ICONS: Record<InsightIcon, LucideIcon> = {
  load: Gauge,
  heart: HeartPulse,
  hrv: WavesHorizontal,
  vo2: Activity,
  age: Hourglass,
  sleep: BedDouble,
  clock: Clock,
  calendar: CalendarDays,
  steps: Footprints,
  zap: Zap,
  flame: Flame,
  link: Link2,
  mind: Sparkles,
}

const TREND: Record<InsightTrend, LucideIcon> = { up: ArrowUp, down: ArrowDown, flat: ArrowRight }
const TREND_LABEL: Record<InsightTrend, string> = { up: 'mehr als sonst', down: 'weniger als sonst', flat: 'wie sonst' }

const TONE_TEXT: Record<InsightTone, string> = {
  good: 'text-good',
  hint: 'text-gold',
  neutral: 'text-cocoa-light',
}

/** Pfeil (bei einer Richtung) oder Symbol im Kästchen; Farbe nach Bewertung. */
export function InsightMark({ insight: x, className = 'bg-sand' }: { insight: Insight; className?: string }) {
  const Icon = x.trend ? TREND[x.trend] : (ICONS[x.icon] ?? Sparkles)
  const label = [x.trend && TREND_LABEL[x.trend], x.tone === 'good' ? 'gut' : x.tone === 'hint' ? 'Hinweis' : null]
    .filter(Boolean)
    .join(', ')
  return (
    <span
      className={`grid h-10 w-10 shrink-0 place-items-center rounded-[14px] ${className} ${TONE_TEXT[x.tone]}`}
      role={label ? 'img' : undefined}
      aria-label={label || undefined}
    >
      <Icon size={x.trend ? 20 : 18} strokeWidth={x.trend ? 2.5 : 2} />
    </span>
  )
}

export function InsightRow({ insight: x, compact = false }: { insight: Insight; compact?: boolean }) {
  const [open, setOpen] = useState(false)
  return (
    <button
      type="button"
      onClick={() => setOpen((v) => !v)}
      aria-expanded={open}
      className="flex min-h-[3.5rem] w-full items-start gap-3 px-4 py-3 text-left transition-colors active:bg-sand/60"
    >
      <InsightMark insight={x} />
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold leading-snug">{x.title}</span>
        {(!compact || open) && <span className="mt-0.5 block text-[13px] leading-snug text-cocoa-light">{x.sub}</span>}
        {open && <span className="anim-fade mt-1.5 block text-xs leading-snug text-cocoa-light">{x.info}</span>}
      </span>
      <Info size={15} className="mt-0.5 shrink-0 text-cocoa-muted" aria-label="Mehr erfahren" />
    </button>
  )
}

/** Liste von Erkenntnissen (untereinander, kein Wischen). `compact` = nur die Überschriften (Rest beim Antippen). */
export function InsightList({
  items,
  style,
  compact = false,
}: {
  items: readonly Insight[]
  style?: CSSProperties
  compact?: boolean
}) {
  return (
    <Group style={style}>
      {items.map((x) => (
        <InsightRow key={x.id} insight={x} compact={compact} />
      ))}
    </Group>
  )
}
