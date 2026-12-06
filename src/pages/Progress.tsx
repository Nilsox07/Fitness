import type { ReactNode } from 'react'
import { useMounted } from '../components/ui/CountUp'
import { useNavigate } from 'react-router-dom'
import {
  Activity,
  Apple,
  BedDouble,
  CalendarDays,
  Droplet,
  ChevronRight,
  HeartPulse,
  NotebookPen,
  Scale,
  type LucideIcon,
  Trophy,
} from 'lucide-react'
import { useBuddyLevel } from '../components/buddy/useBuddy'
import { TabHeader } from '../components/ui/TabHeader'
import { enter } from '../components/home/motion'
import { useToday } from '../hooks/useToday'
import { useCycleState } from '../hooks/useCycle'
import { useBodyWeights } from '../hooks/useBodyWeight'
import { useAllSets } from '../hooks/useWorkouts'
import { useHealthActivities, useHealthDaily, useHealthSleep } from '../hooks/useHealth'
import { useAllFoodEntries } from '../hooks/useNutrition'
import { useInsights } from '../hooks/useInsights'
import { topInsights } from '../lib/insights'
import { InsightList } from '../components/insights/InsightList'
import { SectionLabel } from '../components/progress/ProgressHeader'
import { usePrefs } from '../lib/prefs'
import { hoursText } from '../lib/health'
import { isoWeekKey, isPerformed, setVolume } from '../lib/analytics'
import { dailySeries, lastWeeks, trendPct, weeklySum } from '../lib/progressSeries'
import { useGoalPath } from '../hooks/useGoalPath'
import { goalPathLine } from '../lib/goalPath'
import { useJournal } from '../hooks/useJournal'
import { useJournalImpacts } from '../hooks/useRecovery'
import { habitLabel } from '../lib/journal'
import { impactLine } from '../components/journal/HabitImpactList'
import { useExercises } from '../hooks/useExercises'
import { InfoTip } from '../components/ui/InfoTip'
import { GLOSSARY } from '../lib/glossary'
import { useHeroBuddy } from '../components/home/useHeroBuddy'
import { BuddyPill } from '../components/home/HeroBuddy'
import { FlowLine, TubeChart } from '../components/fx/Liquid'

const fmt = (n: number) => Math.round(n).toLocaleString('de-DE')
const tons = (kg: number) =>
  kg >= 1000 ? `${(kg / 1000).toLocaleString('de-DE', { maximumFractionDigits: 1 })} t` : `${fmt(kg)} kg`

/**
 * Fortschritt-Übersicht wie Apple Health / Whoop: Kacheln mit großer Zahl und kleinem Verlauf,
 * jede führt zu ihren Details. Uhr- und Ernährungs-Kacheln nur mit Modul; fehlende Werte → Kachel weg.
 */
export default function Progress({ embedded = false }: { embedded?: boolean }) {
  const navigate = useNavigate()
  const { showNutrition, hasWatch, hasCycle } = usePrefs()
  const { data: journal = [] } = useJournal()
  const journalDays = journal.filter((e) => e.tags.length || e.feel != null).length
  const journalTop = useJournalImpacts().impacts.find((h) => h.status === 'ready' && h.main)
  const cycle = useCycleState()
  const t = useToday()
  const heroBuddy = useHeroBuddy('progress')
  const level = useBuddyLevel()
  const { data: weights } = useBodyWeights()
  const goalLine = goalPathLine(useGoalPath())
  const { data: allSets } = useAllSets()
  const { data: exercises } = useExercises()
  const { data: acts } = useHealthActivities(60)
  const { data: sleep } = useHealthSleep(14)
  const { data: daily } = useHealthDaily(14)
  const { data: food } = useAllFoodEntries()
  const top = topInsights(useInsights().insights)

  const today = t.trainingDay
  const weeks = lastWeeks(today, 8)
  const performed = (allSets ?? []).filter((s) => isPerformed(s))
  const volume = weeklySum(
    performed.map((s) => ({ date: s.date, value: setVolume(s) })),
    weeks,
  )
  const sessions = weeklySum(
    [...new Set(performed.map((s) => s.date))].map((date) => ({ date, value: 1 })),
    weeks,
  )
  const km = weeklySum(
    (acts ?? []).map((a) => ({ date: a.started_at.slice(0, 10), value: (a.distance_m ?? 0) / 1000 })),
    weeks,
  )
  const sleepSeries = dailySeries(
    (sleep ?? []).map((s) => ({ date: s.date, value: s.asleep_min })),
    t.day,
    7,
  )
  const rhrSeries = dailySeries(
    (daily ?? []).filter((d) => d.resting_hr != null).map((d) => ({ date: d.date, value: d.resting_hr! })),
    t.day,
    14,
  )
  const kcalSeries = dailySeries(
    (food ?? []).map((e) => ({ date: e.date, value: e.kcal })),
    t.day,
    7,
  )
  const sortedW = [...(weights ?? [])].sort((a, b) => a.date.localeCompare(b.date)).slice(-12)
  const lastW = sortedW[sortedW.length - 1]
  const firstW = sortedW[0]
  const wDelta =
    lastW && firstW && sortedW.length > 1 ? Math.round((lastW.weight_kg - firstW.weight_kg) * 10) / 10 : null

  const caps = t.caps
  const has = (k: keyof NonNullable<typeof caps>['has']) => !caps?.known || caps.has[k]
  const lastSleep = sleepSeries[sleepSeries.length - 1]
  const lastRhr = [...rhrSeries].reverse().find((v) => v != null) ?? null
  const volTrend = trendPct(volume.slice(-4))
  // Häufigste Übungen der letzten 8 Wochen: bestes Gewicht je Woche
  const exName = new Map((exercises ?? []).map((e) => [e.id, e.name]))
  const strength = (() => {
    const inRange = new Set(weeks)
    const recent = performed.filter((s) => s.weight > 0 && inRange.has(isoWeekKey(s.date)))
    const freq = new Map<string, number>()
    for (const s of recent) freq.set(s.exercise_id, (freq.get(s.exercise_id) ?? 0) + 1)
    return [...freq.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .filter(([id]) => exName.has(id))
      .map(([id]) => {
        const best = new Map<string, number>()
        for (const s of recent)
          if (s.exercise_id === id) {
            const k = isoWeekKey(s.date)
            best.set(k, Math.max(best.get(k) ?? 0, s.weight))
          }
        const pts = weeks.map((w) => best.get(w) ?? 0).filter((v) => v > 0)
        return {
          id,
          name: exName.get(id)!,
          series: pts,
          best: Math.max(...pts),
          delta: pts.length > 1 ? Math.round((pts[pts.length - 1] - pts[0]) * 10) / 10 : 0,
        }
      })
      .filter((x) => x.series.length > 1)
  })()
  let i = 1

  return (
    <div className="space-y-4">
      {!embedded && <TabHeader overline="Deine Entwicklung" title="Fortschritt" />}

      <BuddyPill buddy={heroBuddy} style={enter(i++)} />

      {/* Woche: Volumen als Glasröhren – die wichtigste Karte, volle Breite */}
      <section
        role="link"
        className="relative block w-full cursor-pointer overflow-hidden rounded-3xl bg-cocoa p-5 text-left text-bg dark:text-cocoa"
        style={enter(i++)}
        onClick={() => navigate('/analytics?view=strength')}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <InfoTip className="text-[11px] font-bold uppercase tracking-[0.14em]" info={GLOSSARY.volume}>
              Diese Woche
            </InfoTip>
            <p className="mt-1.5 flex items-baseline gap-1.5">
              <span className="tabular text-[40px] font-extrabold leading-none tracking-[-0.04em]">
                {tons(volume[volume.length - 1]).replace(/ (t|kg)$/, '')}
              </span>
              <span className="text-base font-semibold text-bg/60 dark:text-cocoa-light">
                {tons(volume[volume.length - 1]).endsWith(' t') ? 't' : 'kg'} bewegt
              </span>
            </p>
          </div>
          {volTrend != null && (
            <span className="tabular rounded-[10px] bg-white/15 px-2.5 py-1 text-xs font-extrabold">
              {volTrend > 0 ? '↑' : volTrend < 0 ? '↓' : ''} {Math.abs(Math.round(volTrend))} %
            </span>
          )}
        </div>
        <div className="mt-4">
          <TubeChart
            values={volume}
            highlight={volume.length - 1}
            height={110}
            gap={7}
            labels={weeks.map((_, k) => (k === weeks.length - 1 ? 'jetzt' : `−${weeks.length - 1 - k}`))}
          />
        </div>
      </section>

      {/* Kennzahlen: je ein eigenes Detail */}
      <div className="grid grid-cols-3 gap-2.5" style={enter(i++)}>
        <div className="glass rounded-[22px] p-3.5">
          <p className="text-[11px] text-cocoa-light">Trainings</p>
          <p className="tabular mt-1 text-[24px] font-extrabold leading-none">
            {t.weekDone}
            <span className="text-sm text-cocoa-light">/{t.weekGoal}</span>
          </p>
          <div className="mt-2.5 flex gap-1">
            {Array.from({ length: Math.max(1, t.weekGoal) }, (_, k) => (
              <span key={k} className={`h-1.5 flex-1 rounded-full ${k < t.weekDone ? 'bg-brand' : 'bg-cocoa/10'}`} />
            ))}
          </div>
        </div>
        <div className="glass rounded-[22px] p-3.5">
          <p className="text-[11px] text-cocoa-light">Serie</p>
          <p className="tabular mt-1 text-[24px] font-extrabold leading-none">
            {t.streakWeeks}
            <span className="text-sm text-cocoa-light"> Wo.</span>
          </p>
          <p className="mt-2 truncate text-[11px] font-bold text-brand">in Folge dabei</p>
        </div>
        <button className="glass rounded-[22px] p-3.5 text-left" onClick={() => navigate('/badges')}>
          <p className="text-[11px] text-cocoa-light">Level</p>
          <p className="tabular mt-1 text-[24px] font-extrabold leading-none">{level.level}</p>
          <p className="mt-2 flex items-center gap-1 truncate text-[11px] font-bold text-brand">
            <Trophy size={12} /> Erfolge
          </p>
        </button>
      </div>

      {/* Kraftverlauf: deine häufigsten Übungen als leuchtende Kurve */}
      {strength.length > 0 && (
        <section style={enter(i++)} className="space-y-2.5">
          <div className="flex items-baseline justify-between px-1 pt-2">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-cocoa-muted">Kraftverlauf</h2>
            <button
              className="text-[13px] font-semibold text-brand"
              onClick={() => navigate('/analytics?view=strength')}
            >
              Alle Übungen
            </button>
          </div>
          {strength.map((x) => (
            <button
              key={x.id}
              className="glass flex w-full items-center gap-3 rounded-[22px] px-4 py-3 text-left"
              onClick={() => navigate(`/exercises/${x.id}`)}
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-bold">{x.name}</span>
                <span className="tabular mt-0.5 block text-[24px] font-extrabold leading-none">
                  {x.best.toLocaleString('de-DE')}
                  <span className="text-[13px] font-medium text-cocoa-light"> kg</span>
                  {x.delta > 0 && (
                    <span className="ml-1.5 text-xs font-extrabold text-brand">+{x.delta.toLocaleString('de-DE')}</span>
                  )}
                </span>
              </span>
              <span className="w-32 shrink-0">
                <FlowLine points={x.series} height={44} />
              </span>
            </button>
          ))}
        </section>
      )}

      <div className="flex items-baseline justify-between px-1 pt-2">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-cocoa-muted">Alles auf einen Blick</h2>
      </div>
      <div className="grid grid-cols-2 gap-3 [&>*:last-child:nth-child(odd)]:col-span-2">
        {hasWatch && (
          <Tile
            icon={Activity}
            label="Ausdauer"
            onClick={() => navigate('/cardio')}
            index={i++}
            value={`${km[km.length - 1].toLocaleString('de-DE', { maximumFractionDigits: 1 })} km`}
            sub="diese Woche"
          >
            <Bars values={km} small />
          </Tile>
        )}
        {hasWatch && (has('sleep') || has('hrv')) && lastSleep != null && (
          <Tile
            icon={BedDouble}
            label="Schlaf"
            onClick={() => navigate('/sleep')}
            index={i++}
            value={lastSleep != null ? hoursText(lastSleep) : '–'}
            sub={t.readiness ? `Tagesform ${t.readiness.score}` : 'letzte Nacht'}
          >
            <Bars values={sleepSeries.map((v) => v ?? 0)} small />
          </Tile>
        )}
        {hasWatch && lastRhr != null && (
          <Tile
            icon={HeartPulse}
            label="Herz"
            onClick={() => navigate('/vitals')}
            index={i++}
            value={lastRhr != null ? `${lastRhr}` : '–'}
            unit={lastRhr != null ? 'bpm' : undefined}
            sub="Ruhepuls"
          >
            <Line values={rhrSeries} />
          </Tile>
        )}
        {showNutrition && (
          <Tile
            icon={Apple}
            label="Ernährung"
            onClick={() => navigate('/nutrition?view=woche')}
            index={i++}
            value={fmt(t.kcalEaten)}
            unit="kcal"
            sub={t.kcalTarget ? `Ziel ${fmt(t.kcalTarget)}` : 'heute'}
          >
            <Bars values={kcalSeries.map((v) => v ?? 0)} small target={t.kcalTarget || undefined} />
          </Tile>
        )}
        {hasCycle && (
          <Tile
            icon={Droplet}
            label="Zyklus"
            onClick={() => navigate('/cycle')}
            index={i++}
            value={cycle ? `Tag ${cycle.day}` : 'Eintragen'}
            sub={
              cycle
                ? cycle.onPeriod
                  ? 'Periode'
                  : `Periode in ${Math.max(0, cycle.daysUntilNext)} T.`
                : 'Periode & Phase'
            }
          >
            {cycle && <CycleBar day={cycle.day} length={cycle.length} period={cycle.periodLength} />}
          </Tile>
        )}
        <Tile
          icon={Scale}
          label="Gewicht"
          onClick={() => navigate('/body')}
          index={i++}
          value={lastW ? lastW.weight_kg.toLocaleString('de-DE') : '–'}
          unit={lastW ? 'kg' : undefined}
          sub={
            goalLine ??
            (wDelta != null ? `${wDelta > 0 ? '+' : ''}${wDelta.toLocaleString('de-DE')} kg` : 'Gewicht & Körperfett')
          }
        >
          <Line values={sortedW.map((w) => w.weight_kg)} />
        </Tile>
        <Tile
          icon={CalendarDays}
          label="Verlauf"
          onClick={() => navigate('/history?view=training')}
          index={i++}
          value={`${sessions.reduce((a, b) => a + b, 0)}`}
          sub="Trainings in 8 Wochen"
        >
          <Bars values={sessions} small />
        </Tile>
        <Tile
          icon={NotebookPen}
          label="Journal"
          onClick={() => navigate('/journal')}
          index={i++}
          value={journalDays > 0 ? `${journalDays}` : 'Eintragen'}
          unit={journalDays > 0 ? (journalDays === 1 ? 'Tag' : 'Tage') : undefined}
          sub={journalTop ? `${habitLabel(journalTop.habit)}: ${impactLine(journalTop)}` : 'Gewohnheiten & Schlaf'}
        />
      </div>

      {top.length > 0 && (
        <section style={enter(i++)}>
          <SectionLabel
            right={
              <button
                className="flex items-center text-xs font-semibold text-brand"
                onClick={() => navigate('/insights')}
              >
                Alle Erkenntnisse <ChevronRight size={14} />
              </button>
            }
          >
            Erkenntnisse
          </SectionLabel>
          <InsightList items={top} />
        </section>
      )}
    </div>
  )
}

// ---------- Bausteine ----------

function Tile({
  icon: Icon,
  label,
  value,
  unit,
  sub,
  children,
  onClick,
  wide,
  index,
}: {
  icon: LucideIcon
  label: string
  value: string
  unit?: string
  sub?: ReactNode
  children?: ReactNode
  onClick: () => void
  wide?: boolean
  index: number
}) {
  return (
    <button
      onClick={onClick}
      style={enter(index)}
      className={`card flex w-full flex-col gap-1 text-left transition active:scale-[0.98] ${wide ? '' : 'min-h-[9.5rem]'}`}
    >
      <span className="flex w-full items-center gap-1.5 text-[13px] font-semibold text-cocoa-light">
        <Icon size={15} className="shrink-0 text-brand" />
        <span className="flex-1 truncate">{label}</span>
        <ChevronRight size={15} className="shrink-0 text-cocoa-muted" />
      </span>
      <span className="flex items-baseline gap-1">
        <span className={`tabular font-bold leading-tight ${wide ? 'text-3xl' : 'text-2xl'}`}>{value}</span>
        {unit && <span className="text-sm font-semibold text-cocoa-light">{unit}</span>}
      </span>
      {sub && <span className="truncate text-xs text-cocoa-light">{sub}</span>}
      <span className="mt-auto block w-full pt-2">{children}</span>
    </button>
  )
}

/** Balken; der letzte (aktuelle) kräftig, die anderen blass. */
function Bars({ values, small, target }: { values: number[]; small?: boolean; target?: number }) {
  const h = small ? 34 : 56
  const max = Math.max(1, target ?? 0, ...values)
  const mounted = useMounted()
  return (
    <span className="relative flex w-full items-end gap-1" style={{ height: h }}>
      {target != null && (
        <span
          className="absolute inset-x-0 border-t border-dashed border-cocoa-muted/50"
          style={{ bottom: (target / max) * h }}
        />
      )}
      {values.map((v, i) => (
        <span
          key={i}
          className={`flex-1 rounded-t-[4px] ${i === values.length - 1 ? 'bg-brand' : 'bg-brand/25'}`}
          style={{
            height: mounted ? Math.max(v > 0 ? 3 : 2, (v / max) * h) : 2,
            transition: `height .6s cubic-bezier(.2,.8,.2,1) ${i * 40}ms`,
          }}
        />
      ))}
    </span>
  )
}

/** Leuchtende Linie (zeichnet sich), Lücken werden übersprungen. */
function Line({ values }: { values: (number | null)[] }) {
  const pts = values.filter((v): v is number => v != null)
  if (pts.length < 2) return <span className="block h-[34px]" />
  return <FlowLine points={pts} height={34} />
}

/** Zyklus als Leiste: Periode (kräftig), Rest blass, Markierung = heute. */
function CycleBar({ day, length, period }: { day: number; length: number; period: number }) {
  return (
    <span className="relative flex h-[34px] w-full items-center">
      <span className="flex h-2.5 w-full overflow-hidden rounded-full bg-brand/15">
        <span className="h-full bg-brand" style={{ width: `${(period / length) * 100}%` }} />
      </span>
      <span
        className="absolute h-5 w-1.5 -translate-x-1/2 rounded-full bg-cocoa ring-2 ring-cream"
        style={{ left: `${Math.min(100, (day / length) * 100)}%` }}
      />
    </span>
  )
}
