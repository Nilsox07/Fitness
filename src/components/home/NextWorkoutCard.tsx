import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CalendarCheck, Dumbbell, ListChecks, Play, Plus, Sparkles, type LucideIcon } from 'lucide-react'
import { estimateMinutes, type RecoveryLevel } from '../../lib/home'
import type { Exercise, MuscleGroup, PlanWithExercises } from '../../types'
import { enter } from './motion'
import { PlanPickerSheet, lastDoneLabel } from './PlanPicker'
import { BuddyLine, HeroWithBuddy, type HeroBuddyData } from './HeroBuddy'
import { SectionHead } from '../ui/f2'
import { setDayChoice } from '../../lib/dayChoice'

const DOT: Record<RecoveryLevel, string> = {
  fresh: 'bg-good',
  almost: 'bg-gold',
  tired: 'bg-brand/60',
}

/** Hero: „Dein nächstes Training" mit großem Start-Knopf, plus Plan-Auswahl. */
export function NextWorkoutCard({
  plans,
  suggested,
  exById,
  recovery,
  lastDone,
  today,
  busy,
  error,
  onStartPlan,
  onStartFree,
  index,
  fromRhythm = false,
  chosen = false,
  buddy,
  extras = [],
  inPlan,
  programName = null,
}: {
  plans: PlanWithExercises[]
  suggested: PlanWithExercises | null
  exById: Map<string, Exercise>
  recovery: Map<MuscleGroup, RecoveryLevel>
  lastDone: Map<string, string | null>
  today: string
  busy: boolean
  error: Error | null
  onStartPlan: (p: PlanWithExercises) => void
  onStartFree: () => void
  index: number
  /** Vorschlag kommt aus dem eigenen Trainingsrhythmus („Heute laut Rhythmus"). */
  fromRhythm?: boolean
  /** Heute selbst gewählt („Anderer Tag“ / Kachel) statt Vorschlag */
  chosen?: boolean
  /** Buddy sitzt oben rechts auf der Karte, sein Spruch steht oben in der Karte. */
  buddy?: HeroBuddyData
  /** Weitere Ziele am Ende der Plan-Reihe (Übungen, Home-Workout …) */
  extras?: { to: string; label: string; sub: string; Icon: LucideIcon }[]
  /** Trainingstage des aktiven Plans – nur die stehen in der Reihe, alle anderen über „Anderer Trainingstag“ */
  inPlan?: ReadonlySet<string>
  /** Name des aktiven Trainingsplans (klein in der Hauptkarte) */
  programName?: string | null
}) {
  const navigate = useNavigate()
  const [pickOpen, setPickOpen] = useState(false)
  // Anderen Trainingstag wählen: ersetzt nur die Hauptkarte – gestartet wird erst mit „Training starten“
  const choose = (p: PlanWithExercises) => {
    setDayChoice(today, p.id)
    setPickOpen(false)
    document.querySelector('main')?.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const exList = (p: PlanWithExercises) =>
    p.exercise_ids.map((id) => exById.get(id)).filter((e): e is Exercise => Boolean(e))

  const errorLine = error && <p className="text-sm text-red-500 dark:text-red-400">⚠️ {error.message}</p>

  // ---- Noch keine Pläne ----
  if (!suggested) {
    return (
      <section className="space-y-2" style={enter(index)}>
        <HeroWithBuddy buddy={buddy}>
          <div className="relative overflow-hidden hero rounded-3xl bg-cocoa p-5 text-bg dark:bg-sand-light dark:text-cocoa">
            {buddy && (
              <div className="relative">
                <BuddyLine line={buddy.line} tone="dark" onClick={buddy.onLine} />
              </div>
            )}
            <p className="relative flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-bg/60 dark:text-cocoa-light">
              <Sparkles size={13} className="text-brand" />
              Los geht's
            </p>
            <h2 className="relative mt-1 text-2xl font-bold tracking-tight">Leg deinen ersten Plan an</h2>
            <p className="relative mt-1 text-sm text-bg/70 dark:text-cocoa-light">
              Mit einem Plan startest du jedes Training mit einem Tipp — Reihenfolge, Gewichte und Sätze stehen schon
              bereit.
            </p>
            <button
              className="btn-primary relative mt-4 w-full gap-2 py-3.5 text-base"
              onClick={() => navigate('/plans')}
            >
              <Plus size={18} strokeWidth={2.5} />
              Plan erstellen
            </button>
          </div>
        </HeroWithBuddy>
        <button className="btn-ghost w-full gap-2" onClick={onStartFree} disabled={busy}>
          <Dumbbell size={16} />
          Freies Training
        </button>
        {errorLine}
      </section>
    )
  }

  const exs = exList(suggested)
  const minutes = estimateMinutes(exs.length)
  const others = plans.filter((p) => p.id !== suggested.id && (!inPlan || inPlan.has(p.id)))

  return (
    <section className="space-y-3" style={enter(index)}>
      <div className="hero relative overflow-hidden bg-cocoa p-5 text-bg shadow-[0_18px_40px_-20px_rgb(0_0_0/0.5)] dark:bg-sand-light dark:text-cocoa dark:shadow-none">
        <div className="flex items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="flex min-w-0 items-center gap-1.5 text-[13px] font-medium text-bg/60 dark:text-cocoa-light">
              {fromRhythm || chosen ? (
                <CalendarCheck size={13} className="shrink-0" />
              ) : (
                <Sparkles size={13} className="shrink-0" />
              )}
              <span className="truncate">
                {chosen
                  ? 'Heute gewählt'
                  : programName
                    ? `${fromRhythm ? 'Heute dran' : 'Vorschlag'} · ${programName}`
                    : fromRhythm
                      ? 'Heute laut Rhythmus'
                      : 'Nächstes Training'}
              </span>
            </p>
            <h2 className="mt-1 truncate text-[32px] font-bold leading-none tracking-[-0.035em]">{suggested.name}</h2>
          </div>
          <span className="shrink-0 pb-0.5 text-[13px] text-bg/60 dark:text-cocoa-light">
            {lastDoneLabel(lastDone.get(suggested.id), today).replace('Zuletzt ', '')}
          </span>
        </div>
        <p className="tabular mt-2 text-sm text-bg/60 dark:text-cocoa-light">
          {exs.length} {exs.length === 1 ? 'Übung' : 'Übungen'}
          {minutes > 0 && ` · ca. ${minutes} Min`}
        </p>

        {exs.length > 0 && (
          <ol className="mt-3">
            {exs.slice(0, 4).map((e, i) => (
              <li
                key={e.id}
                className="anim-rise flex items-center gap-3 py-[7px]"
                style={{ animationDelay: `${150 + i * 60}ms` }}
              >
                <span
                  className={`tabular grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-bold ${
                    i === 0 ? 'bg-brand text-on-brand' : 'bg-bg/10 dark:bg-white/10'
                  }`}
                >
                  {i + 1}
                </span>
                <span className={`min-w-0 flex-1 truncate text-[15px] ${i === 0 ? 'font-semibold' : 'font-medium'}`}>
                  {e.name}
                </span>
                <span className="flex shrink-0 items-center gap-1.5 text-xs text-bg/50 dark:text-cocoa-muted">
                  <span className={`h-1.5 w-1.5 rounded-full ${DOT[recovery.get(e.muscle_group) ?? 'fresh']}`} />
                  {e.muscle_group}
                </span>
              </li>
            ))}
            {exs.length > 4 && (
              <li className="pl-10 pt-0.5 text-xs text-bg/50 dark:text-cocoa-muted">+ {exs.length - 4} weitere</li>
            )}
          </ol>
        )}

        <button
          className="btn-primary mt-4 h-[54px] w-full gap-2 text-base"
          disabled={busy}
          onClick={() => onStartPlan(suggested)}
        >
          <Play size={17} className="fill-current" />
          Training starten
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          className="btn-ghost w-full gap-2 bg-cream px-3 text-[15px]"
          onClick={() => setPickOpen(true)}
          disabled={busy}
        >
          <ListChecks size={16} className="shrink-0" />
          <span className="truncate">Anderer Tag</span>
        </button>
        <button className="btn-ghost w-full gap-2 bg-cream px-3 text-[15px]" onClick={onStartFree} disabled={busy}>
          <Dumbbell size={16} className="shrink-0" />
          <span className="truncate">Frei trainieren</span>
        </button>
      </div>
      {errorLine}

      {(others.length > 0 || extras.length > 0) && (
        <div className="space-y-2.5 pt-2">
          <SectionHead
            title={others.length > 0 ? 'Weitere Trainingstage' : 'Mehr'}
            action="Alle Pläne"
            onAction={() => navigate('/plans')}
          />
          <div className="-mx-4 flex gap-2.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {others.map((p, i) => {
              const n = exList(p).length
              const m = estimateMinutes(n)
              return (
                <button
                  key={p.id}
                  type="button"
                  disabled={busy}
                  onClick={() => choose(p)}
                  className="card press anim-rise flex h-[150px] w-[136px] shrink-0 flex-col justify-between text-left"
                  style={{ animationDelay: `${i * 50}ms` }}
                  aria-label={`${p.name} für heute wählen`}
                >
                  <span className="tabular text-[34px] font-bold leading-none tracking-[-0.04em]">
                    {m || n}
                    <span className="ml-1 text-[13px] font-medium tracking-normal text-cocoa-light">
                      {m ? 'min' : 'Üb.'}
                    </span>
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-[15px] font-semibold">{p.name}</span>
                    <span className="block truncate text-xs text-cocoa-light">
                      {n} {n === 1 ? 'Übung' : 'Übungen'}
                    </span>
                  </span>
                </button>
              )
            })}
            {extras.map(({ to, label, sub, Icon }, i) => (
              <button
                key={to}
                type="button"
                onClick={() => navigate(to)}
                className="card press anim-rise flex h-[150px] w-[136px] shrink-0 flex-col justify-between text-left"
                style={{ animationDelay: `${(others.length + i) * 50}ms` }}
              >
                <span className="grid h-11 w-11 place-items-center rounded-full bg-sand text-cocoa">
                  <Icon size={20} />
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-[15px] font-semibold">{label}</span>
                  <span className="block truncate text-xs text-cocoa-light">{sub}</span>
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {pickOpen && (
        <PlanPickerSheet
          plans={plans}
          highlightId={suggested.id}
          highlightLabel={chosen ? 'Gewählt' : fromRhythm ? 'Laut Rhythmus' : 'Vorschlag'}
          exerciseCount={(p) => exList(p).length}
          lastDone={lastDone}
          today={today}
          busy={busy}
          onPick={choose}
          onClose={() => setPickOpen(false)}
          inPlan={inPlan}
          programName={programName}
        />
      )}
    </section>
  )
}
