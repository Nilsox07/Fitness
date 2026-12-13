// Die einzelnen Widgets auf „Heute“. Jedes Widget ist eigenständig und liest
// seine Daten aus useToday() – so lassen sie sich frei anordnen. Jedes Widget kennt seine Größen
// (klein 1×1, breit 2×1, hoch 1×2, groß 2×2 – siehe WidgetDef.sizes) und füllt jede davon ganz:
// mehr Platz = mehr Form (Wochen-Säulen, Füllstände, Linie), nie leere Flächen.

import type { ReactNode } from 'react'
import { CountUp, useMounted } from '../ui/CountUp'
import { useNavigate } from 'react-router-dom'
import {
  Activity,
  BedDouble,
  ChevronRight,
  Droplet,
  Dumbbell,
  Flame,
  Footprints,
  HeartPulse,
  Moon,
  NotebookPen,
  Plus,
  Users,
  Watch,
} from 'lucide-react'
import type { TodaySummary } from '../../hooks/useToday'
import { useSetWater } from '../../hooks/useWater'
import { useLeaderboard } from '../../hooks/useSocial'
import { useAuth } from '../../lib/auth'
import { useAllSets } from '../../hooks/useWorkouts'
import { useHealthDaily, useHealthSleep } from '../../hooks/useHealth'
import { useFoodEntries, useNutritionSettings } from '../../hooks/useNutrition'
import { sumEntries } from '../../lib/nutrition'
import { lastSessionStats } from '../../lib/home'
import { dayLabel, actDay, shiftDate } from '../../lib/day'
import { ACTIVITY_LABEL, STEP_GOAL, durationText, hoursText, kmText, paceText, routePath } from '../../lib/health'
import type { HealthSleep } from '../../types'
import { shortName } from '../community/communityUtils'
import { QuestStrip } from '../buddy/QuestStrip'
import { SupplementCard } from '../nutrition-home/SupplementCard'
import { FactorChips } from '../health/ReadinessFactors'
import { STAGE_BG } from '../health/Charts'
import { ActivityIcon } from '../health/ActivityIcon'
import { BodyWeightCard } from '../BodyWeightCard'
import type { WidgetId, WidgetSize } from '../../lib/dashboard'
import { BigNum, CapsuleBars, Gauge, Label, RecoveryScale, Segments, VFill } from '../ui/f2'
import { CardioPlanCard } from './CardioPlanCard'
import { useCycleState } from '../../hooks/useCycle'
import { PHASE_LABEL, trainingHint } from '../../lib/cycle'
import { useSleepPlan } from '../../hooks/useRecovery'
import { JournalCheckIn } from '../journal/JournalCheckIn'
import { ActivitiesCard } from '../activity/ActivitiesCard'
import { INK_CLS, INK_SUB, InkLabel } from '../health/Ink'

const fmt = (n: number) => Math.round(n).toLocaleString('de-DE')

const WD = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa']
/** Die letzten `n` Tage bis heute (ältester zuerst) */
function lastDays(day: string, n = 7): string[] {
  return Array.from({ length: n }, (_, i) => shiftDate(day, i - n + 1))
}
const weekday = (d: string) => WD[new Date(d + 'T12:00:00').getDay()]

/** Grundgerüst (F2): kleine Großbuchstaben-Beschriftung, darunter große Zahl/Inhalt. Ganze Kachel tippbar. */
function Tile({
  title,
  onClick,
  children,
  right,
  small = false,
  className = 'gap-2.5',
}: {
  icon?: ReactNode
  tint?: string
  title: string
  onClick?: () => void
  children: ReactNode
  right?: ReactNode
  /** Kleine Kachel: ohne Pfeil (die ganze Kachel ist tippbar, der Platz gehört dem Titel) */
  small?: boolean
  className?: string
}) {
  const Tag = onClick ? 'button' : 'div'
  return (
    <Tag
      onClick={onClick}
      className={`card flex h-full w-full flex-col text-left ${onClick ? 'press' : ''} ${className}`}
    >
      <span className="flex w-full items-center justify-between gap-2">
        <Label className="truncate">{title}</Label>
        {right ?? (onClick && !small && <ChevronRight size={15} className="shrink-0 text-cocoa-muted" />)}
      </span>
      {children}
    </Tag>
  )
}

/** Ring 0–1 als SVG. */
function Ring({
  value,
  size = 56,
  stroke = 6,
  color = 'rgb(var(--c-ruby))',
  track = 'text-sand-dark/50',
  children,
}: {
  value: number
  size?: number
  stroke?: number
  color?: string
  track?: string
  children?: ReactNode
}) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const mounted = useMounted()
  const v = mounted ? Math.max(0, Math.min(1, value)) : 0
  return (
    <span className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth={stroke}
          className={track}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - v)}
          style={{ transition: 'stroke-dashoffset 900ms cubic-bezier(.2,.8,.2,1)' }}
        />
      </svg>
      <span className="absolute inset-0 grid place-items-center">{children}</span>
    </span>
  )
}

/** Säulen der letzten Tage mit Wochentag darunter (heute = Akzent). */
function DayBars({ days, values, height }: { days: string[]; values: number[]; height: number }) {
  return (
    <div className="w-full">
      <CapsuleBars values={values} height={height} />
      <div className="mt-1.5 flex gap-1.5" aria-hidden>
        {days.map((d) => (
          <span key={d} className="flex-1 text-center text-[10px] font-semibold text-cocoa-muted">
            {weekday(d)}
          </span>
        ))}
      </div>
    </div>
  )
}

/** Verlauf als Linie in Textfarbe, letzter Punkt in Akzent. */
function Spark({ values, width = 120, height = 40 }: { values: number[]; width?: number; height?: number }) {
  if (values.length < 2) return null
  const lo = Math.min(...values)
  const hi = Math.max(...values)
  const pad = 4
  const pts = values.map((v, i) => [
    pad + (i / (values.length - 1)) * (width - 2 * pad),
    pad + (hi === lo ? 0.5 : 1 - (v - lo) / (hi - lo)) * (height - 2 * pad),
  ])
  const [lx, ly] = pts[pts.length - 1]
  return (
    <svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" aria-hidden>
      <polyline
        points={pts.map((p) => p.join(',')).join(' ')}
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinejoin="round"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
        className="text-cocoa"
      />
      <circle cx={lx} cy={ly} r={3.5} className="fill-brand" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

/** Platzhalter, solange die Uhr-Werte noch laden (ohne Wert wird das Widget ganz ausgeblendet). */
function Pending() {
  return <span className="tabular text-2xl font-bold leading-none text-cocoa-muted">–</span>
}

function ConnectWatch() {
  const navigate = useNavigate()
  return (
    <button
      className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-brand"
      onClick={(e) => {
        e.stopPropagation()
        navigate('/profile?s=modules')
      }}
    >
      <Watch size={15} /> Uhr verbinden
    </button>
  )
}

// ---------- Uhr ----------

function ReadinessWidget({ t, size }: { t: TodaySummary; size: WidgetSize }) {
  const navigate = useNavigate()
  const r = t.readiness
  const color = 'rgb(var(--c-ruby))'
  if (size === 'small')
    return (
      <button
        className={`${INK_CLS} press flex h-full w-full flex-col justify-between gap-2 text-left`}
        onClick={() => navigate('/sleep')}
      >
        <InkLabel>Tagesform</InkLabel>
        {r ? (
          <span className="flex items-center gap-3">
            <Ring value={r.score / 100} size={58} stroke={7} color={color} track="text-white/10 dark:text-sand-dark/50">
              <span className="tabular text-lg font-bold">
                <CountUp value={r.score} />
              </span>
            </Ring>
            <span className="min-w-0 text-[13px] font-semibold capitalize leading-tight">{r.level}</span>
          </span>
        ) : (
          <span className="h-[58px]" aria-hidden />
        )}
      </button>
    )
  return (
    // Dunkle Kachel (ink), keine zweite Hauptkarte – die Trainingskarte oben bleibt die eine
    <section className={`${INK_CLS} relative h-full w-full overflow-hidden text-left`}>
      <button className="relative block h-full w-full text-left" onClick={() => navigate('/sleep')}>
        <span className="flex items-center justify-between gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-bg/60 dark:text-cocoa-light">
          Tagesform · heute
          <ChevronRight size={15} />
        </span>
        {r ? (
          <div className="mt-2 flex items-center gap-4">
            <Ring value={r.score / 100} size={76} stroke={8} color={color} track="text-white/10 dark:text-sand-dark/50">
              <span className="tabular text-2xl font-bold">
                <CountUp value={r.score} />
              </span>
            </Ring>
            <div className="min-w-0 flex-1">
              <p className="text-[15px] font-semibold leading-snug">{r.advice}</p>
              <FactorChips r={r} />
            </div>
          </div>
        ) : null}
        {r && (
          <div className="mt-4 space-y-2 border-t border-bg/10 pt-3 dark:border-white/10">
            <span className="flex items-baseline justify-between text-[13px]">
              <span className="font-semibold">Erholung</span>
              <span className="text-bg/60 dark:text-cocoa-light">{t.recovery.label}</span>
            </span>
            <RecoveryScale value={t.recovery.value} dark />
          </div>
        )}
        {/* Ohne Wert wird das Widget ausgeblendet (widgetEmpty) – hier nur Platz, solange die Uhr lädt */}
        {!r && <div className="h-[76px]" aria-hidden />}
      </button>
    </section>
  )
}

/** Schmaler Erholungs-Regler (kleine Kachel): Spur, Füllung, Punkt. */
function MiniScale({ value }: { value: number }) {
  const mounted = useMounted()
  const v = Math.max(0, Math.min(100, value))
  return (
    <span className="relative block h-5" aria-hidden>
      <span className="absolute inset-x-0 top-1/2 h-2 -translate-y-1/2 overflow-hidden rounded-full bg-sand">
        <span
          className="block h-full rounded-full bg-brand/80 transition-[width] duration-1000 ease-[cubic-bezier(0.2,0.8,0.2,1)]"
          style={{ width: `${mounted ? v : 0}%` }}
        />
      </span>
      <span
        className="absolute top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[4px] border-brand bg-cream shadow-sm transition-[left] duration-1000 ease-[cubic-bezier(0.2,0.8,0.2,1)]"
        style={{ left: `${mounted ? Math.max(6, Math.min(94, v)) : 6}%` }}
      />
    </span>
  )
}

/** Erholungs-Regler als eigene Kachel – ohne Uhr aus den Sätzen (mit Uhr steht er in der Tagesform-Karte). */
function RecoveryWidget({ t, size }: { t: TodaySummary; size: WidgetSize }) {
  const navigate = useNavigate()
  if (t.readiness) return null
  const r = t.recovery
  const open = () => navigate('/?view=verlauf')
  if (size === 'small')
    return (
      <button onClick={open} className="card press flex h-full w-full flex-col justify-between gap-2 text-left">
        <Label>Erholung</Label>
        <span className="text-[19px] font-bold leading-tight tracking-[-0.02em]">{r.label}</span>
        <MiniScale value={r.value} />
      </button>
    )
  if (size === 'large')
    return (
      <button onClick={open} className="card press flex h-full w-full flex-col justify-between gap-3 text-left">
        <span className="space-y-2">
          <Label>Erholung</Label>
          <span className="block text-[30px] font-bold leading-[1.1] tracking-[-0.02em]">{r.label}</span>
        </span>
        <RecoveryScale value={r.value} />
        <span className="block text-[13px] leading-snug text-cocoa-light">{r.text}</span>
      </button>
    )
  if (size === 'tall') {
    const v = Math.max(0, Math.min(100, r.value))
    return (
      <button onClick={open} className="card press flex h-full w-full gap-3 text-left">
        <span className="flex min-w-0 flex-1 flex-col gap-2">
          <Label>Erholung</Label>
          <span className="text-[22px] font-bold leading-[1.1] tracking-[-0.02em]">{r.label}</span>
          <span className="mt-auto line-clamp-5 text-[13px] leading-snug text-cocoa-light">{r.text}</span>
        </span>
        <span
          className="flex w-3 shrink-0 items-end overflow-hidden rounded-full bg-sand"
          role="meter"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(v)}
          aria-label="Erholung"
        >
          <span className="anim-grow-y block w-full rounded-full bg-brand/80" style={{ height: `${v}%` }} />
        </span>
      </button>
    )
  }
  return (
    <button onClick={open} className="card press flex h-full w-full flex-col justify-between gap-3 text-left">
      <span className="flex items-baseline justify-between gap-2">
        <Label>Erholung</Label>
        <span className="text-sm font-bold">{r.label}</span>
      </span>
      <RecoveryScale value={r.value} />
      <span className="block text-[13px] text-cocoa-light">{r.text}</span>
    </button>
  )
}

/** Schlafphasen als ein Balken (Tiefschlaf Akzent, Rest in Grautönen). */
function StageBar({ s, legend = false }: { s: HealthSleep; legend?: boolean }) {
  const parts = [
    { k: 3, label: 'Tief', min: s.deep_min },
    { k: 4, label: 'REM', min: s.rem_min },
    { k: 2, label: 'Leicht', min: s.light_min },
    { k: 1, label: 'Wach', min: s.awake_min },
  ].filter((p): p is { k: number; label: string; min: number } => p.min != null && p.min > 0)
  const total = parts.reduce((a, p) => a + p.min, 0)
  if (!total) return null
  return (
    <span className="block w-full space-y-1.5">
      <span className="flex h-2.5 w-full gap-[3px] overflow-hidden" aria-hidden>
        {parts.map((p) => (
          <span
            key={p.k}
            className={`anim-grow-x h-full rounded-[4px] ${STAGE_BG[p.k]}`}
            style={{ width: `${(p.min / total) * 100}%` }}
          />
        ))}
      </span>
      {legend && (
        <span className="flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-cocoa-light">
          {parts.map((p) => (
            <span key={p.k} className="tabular inline-flex items-center gap-1">
              <span className={`h-2 w-2 rounded-[3px] ${STAGE_BG[p.k]}`} aria-hidden />
              {p.label} {hoursText(p.min).replace(' h', '')}
            </span>
          ))}
        </span>
      )}
    </span>
  )
}

const clock = (iso: string) => new Date(iso).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })

function SleepWidget({ t, size }: { t: TodaySummary; size: WidgetSize }) {
  const navigate = useNavigate()
  const { data: list } = useHealthSleep(30)
  const s = t.sleep
  const open = () => navigate('/sleep')
  // schmale Kachel: ohne „h“ hinter den Phasen, damit es in eine Zeile passt
  const hm = (min: number) => hoursText(min).replace(' h', '')
  const stagesLine = s && (
    <span className="text-xs text-cocoa-light">
      {s.deep_min != null ? `Tief ${hm(s.deep_min)}` : 'letzte Nacht'}
      {s.rem_min != null && ` · REM ${hm(s.rem_min)}`}
    </span>
  )
  if (!s || size === 'small')
    return (
      <Tile icon={<BedDouble size={15} />} title="Schlaf" onClick={open} small className="justify-between gap-2">
        {s ? (
          <span className="space-y-1.5">
            <span className="tabular block text-2xl font-bold leading-none">{hoursText(s.asleep_min)}</span>
            <span className="block">{stagesLine}</span>
          </span>
        ) : (
          <Pending />
        )}
      </Tile>
    )
  const days = lastDays(t.day)
  const byDate = new Map((list ?? []).map((x) => [x.date, x.asleep_min]))
  const values = days.map((d) => byDate.get(d) ?? 0)
  const known = values.filter((v) => v > 0)
  const avg = known.length ? known.reduce((a, b) => a + b, 0) / known.length : null
  const hasStages = [s.deep_min, s.rem_min, s.light_min].some((m) => m != null && m > 0)
  const big = (
    <span className="flex items-end justify-between gap-3">
      <BigNum value={hoursText(s.asleep_min).replace(' h', '')} unit="h" size={size === 'large' ? 'lg' : 'md'} />
      <span className="tabular text-xs text-cocoa-light">
        {clock(s.start_at)} – {clock(s.end_at)}
      </span>
    </span>
  )
  if (size === 'wide')
    return (
      <Tile title="Schlaf · letzte Nacht" onClick={open} className="justify-between gap-3">
        {big}
        {hasStages ? <StageBar s={s} legend /> : <CapsuleBars values={values} height={28} />}
      </Tile>
    )
  if (size === 'tall')
    return (
      <Tile title="Schlaf" onClick={open} className="justify-between gap-2">
        <span className="space-y-1.5">
          <BigNum value={hoursText(s.asleep_min).replace(' h', '')} unit="h" />
          <span className="block">{stagesLine}</span>
        </span>
        <span className="space-y-1.5">
          <DayBars days={days} values={values} height={84} />
          {avg != null && (
            <span className="tabular block text-[11px] text-cocoa-muted">Ø {hoursText(avg)} pro Nacht</span>
          )}
        </span>
      </Tile>
    )
  return (
    <Tile title="Schlaf · letzte Nacht" onClick={open} className="justify-between gap-3">
      {big}
      {hasStages && <StageBar s={s} legend />}
      <span className="flex items-end gap-4">
        <span className="min-w-0 flex-1">
          <DayBars days={days} values={values} height={hasStages ? 58 : 96} />
        </span>
        {avg != null && (
          <span className="shrink-0 pb-5 text-right">
            <span className="tabular block text-[15px] font-bold leading-tight">{hoursText(avg)}</span>
            <span className="block text-[11px] text-cocoa-muted">Ø 7 Nächte</span>
          </span>
        )}
      </span>
    </Tile>
  )
}

function BedtimeWidget({ size }: { size: WidgetSize }) {
  const navigate = useNavigate()
  const plan = useSleepPlan()
  if (size === 'wide' && plan)
    return (
      <Tile
        icon={<Moon size={15} />}
        title="Schlafenszeit"
        onClick={() => navigate('/sleep')}
        className="justify-between gap-2"
      >
        <span className="flex items-end justify-between gap-4">
          <span className="space-y-1.5">
            <BigNum value={plan.bedAt} unit="Uhr" />
            <span className="block text-xs text-cocoa-light">für {hoursText(plan.needMin)} Schlaf</span>
          </span>
          <span className="min-w-0 text-right">
            <span className="tabular block text-[15px] font-bold leading-tight">{plan.wake}</span>
            <span className="block truncate text-[11px] text-cocoa-muted">aufstehen</span>
          </span>
        </span>
      </Tile>
    )
  return (
    <Tile
      icon={<Moon size={15} />}
      title="Schlafenszeit"
      onClick={() => navigate('/sleep')}
      small
      className="justify-between gap-2"
    >
      {plan ? (
        <span className="space-y-1.5">
          <span className="tabular block text-2xl font-bold leading-none">{plan.bedAt}</span>
          <span className="block text-xs text-cocoa-light">für {hoursText(plan.needMin)} Schlaf</span>
        </span>
      ) : (
        <Pending />
      )}
    </Tile>
  )
}

function JournalWidget() {
  const navigate = useNavigate()
  return (
    <div className="card h-full space-y-3">
      <button className="flex w-full items-center gap-2 text-left" onClick={() => navigate('/journal')}>
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-sand text-cocoa-light">
          <NotebookPen size={15} />
        </span>
        <span className="min-w-0 flex-1 truncate text-[13px] font-semibold text-cocoa-light">Journal</span>
        <ChevronRight size={15} className="shrink-0 text-cocoa-muted" />
      </button>
      <JournalCheckIn compact />
    </div>
  )
}

function StepsWidget({ t, size }: { t: TodaySummary; size: WidgetSize }) {
  const navigate = useNavigate()
  const { data: daily } = useHealthDaily(30)
  const goal = STEP_GOAL
  if (t.steps == null)
    return (
      <Tile icon={<Footprints size={15} />} title="Schritte">
        <Pending />
      </Tile>
    )
  const steps = t.steps
  const open = () => navigate('/vitals')
  if (size === 'small')
    return (
      <Tile icon={<Footprints size={15} />} title="Schritte" onClick={open} small className="justify-between gap-2">
        <span className="flex items-center gap-3">
          <Ring value={steps / goal} size={46} stroke={5} color="rgb(var(--c-ruby))" />
          <span className="min-w-0">
            <span className="tabular block text-xl font-bold leading-none">{fmt(steps)}</span>
            <span className="text-xs text-cocoa-light">von {fmt(goal)}</span>
          </span>
        </span>
      </Tile>
    )
  const days = lastDays(t.day)
  const byDate = new Map((daily ?? []).map((d) => [d.date, d.steps ?? 0]))
  const values = days.map((d) => (d === t.day ? steps : (byDate.get(d) ?? 0)))
  const known = values.filter((v) => v > 0)
  const avg = known.length ? known.reduce((a, b) => a + b, 0) / known.length : 0
  if (size === 'wide')
    return (
      <Tile icon={<Footprints size={15} />} title="Schritte" onClick={open} className="justify-between gap-2">
        <span className="flex items-center gap-4">
          <Ring value={steps / goal} size={60} stroke={6} color="rgb(var(--c-ruby))" />
          <span className="min-w-0 shrink-0">
            <span className="tabular block text-[26px] font-bold leading-none tracking-[-0.035em]">{fmt(steps)}</span>
            <span className="text-xs text-cocoa-light">von {fmt(goal)}</span>
          </span>
          <span className="min-w-0 flex-1">
            <DayBars days={days} values={values} height={40} />
          </span>
        </span>
      </Tile>
    )
  if (size === 'tall')
    return (
      <Tile icon={<Footprints size={15} />} title="Schritte" onClick={open} className="justify-between gap-2">
        <span className="flex flex-col items-center gap-1.5">
          <Ring value={steps / goal} size={96} stroke={9} color="rgb(var(--c-ruby))">
            <span className="tabular text-[19px] font-bold tracking-[-0.03em]">{fmt(steps)}</span>
          </Ring>
          <span className="text-xs text-cocoa-light">von {fmt(goal)}</span>
        </span>
        <DayBars days={days} values={values} height={50} />
      </Tile>
    )
  return (
    <Tile icon={<Footprints size={15} />} title="Schritte" onClick={open} className="justify-between gap-3">
      <span className="flex items-center gap-5">
        <Ring value={steps / goal} size={112} stroke={10} color="rgb(var(--c-ruby))">
          <span className="text-center">
            <span className="tabular block text-[22px] font-bold leading-none tracking-[-0.03em]">{fmt(steps)}</span>
            <span className="text-[11px] text-cocoa-light">von {fmt(goal)}</span>
          </span>
        </Ring>
        <span className="min-w-0 flex-1">
          <DayBars days={days} values={values} height={92} />
        </span>
      </span>
      <span className="grid grid-cols-3 gap-2 border-t border-sand pt-2.5">
        <Stat value={fmt(Math.max(0, goal - steps))} label="bis zum Ziel" />
        <Stat value={fmt(avg)} label="Ø 7 Tage" />
        <Stat value={`${known.filter((v) => v >= goal).length} / 7`} label="Ziel erreicht" />
      </span>
    </Tile>
  )
}

function LastActivityWidget({ t, size }: { t: TodaySummary; size: WidgetSize }) {
  const navigate = useNavigate()
  const a = t.lastActivity
  if (!a)
    return (
      <Tile icon={<Activity size={15} />} title="Letzte Aktivität">
        <span className="text-sm text-cocoa-light">Noch keine Aktivität</span>
        <ConnectWatch />
      </Tile>
    )
  if (size === 'small')
    return (
      <Tile
        title="Letzte Aktivität"
        onClick={() => navigate(`/cardio/${a.id}`)}
        small
        className="justify-between gap-2"
      >
        <span className="space-y-1.5">
          <span className="tabular block text-2xl font-bold leading-none">
            {a.distance_m ? kmText(a.distance_m) : durationText(a.duration_s)}
          </span>
          <span className="block truncate text-xs text-cocoa-light">
            <ActivityIcon type={a.type} size={12} className="-mt-0.5 mr-1 inline" />
            {a.title || ACTIVITY_LABEL[a.type]} · {dayLabel(actDay(a.started_at))}
          </span>
        </span>
      </Tile>
    )
  const d = routePath(a.route, 88, 64)
  return (
    <Tile
      icon={<Activity size={15} />}
      title={`${a.title || ACTIVITY_LABEL[a.type]} · ${dayLabel(actDay(a.started_at))}`}
      onClick={() => navigate(`/cardio/${a.id}`)}
      className="justify-between gap-2.5"
    >
      <span className="flex w-full items-center gap-3">
        <span className="grid min-w-0 flex-1 grid-cols-3 gap-2">
          <Stat value={kmText(a.distance_m)} label="Distanz" />
          <Stat value={durationText(a.duration_s)} label="Dauer" />
          <Stat value={paceText(a) ?? (a.avg_hr ? `${a.avg_hr} bpm` : '–')} label={paceText(a) ? 'Tempo' : 'Puls'} />
        </span>
        {d && (
          <svg width={88} height={64} className="shrink-0 rounded-xl bg-sand/60">
            <path
              d={d}
              fill="none"
              style={{ stroke: 'rgb(var(--c-ruby))' }}
              strokeWidth={2.5}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          </svg>
        )}
      </span>
    </Tile>
  )
}

function HeartWidget({ t, size }: { t: TodaySummary; size: WidgetSize }) {
  const navigate = useNavigate()
  const { data: daily } = useHealthDaily(30)
  const has = t.restingHr != null || t.hrv != null
  if (size === 'wide' && has) {
    // Ruhepuls der letzten zwei Wochen (ältester zuerst) – fehlende Tage einfach weglassen
    const days = lastDays(t.day, 14)
    const byDate = new Map((daily ?? []).map((d) => [d.date, d.resting_hr]))
    const line = days.map((d) => byDate.get(d)).filter((v): v is number => v != null)
    return (
      <Tile
        icon={<HeartPulse size={15} />}
        title="Herz"
        onClick={() => navigate('/vitals')}
        className="justify-between gap-2"
      >
        <span className="flex items-end gap-4">
          <span className="grid shrink-0 grid-cols-2 gap-4">
            {t.restingHr != null && (
              <span>
                <BigNum value={t.restingHr} unit="bpm" />
                <span className="mt-1 block text-[11px] text-cocoa-muted">Ruhepuls</span>
              </span>
            )}
            {t.hrv != null && (
              <span>
                <BigNum value={Math.round(t.hrv)} unit="ms" />
                <span className="mt-1 block text-[11px] text-cocoa-muted">Erholung (HRV)</span>
              </span>
            )}
          </span>
          {line.length >= 2 && (
            <span className="min-w-0 flex-1 pb-1">
              <Spark values={line} height={44} />
            </span>
          )}
        </span>
      </Tile>
    )
  }
  return (
    <Tile
      icon={<HeartPulse size={15} />}
      title="Herz"
      onClick={() => navigate('/vitals')}
      small={size === 'small'}
      className="justify-between gap-2"
    >
      {has ? (
        <span className="space-y-1.5">
          <span className="tabular block text-2xl font-bold leading-none">
            {t.restingHr ?? '–'} <span className="text-sm font-semibold text-cocoa-light">bpm Ruhe</span>
          </span>
          <span className="block text-xs text-cocoa-light">
            {t.hrv != null ? `Erholung (HRV) ${Math.round(t.hrv)} ms` : 'HRV noch nicht gemessen'}
          </span>
        </span>
      ) : (
        <Pending />
      )}
    </Tile>
  )
}

function CardioWeekWidget({ t, size }: { t: TodaySummary; size: WidgetSize }) {
  const navigate = useNavigate()
  const w = t.cardioWeek
  if (size === 'wide' && w?.count)
    return (
      <Tile
        icon={<Activity size={15} />}
        title="Ausdauer-Woche"
        onClick={() => navigate('/cardio')}
        className="justify-between gap-2"
      >
        <span className="flex items-end justify-between gap-4">
          <span className="space-y-1.5">
            <span className="tabular block text-[26px] font-bold leading-none tracking-[-0.035em]">
              {kmText(w.distance_m)}
            </span>
            <span className="block text-xs text-cocoa-light">
              {w.count}× · {durationText(w.duration_s)}
            </span>
          </span>
          <span className="min-w-0 space-y-1 text-right">
            {w.byType.slice(0, 2).map((x) => (
              <span key={x.type} className="tabular block truncate text-[13px]">
                <ActivityIcon type={x.type} size={12} className="-mt-0.5 mr-1 inline text-cocoa-muted" />
                <b className="font-semibold">{x.distance_m ? kmText(x.distance_m) : durationText(x.duration_s)}</b>
                <span className="text-cocoa-muted"> · {x.count}×</span>
              </span>
            ))}
          </span>
        </span>
      </Tile>
    )
  return (
    <Tile
      icon={<Activity size={15} />}
      title="Ausdauer-Woche"
      onClick={() => navigate('/cardio')}
      small={size === 'small'}
      className="justify-between gap-2"
    >
      <span className="space-y-1.5">
        <span className="tabular block text-2xl font-bold leading-none">{w ? kmText(w.distance_m) : '–'}</span>
        <span className="block text-xs text-cocoa-light">
          {w?.count ? `${w.count}× · ${durationText(w.duration_s)}` : 'diese Woche noch nichts'}
        </span>
      </span>
    </Tile>
  )
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <span className="min-w-0">
      <span className="tabular block truncate text-[15px] font-bold leading-tight">{value}</span>
      <span className="block truncate text-[11px] text-cocoa-muted">{label}</span>
    </span>
  )
}

// ---------- Zyklus ----------

function CycleWidget({ size }: { size: WidgetSize }) {
  const navigate = useNavigate()
  const c = useCycleState()
  return (
    <Tile
      icon={<Droplet size={15} />}
      title="Zyklus"
      onClick={() => navigate('/cycle')}
      small={size === 'small'}
      className="justify-between gap-2.5"
    >
      {c ? (
        size === 'small' ? (
          <span className="space-y-1.5">
            <span className="tabular block text-2xl font-bold leading-none">Tag {c.day}</span>
            <span className="block truncate text-xs text-cocoa-light">{PHASE_LABEL[c.phase]}</span>
          </span>
        ) : (
          <span className="space-y-1.5">
            <span className="flex items-baseline gap-2">
              <span className="tabular text-2xl font-bold leading-none">Tag {c.day}</span>
              <span className="text-sm font-semibold text-cocoa-light">{PHASE_LABEL[c.phase]}</span>
            </span>
            <span className="block text-xs text-cocoa-light">{trainingHint(c)}</span>
          </span>
        )
      ) : (
        <span className="text-sm font-semibold text-brand">Letzte Periode eintragen</span>
      )}
    </Tile>
  )
}

// ---------- Training ----------

function NextWorkoutWidget({ t, size }: { t: TodaySummary; size: WidgetSize }) {
  const navigate = useNavigate()
  const title = t.trainedToday ? 'Heute schon trainiert' : t.restDay ? 'Ruhetag' : (t.nextWorkout ?? 'Freies Training')
  const sub = t.trainedToday
    ? 'Stark!'
    : t.restDay
      ? 'Erholung gehört dazu'
      : t.nextWorkout
        ? 'Laut deinem Plan'
        : 'Plan wählen oder loslegen'
  const start = !t.trainedToday && !t.restDay
  if (size === 'small')
    return (
      <button
        onClick={() => navigate('/')}
        className="card press flex h-full w-full flex-col justify-between gap-2 text-left"
      >
        <Label>Training heute</Label>
        <span className="line-clamp-2 text-[17px] font-bold leading-tight">{title}</span>
        {start ? (
          <span className="flex h-8 w-fit items-center rounded-[10px] bg-cocoa px-3 text-[13px] font-semibold text-bg">
            Start
          </span>
        ) : (
          <span className="truncate text-xs text-cocoa-light">{sub}</span>
        )}
      </button>
    )
  return (
    <button
      onClick={() => navigate('/')}
      className="card flex h-full w-full items-center gap-3 text-left transition active:scale-[0.99]"
    >
      <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-sand text-cocoa">
        <Dumbbell size={22} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[11px] font-semibold uppercase tracking-wider text-cocoa-muted">
          Training heute
        </span>
        <span className="block truncate text-[17px] font-bold">{title}</span>
        <span className="block truncate text-xs text-cocoa-light">{sub}</span>
      </span>
      {start && <span className="rounded-[10px] bg-cocoa px-3.5 py-1.5 text-sm font-semibold text-bg">Start</span>}
    </button>
  )
}

function StreakWidget({ t, size }: { t: TodaySummary; size: WidgetSize }) {
  const navigate = useNavigate()
  const bars = (
    <span className="flex gap-1" aria-label={`${t.weekDone} von ${t.weekGoal} Trainings diese Woche`}>
      {Array.from({ length: Math.max(t.weekGoal, t.weekDone) }, (_, i) => (
        <span
          key={i}
          className={`h-1.5 flex-1 rounded-full ${i < t.weekDone ? 'bg-brand' : 'bg-bg/20 dark:bg-white/15'}`}
        />
      ))}
    </span>
  )
  const unit = t.streakWeeks === 1 ? 'Woche' : 'Wochen'
  if (size === 'wide')
    return (
      <button
        onClick={() => navigate('/?view=verlauf')}
        className={`${INK_CLS} press flex h-full w-full items-stretch gap-5 text-left`}
      >
        <span className="flex min-w-0 flex-col justify-between gap-3">
          <InkLabel>Serie</InkLabel>
          <BigNum value={t.streakWeeks} unit={`${unit} in Folge`} size="lg" />
        </span>
        <span className="flex min-w-0 flex-1 flex-col justify-between gap-3">
          <span className={`text-right text-[12px] font-semibold ${INK_SUB}`}>Diese Woche</span>
          <span className="space-y-2">
            <span className="tabular block text-right text-[15px] font-bold">
              {t.weekDone} von {t.weekGoal}
            </span>
            {bars}
          </span>
        </span>
      </button>
    )
  return (
    <button
      onClick={() => navigate('/?view=verlauf')}
      className={`${INK_CLS} press flex h-full w-full flex-col justify-between gap-3 text-left`}
    >
      <InkLabel>Serie</InkLabel>
      <BigNum value={t.streakWeeks} unit={unit} size="md" />
      {bars}
    </button>
  )
}

function LastWorkoutWidget({ t, size }: { t: TodaySummary; size: WidgetSize }) {
  const navigate = useNavigate()
  const { data: allSets } = useAllSets()
  const last = lastSessionStats(allSets ?? [], shiftNext(t.trainingDay))
  if (size === 'wide' && last)
    return (
      <Tile
        icon={<Dumbbell size={15} />}
        title="Letztes Training"
        onClick={() => navigate('/history')}
        className="justify-between gap-2.5"
      >
        <span className="flex items-end justify-between gap-3">
          <BigNum value={last.sets} unit="Sätze" />
          <span className="text-xs text-cocoa-light">{dayLabel(last.date)}</span>
        </span>
        <span className="grid grid-cols-3 gap-2">
          <Stat value={`${fmt(last.volume)} kg`} label="Volumen" />
          {last.minutes ? <Stat value={`${last.minutes} min`} label="Dauer" /> : null}
          <Stat value={String(last.prs)} label={last.prs === 1 ? 'Rekord' : 'Rekorde'} />
        </span>
      </Tile>
    )
  return (
    <Tile
      icon={<Dumbbell size={15} />}
      title="Letztes Training"
      onClick={() => navigate('/history')}
      small={size === 'small'}
      className="justify-between gap-2"
    >
      {last ? (
        <span className="space-y-1.5">
          <span className="tabular block text-xl font-bold leading-none">{last.sets} Sätze</span>
          <span className="block text-xs text-cocoa-light">
            {dayLabel(last.date)}
            {last.prs > 0 && ` · ${last.prs} PR`}
          </span>
        </span>
      ) : (
        <span className="text-sm text-cocoa-light">Noch kein Training</span>
      )}
    </Tile>
  )
}

/** lastSessionStats sucht „vor“ einem Datum – heute soll mitzählen. */
function shiftNext(day: string) {
  const d = new Date(day + 'T12:00:00')
  d.setDate(d.getDate() + 1)
  return d.toISOString().slice(0, 10)
}

// ---------- Ernährung ----------

interface Macro {
  key: string
  label: string
  short: string
  eaten: number
  target: number
}

/** Eiweiß, Kohlenhydrate, Fett heute (Eiweiß wie auf „Heute“, der Rest aus dem Tagebuch). */
function useMacros(t: TodaySummary): Macro[] {
  const { data: settings } = useNutritionSettings()
  const { data: entries } = useFoodEntries(t.day)
  const tot = sumEntries(entries ?? [])
  return [
    { key: 'p', label: 'Eiweiß', short: 'Eiweiß', eaten: t.proteinEaten, target: t.proteinTarget },
    {
      key: 'c',
      label: 'Kohlenhydrate',
      short: 'KH',
      eaten: Math.round(tot.carbs),
      target: settings?.carbs_target ?? 0,
    },
    { key: 'f', label: 'Fett', short: 'Fett', eaten: Math.round(tot.fat), target: settings?.fat_target ?? 0 },
  ]
}
const macroPct = (m: Macro) => (m.target ? m.eaten / m.target : 0)
const overCls = (p: number) => (p > 1.05 ? 'bg-gold' : 'bg-brand')

/** Makros als kleine senkrechte Füllstände nebeneinander; `narrow` = Wert unter dem Füllstand (schmale Kachel). */
function MacroFills({ macros, narrow = false, low = false }: { macros: Macro[]; narrow?: boolean; low?: boolean }) {
  return (
    <span className={`grid w-full grid-cols-3 ${narrow ? 'gap-1' : 'gap-2'}`}>
      {macros.map((m) => {
        const p = macroPct(m)
        return narrow ? (
          <span key={m.key} className="flex min-w-0 flex-col items-center gap-1 text-center">
            <VFill pct={p} className={`bg-sand ${low ? '!h-8' : ''}`} barClass={overCls(p)} />
            <span className="tabular block max-w-full truncate text-[12px] font-bold leading-tight">{m.eaten} g</span>
            <span className="-mt-1 block max-w-full truncate text-[10px] text-cocoa-muted">{m.short}</span>
          </span>
        ) : (
          <span key={m.key} className="flex min-w-0 items-end gap-2">
            <VFill pct={p} className="shrink-0 bg-sand" barClass={overCls(p)} />
            <span className="min-w-0">
              <span className="tabular block truncate text-[13px] font-bold leading-tight">{m.eaten} g</span>
              <span className="block truncate text-[11px] text-cocoa-muted">{m.short}</span>
            </span>
          </span>
        )
      })}
    </span>
  )
}

function KcalWidget({ t, size }: { t: TodaySummary; size: WidgetSize }) {
  const navigate = useNavigate()
  const macros = useMacros(t)
  const left = t.kcalTarget - t.kcalEaten
  const pct = t.kcalTarget ? t.kcalEaten / t.kcalTarget : 0
  const open = () => navigate('/nutrition')
  // Ohne Ziel keine Schein-Werte („0 / 0 kcal“), sondern direkt zur Einrichtung
  if (!t.kcalTarget)
    return (
      <button
        onClick={() => navigate('/nutrition?setup=1')}
        className={`card press flex h-full w-full gap-3 text-left ${size === 'small' || size === 'tall' ? 'flex-col justify-between' : 'items-center'}`}
      >
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-cocoa text-bg">
          <Flame size={18} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-bold">Kalorienziel festlegen</span>
          <span className="block text-xs text-cocoa-light">
            {t.kcalEaten > 0 ? `Heute ${fmt(t.kcalEaten)} kcal gegessen · ` : ''}2 Minuten, dann siehst du, was übrig
            ist
          </span>
        </span>
        {(size === 'wide' || size === 'large') && <ChevronRight size={16} className="shrink-0 text-cocoa-muted" />}
      </button>
    )
  const word = `kcal ${left >= 0 ? 'übrig' : 'drüber'}`
  const center = (num: 'md' | 'lg' | 'xl') => (
    <>
      <BigNum value={<CountUp value={Math.abs(left)} />} size={num} />
      <p className="mt-1 text-xs text-cocoa-light">{word}</p>
    </>
  )
  if (size === 'small')
    return (
      <button onClick={open} className="card press flex h-full w-full flex-col justify-between gap-2 text-left">
        <Label>Kalorien</Label>
        <span className="flex items-end justify-between gap-2">
          <span className="min-w-0">
            <BigNum value={<CountUp value={Math.abs(left)} />} />
            <span className="mt-1 block text-xs text-cocoa-light">{word}</span>
          </span>
          <span className="w-[34%] max-w-14 shrink-0 pb-0.5">
            <Gauge pct={pct} width={56} stroke={7} fluid />
          </span>
        </span>
      </button>
    )
  if (size === 'tall')
    return (
      <button onClick={open} className="card press flex h-full w-full flex-col justify-between gap-3 text-left">
        <Label>Kalorien</Label>
        <Gauge pct={pct} width={140} stroke={12} fluid>
          {center('md')}
        </Gauge>
        <MacroFills macros={macros} narrow />
      </button>
    )
  if (size === 'large')
    return (
      <button onClick={open} className="card press flex h-full w-full flex-col justify-between gap-3 text-left">
        <span className="flex items-baseline justify-between gap-2">
          <Label>Kalorien</Label>
          <span className="tabular text-[13px] text-cocoa-light">
            <b className="font-semibold text-cocoa">{fmt(t.kcalEaten)}</b> von {fmt(t.kcalTarget)} kcal
          </span>
        </span>
        <span className="block w-full max-w-[230px] self-center">
          <Gauge pct={pct} width={230} stroke={18} fluid>
            {center('xl')}
          </Gauge>
        </span>
        <span className="grid grid-cols-3 gap-3">
          {macros.map((m) => {
            const p = macroPct(m)
            return (
              <span key={m.key} className="min-w-0 space-y-1.5">
                <span className="block truncate text-[11px] text-cocoa-muted">{m.label}</span>
                <span className="tabular block truncate text-[13px] font-bold leading-none">
                  {m.eaten}
                  <span className="font-medium text-cocoa-muted"> / {m.target} g</span>
                </span>
                <span className="block h-1.5 overflow-hidden rounded-full bg-sand">
                  <span
                    className={`anim-grow-x block h-full rounded-full ${overCls(p)}`}
                    style={{ width: `${Math.min(100, p * 100)}%` }}
                  />
                </span>
              </span>
            )
          })}
        </span>
      </button>
    )
  return (
    <button onClick={open} className="card press flex h-full w-full items-center gap-5 text-left">
      <span className="w-[132px] shrink-0">
        <Gauge pct={pct} width={132} stroke={11} fluid>
          {center('md')}
        </Gauge>
      </span>
      <span className="flex min-w-0 flex-1 flex-col justify-between gap-3 self-stretch">
        <span className="flex items-baseline justify-between gap-2">
          <Label>Kalorien</Label>
          <span className="tabular truncate text-[12px] text-cocoa-muted">von {fmt(t.kcalTarget)}</span>
        </span>
        <MacroFills macros={macros} narrow low />
      </span>
    </button>
  )
}

function WaterWidget({ t, size }: { t: TodaySummary; size: WidgetSize }) {
  const setWater = useSetWater()
  const glasses = Math.max(1, Math.round(t.waterTarget / 250))
  const liters = (ml: number) => (ml / 1000).toLocaleString('de-DE', { maximumFractionDigits: 2 })
  const add = (ml: number) => setWater.mutate({ date: t.day, ml: t.waterMl + ml })
  const btn = (ml: number, cls = '') => (
    <button
      key={ml}
      aria-label={`${ml} ml trinken`}
      className={`press flex h-9 items-center justify-center gap-1 rounded-[10px] pl-2.5 pr-3.5 text-[13px] font-semibold ${
        ml === 250 ? 'bg-cocoa text-bg' : 'bg-sand text-cocoa'
      } ${cls}`}
      onClick={() => add(ml)}
    >
      <Plus size={15} strokeWidth={2.8} /> {ml} ml
    </button>
  )
  const num = <BigNum value={liters(t.waterMl)} unit={`/ ${liters(t.waterTarget)} l`} size="md" />
  if (size === 'wide')
    return (
      <div className="card flex h-full w-full flex-col justify-between gap-3">
        <span className="flex items-start justify-between gap-3">
          <span className="space-y-2.5">
            <Label>Wasser</Label>
            {num}
          </span>
          <span className="flex shrink-0 gap-2">
            {btn(250)}
            {btn(500)}
          </span>
        </span>
        <Segments value={t.waterMl / 250} total={Math.min(12, glasses)} thick />
      </div>
    )
  if (size === 'tall' || size === 'large') {
    const large = size === 'large'
    return (
      <div className={`card flex h-full w-full items-stretch ${large ? 'gap-5' : 'gap-3'}`}>
        <span className="flex min-w-0 flex-1 flex-col justify-between gap-2">
          <span className="space-y-2.5">
            <Label>Wasser</Label>
            <BigNum value={liters(t.waterMl)} unit="l" size={large ? 'xl' : 'lg'} />
            <span className="block text-xs text-cocoa-light">
              von {liters(t.waterTarget)} l
              {large && ` · ${Math.round((t.waterMl / Math.max(1, t.waterTarget)) * 100)} %`}
            </span>
          </span>
          <span className={`flex gap-2 ${large ? '' : 'flex-col'}`}>
            {btn(250, large ? 'flex-1' : 'w-full')}
            {btn(500, large ? 'flex-1' : 'w-full')}
          </span>
        </span>
        <Segments
          value={t.waterMl / 250}
          total={Math.min(12, glasses)}
          vertical
          thick
          className={large ? '!w-16' : ''}
        />
      </div>
    )
  }
  return (
    <div className="card flex h-full w-full items-stretch gap-3">
      <span className="flex min-w-0 flex-1 flex-col justify-between gap-2">
        <Label>Wasser</Label>
        {num}
        {btn(250, 'w-fit')}
      </span>
      <Segments value={t.waterMl / 250} total={Math.min(12, glasses)} vertical />
    </div>
  )
}

// ---------- Community ----------

function FriendsWidget({ t, size }: { t: TodaySummary; size: WidgetSize }) {
  const navigate = useNavigate()
  const { user } = useAuth()
  const { data } = useLeaderboard()
  const friends = (data ?? []).filter((f) => f.user_id !== user?.id)
  const active = friends.filter((f) => f.last_workout === t.trainingDay)
  if (size === 'small' && friends.length)
    return (
      <Tile
        icon={<Users size={15} />}
        title="Freunde"
        onClick={() => navigate('/social')}
        small
        className="justify-between gap-2"
      >
        <span className="space-y-1.5">
          <BigNum value={active.length} unit={`von ${friends.length}`} />
          <span className="block truncate text-xs text-cocoa-light">heute im Gym</span>
        </span>
      </Tile>
    )
  return (
    <Tile
      icon={<Users size={15} />}
      title="Freunde"
      onClick={() => navigate('/social')}
      className="justify-between gap-2.5"
    >
      {friends.length === 0 ? (
        <span className={`flex gap-3 ${size === 'small' ? 'flex-col' : 'items-end justify-between'}`}>
          <span className="text-sm text-cocoa-light">Zusammen bleibt man dran.</span>
          <span className="flex h-8 w-fit shrink-0 items-center rounded-[10px] bg-cocoa px-3 text-[13px] font-semibold text-bg">
            Einladen
          </span>
        </span>
      ) : (
        <span className="text-sm">
          {active.length ? (
            <>
              <b>
                {active
                  .map((f) => shortName(f.display_name))
                  .slice(0, 3)
                  .join(', ')}
              </b>
              {active.length > 3 && ` +${active.length - 3}`} {active.length === 1 ? 'war' : 'waren'} heute schon im Gym
            </>
          ) : (
            <span className="text-cocoa-light">
              Heute war noch keiner deiner {friends.length} Freunde aktiv – sei der Erste!
            </span>
          )}
        </span>
      )}
    </Tile>
  )
}

/** Widget-ID → Inhalt in der gewünschten Größe. */
export function renderWidget(id: WidgetId, t: TodaySummary, size: WidgetSize = 'wide'): ReactNode {
  switch (id) {
    case 'readiness':
      return <ReadinessWidget t={t} size={size} />
    case 'recovery':
      return <RecoveryWidget t={t} size={size} />
    case 'cycle':
      return <CycleWidget size={size} />
    case 'cardioPlan':
      return <CardioPlanCard />
    case 'nextWorkout':
      return <NextWorkoutWidget t={t} size={size} />
    case 'streak':
      return <StreakWidget t={t} size={size} />
    case 'kcal':
      return <KcalWidget t={t} size={size} />
    case 'water':
      return <WaterWidget t={t} size={size} />
    case 'quests':
      return <QuestStrip area="training" />
    case 'sleep':
      return <SleepWidget t={t} size={size} />
    case 'steps':
      return <StepsWidget t={t} size={size} />
    case 'lastActivity':
      return <LastActivityWidget t={t} size={size} />
    case 'heart':
      return <HeartWidget t={t} size={size} />
    case 'cardioWeek':
      return <CardioWeekWidget t={t} size={size} />
    case 'supplements':
      return <SupplementCard date={t.day} />
    case 'weight':
      return <BodyWeightCard />
    case 'friends':
      return <FriendsWidget t={t} size={size} />
    case 'lastWorkout':
      return <LastWorkoutWidget t={t} size={size} />
    case 'bedtime':
      return <BedtimeWidget size={size} />
    case 'journal':
      return <JournalWidget />
    case 'activities':
      return <ActivitiesCard />
  }
}
