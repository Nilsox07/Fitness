// Bausteine der neuen „Heute“-Seite (Design D): Woche, Buddy-Pille mit Briefing, „Heute dran“.
import { useState, type CSSProperties } from 'react'
import { useNavigate } from 'react-router-dom'
import { Dumbbell, Play, Plus, Sparkles } from 'lucide-react'
import { BuddyPill } from '../home/HeroBuddy'
import { useHeroBuddy } from '../home/useHeroBuddy'
import { useBriefing } from '../buddy/useBriefing'
import { splitHeadline } from '../../lib/headline'
import { PlusBadge } from '../premium/PlusBadge'
import { CheckSquares, GhostNumber } from '../fx/Liquid'
import { useTodayPlan } from '../../hooks/useTodayPlan'
import type { TodaySummary } from '../../hooks/useToday'
import { estimateMinutes } from '../../lib/home'

const DAY = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So']

/** Woche als Glas-Quadrate: trainiert = Häkchen, heute = „+“. */
export function WeekSquares({ t, style }: { t: TodaySummary; style?: CSSProperties }) {
  const navigate = useNavigate()
  const { week } = useTodayPlan(t.trainingDay)
  return (
    <section className="glass rounded-[26px] px-4 pb-2.5 pt-3.5" style={style} aria-label="Diese Woche">
      <CheckSquares
        items={week.map((d, i) => ({
          label: DAY[i],
          state: d.trained ? 'done' : d.date === t.trainingDay ? 'today' : d.date > t.trainingDay ? 'future' : 'open',
        }))}
        onClick={(i) => week[i].trained && navigate('/history?view=training')}
      />
    </section>
  )
}

/** Buddy als Pille – mit Tagesbriefing (Plus) oder Seiten-Tipp. */
export function TodayBuddy({ style }: { style?: CSSProperties }) {
  const brief = useBriefing()
  const tipBuddy = useHeroBuddy('today')
  const hasBrief = !!brief.text
  const [open, setOpen] = useState(false)
  const full = brief.busy ? 'Ich schau mir deinen Tag an …' : hasBrief ? brief.text! : tipBuddy.line
  const { head, rest } = splitHeadline(full)
  const buddy = {
    ...tipBuddy,
    mood: brief.busy ? ('focus' as const) : tipBuddy.mood,
    line: head,
    onLine: rest
      ? () => setOpen((o) => !o)
      : !hasBrief && (brief.aiOn || brief.locked)
        ? () => void brief.load()
        : brief.locked && hasBrief
          ? () => void brief.load()
          : tipBuddy.onLine,
  }
  return (
    <div style={style} className="space-y-2">
      <BuddyPill buddy={buddy} />
      {open && rest && <p className="anim-fade glass rounded-2xl px-4 py-3 text-[13px] leading-relaxed">{rest}</p>}
      {!hasBrief && brief.locked && (
        <p className="flex items-center gap-1.5 px-3 text-[11px] text-cocoa-muted">
          Tippen für dein Tagesbriefing <PlusBadge />
        </p>
      )}
    </div>
  )
}

/** Große Karte „Heute dran“: Plan, nummerierte Übungen, Start. */
export function PlanHero({ t, style }: { t: TodaySummary; style?: CSSProperties }) {
  const navigate = useNavigate()
  const { plan, exercises, fromRhythm, isRest, trainedToday, loading } = useTodayPlan(t.trainingDay)
  if (loading) return <div className="h-64 animate-pulse rounded-3xl" style={style} aria-hidden />

  const wk = (
    <span className="flex gap-1" aria-label={`${t.weekDone} von ${t.weekGoal} Trainings`}>
      {Array.from({ length: Math.max(t.weekGoal, t.weekDone, 1) }, (_, i) => (
        <span key={i} className={`h-[5px] w-4 rounded-full ${i < t.weekDone ? 'bg-brand' : 'bg-white/20'}`} />
      ))}
    </span>
  )
  const cap = 'text-[11px] font-bold uppercase tracking-[0.14em]'

  let body
  if (trainedToday) {
    body = (
      <>
        <p className={`${cap} text-bg/70 dark:text-cocoa-light`}>Heute geschafft</p>
        <h2 className="mt-2 text-[34px] font-extrabold leading-none tracking-[-0.04em]">Stark 💪</h2>
        <p className="mt-2 text-sm text-bg/70 dark:text-cocoa-light">
          {t.weekDone} von {t.weekGoal} Trainings diese Woche · {t.streakWeeks} Wochen Serie
        </p>
        <button className="btn-ghost mt-5 w-full rounded-[18px] py-3.5" onClick={() => navigate('/?view=verlauf')}>
          Verlauf ansehen
        </button>
      </>
    )
  } else if (!plan) {
    body = (
      <>
        <p className={`${cap} text-bg/70 dark:text-cocoa-light`}>Los geht's</p>
        <h2 className="mt-2 text-[30px] font-extrabold leading-tight tracking-[-0.03em]">Dein erster Plan</h2>
        <p className="mt-1 text-sm text-bg/70 dark:text-cocoa-light">
          Mit Plan stehen Übungen und Gewichte schon bereit.
        </p>
        <button
          className="btn-primary mt-5 w-full gap-2 rounded-[18px] py-3.5 text-base"
          onClick={() => navigate('/plans')}
        >
          <Plus size={18} strokeWidth={2.6} /> Plan erstellen
        </button>
      </>
    )
  } else {
    const min = estimateMinutes(exercises.length)
    body = (
      <>
        <div className="flex items-center justify-between">
          <p className={`${cap} flex items-center gap-1.5`}>
            {isRest ? (
              'Laut Rhythmus Ruhetag'
            ) : fromRhythm ? (
              'Heute dran'
            ) : (
              <>
                <Sparkles size={12} /> Vorschlag
              </>
            )}
          </p>
          {wk}
        </div>
        <h2 className="mt-2 truncate text-[38px] font-extrabold leading-none tracking-[-0.045em]">{plan.name}</h2>
        <p className="mt-1.5 text-[13px] text-bg/70 dark:text-cocoa-light">
          {exercises.length} Übungen{min > 0 && ` · ~${min} Min`}
        </p>
        <ol className="mt-3">
          {exercises.slice(0, 3).map((e, i) => (
            <li
              key={e.id}
              className={`flex items-center gap-3 py-[7px] ${i ? 'border-t border-white/10' : ''}`}
              style={{ animation: `review-rise .4s ${0.2 + i * 0.07}s both` }}
            >
              <span
                className={`tabular w-6 text-xs font-extrabold ${i === 0 ? 'text-brand' : 'text-bg/40 dark:text-cocoa-muted'}`}
              >
                {String(i + 1).padStart(2, '0')}
              </span>
              <span className={`min-w-0 flex-1 truncate text-[15px] ${i === 0 ? 'font-bold' : 'font-medium'}`}>
                {e.name}
              </span>
            </li>
          ))}
        </ol>
        {exercises.length > 3 && (
          <p className="pl-9 text-xs text-bg/50 dark:text-cocoa-muted">+ {exercises.length - 3} weitere</p>
        )}
        <button
          className={`${isRest ? 'btn-ghost' : 'btn-primary'} mt-4 w-full gap-2 rounded-[18px] py-3.5 text-base`}
          onClick={() => navigate(`/?start=${plan.id}`)}
        >
          {isRest ? <Dumbbell size={17} /> : <Play size={16} fill="currentColor" />}
          {isRest ? 'Trotzdem trainieren' : 'Training starten'}
        </button>
      </>
    )
  }
  return (
    <section className="relative overflow-hidden rounded-3xl bg-cocoa p-5 text-bg dark:text-cocoa" style={style}>
      <GhostNumber style={{ top: 'auto', bottom: 40 }}>
        {String(t.weekDone + (trainedToday ? 0 : 1)).padStart(2, '0')}
      </GhostNumber>
      <div className="relative">{body}</div>
    </section>
  )
}
