// Bausteine der „Heute“-Seite: große Trainingskarte (mit Woche), Buddy als Sprechblase.
import { useState, type CSSProperties } from 'react'
import { useNavigate } from 'react-router-dom'
import { Check, ChevronRight, Dumbbell, Play, Plus, Sparkles } from 'lucide-react'
import { useHeroBuddy } from '../home/useHeroBuddy'
import { useBriefing } from '../buddy/useBriefing'
import { openBuddySheet } from '../buddy/BuddySheet'
import { MyBuddy } from '../buddy/MyBuddy'
import { splitHeadline } from '../../lib/headline'
import { PlusBadge } from '../premium/PlusBadge'
import { useTodayPlan } from '../../hooks/useTodayPlan'
import type { TodaySummary } from '../../hooks/useToday'
import { estimateMinutes } from '../../lib/home'

const DAY = ['M', 'D', 'M', 'D', 'F', 'S', 'S']

/** Woche als Punktreihe in der dunklen Karte: trainiert = gefüllt mit Haken, heute = Ring. */
function WeekDots({ t }: { t: TodaySummary }) {
  const navigate = useNavigate()
  const { week } = useTodayPlan(t.trainingDay)
  if (!week.length) return null
  return (
    <button
      type="button"
      className="flex w-full items-center gap-3 text-left"
      onClick={() => navigate('/?view=verlauf')}
      aria-label={`Diese Woche ${t.weekDone} von ${t.weekGoal} Trainings – Verlauf öffnen`}
    >
      <span className="flex flex-1 justify-between">
        {week.map((d, i) => {
          const today = d.date === t.trainingDay
          return (
            <span key={d.date} className="flex flex-col items-center gap-1">
              <span
                className={`grid h-7 w-7 place-items-center rounded-full text-[11px] font-bold ${
                  d.trained
                    ? 'bg-brand text-on-brand'
                    : today
                      ? 'ring-2 ring-brand text-bg dark:text-cocoa'
                      : d.planned
                        ? 'bg-bg/10 text-bg/70 dark:bg-white/10 dark:text-cocoa-light'
                        : 'text-bg/40 dark:text-cocoa-muted'
                }`}
                style={d.trained ? { animation: `check-pop .35s ${0.1 + i * 0.04}s both` } : undefined}
              >
                {d.trained ? <Check size={14} strokeWidth={3.2} /> : DAY[i]}
              </span>
            </span>
          )
        })}
      </span>
      <span className="tabular shrink-0 text-right leading-none">
        <span className="block text-xl font-extrabold">
          {t.weekDone}
          <span className="text-sm font-semibold opacity-50">/{t.weekGoal}</span>
        </span>
        <span className="text-[10px] font-semibold uppercase tracking-wide opacity-60">Woche</span>
      </span>
    </button>
  )
}

/** Hauptelement von „Heute“: was heute im Training dran ist – mit Woche und Start-Knopf. */
export function TrainingHero({ t, style }: { t: TodaySummary; style?: CSSProperties }) {
  const navigate = useNavigate()
  const { plan, exercises, fromRhythm, isRest, trainedToday, loading } = useTodayPlan(t.trainingDay)
  const cap = 'text-[11px] font-bold uppercase tracking-[0.14em] text-bg/60 dark:text-cocoa-light'

  let body
  if (loading) {
    body = <div className="h-40" aria-hidden />
  } else if (trainedToday) {
    body = (
      <>
        <p className={cap}>Heute geschafft</p>
        <h2 className="mt-1.5 text-[30px] font-extrabold leading-tight tracking-[-0.03em]">Stark gemacht 💪</h2>
        <p className="mt-1 text-sm text-bg/70 dark:text-cocoa-light">
          {t.streakWeeks > 1 ? `${t.streakWeeks} Wochen am Stück dabei` : 'Erholung zählt jetzt genauso'}
        </p>
        <button
          className="mt-4 flex w-full items-center justify-center gap-1 rounded-2xl bg-bg/10 py-3 text-sm font-semibold dark:bg-white/10"
          onClick={() => navigate('/?view=verlauf')}
        >
          Verlauf ansehen <ChevronRight size={16} />
        </button>
      </>
    )
  } else if (!plan) {
    body = (
      <>
        <p className={cap}>Los geht's</p>
        <h2 className="mt-1.5 text-[28px] font-extrabold leading-tight tracking-[-0.03em]">Dein erster Plan</h2>
        <p className="mt-1 text-sm text-bg/70 dark:text-cocoa-light">Mit Plan stehen Übungen und Gewichte bereit.</p>
        <div className="mt-4 grid grid-cols-[1fr_auto] gap-2">
          <button className="btn-primary gap-2 rounded-2xl py-3.5 text-base" onClick={() => navigate('/plans')}>
            <Plus size={18} strokeWidth={2.6} /> Plan erstellen
          </button>
          <button
            className="rounded-2xl bg-bg/10 px-4 text-sm font-semibold dark:bg-white/10"
            onClick={() => navigate('/?start=free')}
          >
            Frei
          </button>
        </div>
      </>
    )
  } else {
    const min = estimateMinutes(exercises.length)
    body = (
      <>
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
        <h2 className="mt-1.5 truncate text-[32px] font-extrabold leading-none tracking-[-0.04em]">{plan.name}</h2>
        <p className="mt-2 truncate text-[13px] text-bg/70 dark:text-cocoa-light">
          {exercises.length} Übungen{min > 0 && ` · ~${min} Min`}
          {exercises.length > 0 &&
            ` · ${exercises
              .slice(0, 2)
              .map((e) => e.name)
              .join(', ')}${exercises.length > 2 ? ' …' : ''}`}
        </p>
        <button
          className={`${isRest ? 'bg-bg/10 dark:bg-white/10' : 'btn-primary shadow-lg shadow-brand/30'} mt-4 flex w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-base font-semibold`}
          onClick={() => navigate(`/?start=${plan.id}`)}
        >
          {isRest ? <Dumbbell size={17} /> : <Play size={16} fill="currentColor" />}
          {isRest ? 'Trotzdem trainieren' : 'Training starten'}
        </button>
      </>
    )
  }
  return (
    <section
      className="relative overflow-hidden rounded-3xl bg-cocoa p-5 text-bg shadow-lg shadow-black/10 dark:bg-sand-light dark:text-cocoa dark:shadow-none"
      style={style}
      aria-label="Training heute"
    >
      <div className="pointer-events-none absolute -right-12 -top-16 h-44 w-44 rounded-full bg-brand/30 blur-3xl" />
      <div className="relative">
        <WeekDots t={t} />
        <div className="my-4 h-px bg-bg/10 dark:bg-white/10" />
        {body}
      </div>
    </section>
  )
}

/** Buddy als Figur mit Sprechblase – Tagesbriefing (Plus) oder passender Tipp. */
export function TodayBuddy({ style }: { style?: CSSProperties }) {
  const brief = useBriefing()
  const tip = useHeroBuddy('today')
  const hasBrief = !!brief.text
  const [open, setOpen] = useState(false)
  const full = brief.busy ? 'Ich schau mir deinen Tag an …' : hasBrief ? brief.text! : tip.line
  const { head, rest } = splitHeadline(full)
  const onTap = rest
    ? () => setOpen((o) => !o)
    : !hasBrief && (brief.aiOn || brief.locked)
      ? () => void brief.load()
      : (tip.onLine ?? (() => openBuddySheet()))
  return (
    <div className="flex items-end gap-2" style={style}>
      <button
        type="button"
        onClick={() => openBuddySheet()}
        aria-label="Buddy öffnen"
        className="shrink-0 transition active:scale-95"
      >
        <MyBuddy size={56} mood={brief.busy ? 'focus' : tip.mood} />
      </button>
      <button
        type="button"
        onClick={onTap}
        className="relative mb-2 min-w-0 flex-1 rounded-2xl rounded-bl-md bg-cream px-4 py-3 text-left transition active:scale-[0.99]"
      >
        <span className="block text-[15px] font-semibold leading-snug">{head}</span>
        {open && rest && (
          <span className="anim-fade mt-1.5 block text-[13px] leading-relaxed text-cocoa-light">{rest}</span>
        )}
        {!hasBrief && brief.locked && (
          <span className="mt-1 flex items-center gap-1.5 text-[11px] text-cocoa-muted">
            Tippen für dein Tagesbriefing <PlusBadge />
          </span>
        )}
      </button>
    </div>
  )
}
