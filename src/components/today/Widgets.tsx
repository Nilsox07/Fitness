// Die einzelnen Widgets auf „Heute“. Jedes Widget ist eigenständig und liest
// seine Daten aus useToday() – so lassen sie sich frei anordnen.

import type { ReactNode } from 'react'
import { CountUp } from '../ui/CountUp'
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
import { lastSessionStats } from '../../lib/home'
import { dayLabel } from '../../lib/day'
import { ACTIVITY_EMOJI, ACTIVITY_LABEL, durationText, hoursText, kmText, paceText, routePath } from '../../lib/health'
import { shortName } from '../community/communityUtils'
import { QuestStrip } from '../buddy/QuestStrip'
import { SupplementCard } from '../nutrition-home/SupplementCard'
import { FactorChips } from '../health/ReadinessFactors'
import { BodyWeightCard } from '../BodyWeightCard'
import type { WidgetId } from '../../lib/dashboard'
import { CardioPlanCard } from './CardioPlanCard'
import { useCycleState } from '../../hooks/useCycle'
import { PHASE_LABEL, trainingHint } from '../../lib/cycle'
import { useSleepPlan } from '../../hooks/useRecovery'
import { JournalCheckIn } from '../journal/JournalCheckIn'
import { ActivitiesCard } from '../activity/ActivitiesCard'
import { CheckSquares, Cups, EcgLine, GlassBar, GlassGauge, GlassTank, LiquidFill } from '../fx/Liquid'

const fmt = (n: number) => Math.round(n).toLocaleString('de-DE')

/** Grundgerüst: Kopfzeile mit Symbol + Titel, tippbar. */
function Tile({
  icon,
  tint,
  title,
  onClick,
  children,
  right,
}: {
  icon: ReactNode
  tint: string
  title: string
  onClick?: () => void
  children: ReactNode
  right?: ReactNode
}) {
  const Tag = onClick ? 'button' : 'div'
  return (
    <Tag
      onClick={onClick}
      className={`card flex h-full w-full flex-col gap-2 text-left ${onClick ? 'transition active:scale-[0.98]' : ''}`}
    >
      <span className="flex w-full items-center gap-2">
        <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg ${tint}`}>{icon}</span>
        <span className="min-w-0 flex-1 truncate text-[13px] font-semibold text-cocoa-light">{title}</span>
        {right ?? (onClick && <ChevronRight size={15} className="shrink-0 text-cocoa-muted" />)}
      </span>
      {children}
    </Tag>
  )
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

function ReadinessWidget({ t }: { t: TodaySummary }) {
  const navigate = useNavigate()
  const r = t.readiness
  return (
    <section className="relative w-full overflow-hidden rounded-3xl bg-cocoa p-5 text-left text-bg shadow-lg shadow-black/10 dark:bg-sand-light dark:text-cocoa dark:shadow-none">
      <div className="pointer-events-none absolute -right-14 -top-14 h-44 w-44 rounded-full bg-brand/30 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-20 -left-10 h-40 w-40 rounded-full bg-brand/10 blur-3xl" />
      <button className="relative block w-full text-left" onClick={() => navigate('/sleep')}>
        <span className="flex items-center justify-between gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-bg/60 dark:text-cocoa-light">
          Tagesform · heute
          <ChevronRight size={15} />
        </span>
        {r ? (
          <div className="mt-2 space-y-3">
            <div className="flex items-end gap-3">
              <span className="tabular text-5xl font-bold leading-none tracking-tight">
                <CountUp value={r.score} />
              </span>
              <p className="min-w-0 flex-1 pb-1 text-[15px] font-semibold leading-snug">{r.advice}</p>
            </div>
            <GlassGauge pct={r.score / 100} left="müde" right="topfit" />
            <FactorChips r={r} />
          </div>
        ) : (
          <div className="mt-2">
            <p className="text-[15px] font-semibold">Noch keine Daten</p>
            <p className="text-xs text-bg/60 dark:text-cocoa-light">Uhr beim Schlafen tragen</p>
          </div>
        )}
      </button>
    </section>
  )
}

function SleepWidget({ t }: { t: TodaySummary }) {
  const navigate = useNavigate()
  const s = t.sleep
  return (
    <Tile
      icon={<BedDouble size={15} />}
      tint="bg-sand text-cocoa-light"
      title="Schlaf"
      onClick={() => navigate('/sleep')}
    >
      {s ? (
        <>
          <span className="tabular text-2xl font-bold leading-none">{hoursText(s.asleep_min)}</span>
          {s.deep_min != null && s.rem_min != null && s.asleep_min > 0 && <SleepPhases s={s} />}
          <span className="text-xs text-cocoa-light">
            {s.deep_min != null ? `Tief ${hoursText(s.deep_min)}` : 'letzte Nacht'}
            {s.rem_min != null && ` · REM ${hoursText(s.rem_min)}`}
          </span>
        </>
      ) : (
        <span className="text-sm text-cocoa-light">Noch keine Daten</span>
      )}
    </Tile>
  )
}

/** Schlafphasen als schwebende Stufen (leicht · tief · REM). */
function SleepPhases({ s }: { s: { asleep_min: number; deep_min: number | null; rem_min: number | null } }) {
  const deep = s.deep_min ?? 0
  const rem = s.rem_min ?? 0
  const light = Math.max(0, s.asleep_min - deep - rem)
  // grobe, typische Abfolge über die Nacht
  const parts: [number, number, string][] = [
    [light * 0.3, 0, 'rgb(var(--c-text) / 0.3)'],
    [deep * 0.6, 2, 'rgb(var(--c-ruby))'],
    [light * 0.3, 0, 'rgb(var(--c-text) / 0.3)'],
    [rem * 0.5, 1, 'rgb(var(--c-ruby) / 0.55)'],
    [deep * 0.4, 2, 'rgb(var(--c-ruby))'],
    [light * 0.4, 0, 'rgb(var(--c-text) / 0.3)'],
    [rem * 0.5, 1, 'rgb(var(--c-ruby) / 0.55)'],
  ]
  const total = parts.reduce((a, p) => a + p[0], 0) || 1
  let x = 0
  return (
    <span className="relative block h-7" aria-hidden>
      {parts.map(([v, lvl, c], i) => {
        const left = (x / total) * 100
        x += v
        return (
          <span
            key={i}
            className="absolute h-1.5 origin-left rounded-full"
            style={{
              left: `${left}%`,
              width: `calc(${(v / total) * 100}% - 2px)`,
              top: lvl * 10,
              background: c,
              animation: `grow-x .6s ${0.3 + i * 0.07}s ease-out both`,
            }}
          />
        )
      })}
    </span>
  )
}

function BedtimeWidget() {
  const navigate = useNavigate()
  const plan = useSleepPlan()
  return (
    <Tile
      icon={<Moon size={15} />}
      tint="bg-sand text-cocoa-light"
      title="Schlafenszeit"
      onClick={() => navigate('/sleep')}
    >
      {plan ? (
        <>
          <span className="tabular text-2xl font-bold leading-none">{plan.bedAt}</span>
          <span className="text-xs text-cocoa-light">für {hoursText(plan.needMin)} Schlaf</span>
        </>
      ) : (
        <span className="text-sm text-cocoa-light">Noch keine Daten</span>
      )}
    </Tile>
  )
}

function JournalWidget() {
  const navigate = useNavigate()
  return (
    <div className="card space-y-3">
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

function StepsWidget({ t }: { t: TodaySummary }) {
  const goal = 8000
  return (
    <Tile icon={<Footprints size={15} />} tint="bg-sand text-cocoa-light" title="Schritte">
      {t.steps != null ? (
        <span className="flex flex-1 flex-col justify-end gap-2.5">
          <span>
            <span className="tabular block text-2xl font-bold leading-none">
              <CountUp value={t.steps} />
            </span>
            <span className="text-xs text-cocoa-light">von {fmt(goal)}</span>
          </span>
          <GlassTank pct={t.steps / goal} height={22} />
        </span>
      ) : (
        <span className="text-sm text-cocoa-light">Noch keine Daten</span>
      )}
    </Tile>
  )
}

function LastActivityWidget({ t }: { t: TodaySummary }) {
  const navigate = useNavigate()
  const a = t.lastActivity
  if (!a)
    return (
      <Tile icon={<Activity size={15} />} tint="bg-sand text-cocoa-light" title="Letzte Aktivität">
        <span className="text-sm text-cocoa-light">Noch keine Aktivität</span>
        <ConnectWatch />
      </Tile>
    )
  const d = routePath(a.route, 88, 64)
  return (
    <Tile
      icon={<Activity size={15} />}
      tint="bg-sand text-cocoa-light"
      title={`${ACTIVITY_EMOJI[a.type]} ${a.title || ACTIVITY_LABEL[a.type]} · ${dayLabel(a.started_at.slice(0, 10))}`}
      onClick={() => navigate(`/cardio/${a.id}`)}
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

function HeartWidget({ t }: { t: TodaySummary }) {
  const navigate = useNavigate()
  return (
    <Tile
      icon={<HeartPulse size={15} />}
      tint="bg-sand text-cocoa-light"
      title="Herz"
      onClick={() => navigate('/vitals')}
    >
      {t.restingHr != null || t.hrv != null ? (
        <>
          <span className="tabular text-2xl font-bold leading-none">
            {t.restingHr ?? '–'} <span className="text-sm font-semibold text-cocoa-light">bpm Ruhe</span>
          </span>
          <EcgLine height={26} />
          <span className="text-xs text-cocoa-light">
            {t.hrv != null ? `Erholung (HRV) ${Math.round(t.hrv)} ms` : 'HRV noch nicht gemessen'}
          </span>
        </>
      ) : (
        <span className="text-sm text-cocoa-light">Noch keine Daten</span>
      )}
    </Tile>
  )
}

function CardioWeekWidget({ t }: { t: TodaySummary }) {
  const navigate = useNavigate()
  const w = t.cardioWeek
  return (
    <Tile
      icon={<Activity size={15} />}
      tint="bg-sand text-cocoa-light"
      title="Ausdauer-Woche"
      onClick={() => navigate('/cardio')}
    >
      <span className="tabular text-2xl font-bold leading-none">{w ? kmText(w.distance_m) : '–'}</span>
      <span className="text-xs text-cocoa-light">
        {w?.count ? `${w.count}× · ${durationText(w.duration_s)}` : 'diese Woche noch nichts'}
      </span>
    </Tile>
  )
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <span className="min-w-0">
      <span className="tabular block truncate text-[15px] font-bold leading-tight">{value}</span>
      <span className="block text-[11px] text-cocoa-muted">{label}</span>
    </span>
  )
}

// ---------- Zyklus ----------

function CycleWidget() {
  const navigate = useNavigate()
  const c = useCycleState()
  return (
    <Tile
      icon={<Droplet size={15} />}
      tint="bg-sand text-cocoa-light"
      title="Zyklus"
      onClick={() => navigate('/cycle')}
    >
      {c ? (
        <>
          <span className="flex items-baseline gap-2">
            <span className="tabular text-2xl font-bold leading-none">Tag {c.day}</span>
            <span className="text-sm font-semibold text-cocoa-light">{PHASE_LABEL[c.phase]}</span>
          </span>
          <span className="text-xs text-cocoa-light">{trainingHint(c)}</span>
        </>
      ) : (
        <span className="text-sm font-semibold text-brand">Letzte Periode eintragen</span>
      )}
    </Tile>
  )
}

// ---------- Training ----------

function NextWorkoutWidget({ t }: { t: TodaySummary }) {
  const navigate = useNavigate()
  const title = t.trainedToday
    ? 'Heute schon trainiert 💪'
    : t.restDay
      ? 'Ruhetag'
      : (t.nextWorkout ?? 'Freies Training')
  const sub = t.trainedToday
    ? 'Stark!'
    : t.restDay
      ? 'Erholung gehört dazu'
      : t.nextWorkout
        ? 'Laut deinem Plan'
        : 'Plan wählen oder loslegen'
  return (
    <button
      onClick={() => navigate('/')}
      className="card flex w-full items-center gap-3 text-left transition active:scale-[0.99]"
    >
      <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-brand text-on-brand shadow-lg shadow-brand/25">
        <Dumbbell size={22} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[11px] font-semibold uppercase tracking-wider text-cocoa-muted">
          Training heute
        </span>
        <span className="block truncate text-[17px] font-bold">{title}</span>
        <span className="block truncate text-xs text-cocoa-light">{sub}</span>
      </span>
      {!t.trainedToday && !t.restDay && (
        <span className="rounded-full bg-brand/10 px-3 py-1.5 text-sm font-semibold text-brand">Start</span>
      )}
    </button>
  )
}

function StreakWidget({ t }: { t: TodaySummary }) {
  return (
    <Tile icon={<Flame size={15} />} tint="bg-sand text-cocoa-light" title="Serie">
      <span className="tabular text-2xl font-bold leading-none">
        {t.streakWeeks}{' '}
        <span className="text-sm font-semibold text-cocoa-light">{t.streakWeeks === 1 ? 'Woche' : 'Wochen'}</span>
      </span>
      <span className="mt-auto" aria-label={`${t.weekDone} von ${t.weekGoal} Trainings diese Woche`}>
        <CheckSquares
          size={22}
          items={Array.from({ length: Math.min(7, Math.max(t.weekGoal, t.weekDone)) }, (_, i) => ({
            label: '',
            state: i < t.weekDone ? 'done' : 'open',
          }))}
        />
      </span>
      <span className="text-xs text-cocoa-light">
        {t.weekDone} von {t.weekGoal} diese Woche
      </span>
    </Tile>
  )
}

function LastWorkoutWidget({ t }: { t: TodaySummary }) {
  const navigate = useNavigate()
  const { data: allSets } = useAllSets()
  const last = lastSessionStats(allSets ?? [], shiftNext(t.trainingDay))
  return (
    <Tile
      icon={<Dumbbell size={15} />}
      tint="bg-sand text-cocoa-light"
      title="Letztes Training"
      onClick={() => navigate('/history')}
    >
      {last ? (
        <>
          <span className="tabular text-xl font-bold leading-none">{last.sets} Sätze</span>
          <span className="text-xs text-cocoa-light">
            {dayLabel(last.date)}
            {last.prs > 0 && ` · ${last.prs} PR`}
          </span>
        </>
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

function KcalWidget({ t }: { t: TodaySummary }) {
  const navigate = useNavigate()
  const left = t.kcalTarget - t.kcalEaten
  const pct = t.kcalTarget ? t.kcalEaten / t.kcalTarget : 0
  const pPct = t.proteinTarget ? t.proteinEaten / t.proteinTarget : 0
  // Ohne Ziel keine Schein-Werte („0 / 0 kcal“), sondern direkt zur Einrichtung
  if (!t.kcalTarget)
    return (
      <button onClick={() => navigate('/nutrition?setup=1')} className="card flex w-full items-center gap-3 text-left">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[13px] bg-brand text-on-brand">
          <Flame size={18} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-bold">Kalorienziel festlegen</span>
          <span className="block text-xs text-cocoa-light">
            {t.kcalEaten > 0 ? `Heute ${fmt(t.kcalEaten)} kcal gegessen · ` : ''}2 Minuten, dann siehst du, was übrig
            ist
          </span>
        </span>
        <ChevronRight size={16} className="shrink-0 text-cocoa-muted" />
      </button>
    )
  return (
    <button
      onClick={() => navigate('/nutrition')}
      className="card relative flex min-h-[168px] w-full flex-col overflow-hidden text-left"
    >
      {/* Die Karte füllt sich wie ein Glas mit dem, was du heute gegessen hast */}
      <LiquidFill pct={pct} />
      <span className="relative flex w-full items-center gap-2">
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-sand text-cocoa-light">
          <Flame size={15} />
        </span>
        <span className="min-w-0 flex-1 truncate text-[13px] font-semibold text-cocoa-light">Kalorien & Eiweiß</span>
        <ChevronRight size={15} className="shrink-0 text-cocoa-muted" />
      </span>
      <span className="relative mt-auto flex items-end justify-between gap-4 pt-4">
        <span className="min-w-0">
          <span
            className={`tabular block text-[40px] font-bold leading-none tracking-tight ${left < 0 ? 'text-gold' : ''}`}
          >
            <CountUp value={Math.abs(left)} />
          </span>
          <span className="mt-1 block text-sm font-semibold text-cocoa-light">
            kcal {left >= 0 ? 'übrig' : 'drüber'} · {fmt(t.kcalEaten)} / {fmt(t.kcalTarget)}
          </span>
        </span>
        <span className="w-28 shrink-0 space-y-1.5 pb-1">
          <span className="flex justify-between text-xs">
            <span className="font-semibold text-cocoa-light">Eiweiß</span>
            <span className="tabular font-semibold">
              {t.proteinEaten}
              <span className="font-normal text-cocoa-light">/{t.proteinTarget} g</span>
            </span>
          </span>
          <GlassBar pct={pPct} />
        </span>
      </span>
    </button>
  )
}

function WaterWidget({ t }: { t: TodaySummary }) {
  const setWater = useSetWater()
  return (
    <Tile
      icon={<Droplet size={15} />}
      tint="bg-sand text-cocoa-light"
      title="Wasser"
      right={
        <button
          aria-label="250 ml trinken"
          className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-brand text-white transition active:scale-90"
          onClick={() => setWater.mutate({ date: t.day, ml: t.waterMl + 250 })}
        >
          <Plus size={16} strokeWidth={3} />
        </button>
      }
    >
      <span className="tabular text-2xl font-bold leading-none">
        {(t.waterMl / 1000).toLocaleString('de-DE', { maximumFractionDigits: 2 })}
        <span className="text-sm font-semibold text-cocoa-light">
          {' '}
          / {(t.waterTarget / 1000).toLocaleString('de-DE')} l
        </span>
      </span>
      <span className="mt-auto">
        <Cups filled={Math.floor(t.waterMl / 250)} total={Math.min(12, Math.ceil(t.waterTarget / 250))} size={15} />
      </span>
    </Tile>
  )
}

// ---------- Community ----------

function FriendsWidget({ t }: { t: TodaySummary }) {
  const navigate = useNavigate()
  const { user } = useAuth()
  const { data } = useLeaderboard()
  const friends = (data ?? []).filter((f) => f.user_id !== user?.id)
  const active = friends.filter((f) => f.last_workout === t.trainingDay)
  return (
    <Tile
      icon={<Users size={15} />}
      tint="bg-sand text-cocoa-light"
      title="Freunde"
      onClick={() => navigate('/social')}
    >
      {friends.length === 0 ? (
        <span className="text-sm text-cocoa-light">Lade Freunde ein – zusammen bleibt man dran.</span>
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
              💪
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

/** Widget-ID → Inhalt. */
export function renderWidget(id: WidgetId, t: TodaySummary): ReactNode {
  switch (id) {
    case 'readiness':
      return <ReadinessWidget t={t} />
    case 'cycle':
      return <CycleWidget />
    case 'cardioPlan':
      return <CardioPlanCard />
    case 'nextWorkout':
      return <NextWorkoutWidget t={t} />
    case 'streak':
      return <StreakWidget t={t} />
    case 'kcal':
      return <KcalWidget t={t} />
    case 'water':
      return <WaterWidget t={t} />
    case 'quests':
      return <QuestStrip area="training" />
    case 'sleep':
      return <SleepWidget t={t} />
    case 'steps':
      return <StepsWidget t={t} />
    case 'lastActivity':
      return <LastActivityWidget t={t} />
    case 'heart':
      return <HeartWidget t={t} />
    case 'cardioWeek':
      return <CardioWeekWidget t={t} />
    case 'supplements':
      return <SupplementCard date={t.day} />
    case 'weight':
      return <BodyWeightCard />
    case 'friends':
      return <FriendsWidget t={t} />
    case 'lastWorkout':
      return <LastWorkoutWidget t={t} />
    case 'bedtime':
      return <BedtimeWidget />
    case 'journal':
      return <JournalWidget />
    case 'activities':
      return <ActivitiesCard />
  }
}
