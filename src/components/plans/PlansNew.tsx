import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { CalendarDays, Check, ChevronDown, ChevronRight, Dumbbell, List, Moon, Plus, Sparkles } from 'lucide-react'
import { openPlanWizard } from '../onboarding/Onboarding'
import { useExercises } from '../../hooks/useExercises'
import { useAiGate } from '../../hooks/usePremium'
import { usePlans, type PlanWithPositions } from '../../hooks/usePlans'
import { usePrograms } from '../../hooks/usePrograms'
import { trainingDay, shiftDate } from '../../lib/day'
import { sessionDates } from '../../lib/analytics'
import { lastTopWeight } from '../../lib/trainingDetail'
import { useAllSets } from '../../hooks/useWorkouts'
import { WEEKDAY_SHORT, definesDays, describeSchedule, isConfigured, upcoming } from '../../lib/schedule'
import { dayRhythmLabel, doneThisWeek, nextTraining } from '../../lib/programs'
import { useTrainingRhythm } from '../../hooks/usePrefsSync'
import { StarterSetCard } from '../exercises/StarterSet'
import type { PlanWithExercises, SetWithDate } from '../../types'
import { Sheet } from '../workout/Sheet'
import { agoLong, enter } from '../exercises/muscle'
import { MyBuddy } from '../buddy/MyBuddy'
import { AiPlanGeneratorBody } from './AiPlanGenerator'
import { PlanDayList } from './PlanCard'
import { Label, SectionHead } from '../ui/f2'
import { PlanEditor } from './PlanEditor'
import { NewPlanSheet } from './NewPlanSheet'
import { ProgramEditor } from './ProgramEditor'
import { PausedPrograms, ProgramHero, WeekGoalCard, whenLabel } from './ProgramCards'

/**
 * Pläne: oben der aktive Trainingsplan (Hauptkarte), darunter seine Trainingstage, dann die Woche,
 * pausierte Pläne mit „Aktivieren“, „Neuer Plan“ und ganz unten eingeklappt die nicht eingeplanten
 * Trainingstage. Trainingstag-Editor per ?edit=<id>, Plan-Editor per ?program=<id|new> bzw. ?rhythm=1.
 */
export default function PlansNew() {
  const navigate = useNavigate()
  const location = useLocation()
  const [params, setParams] = useSearchParams()
  const editId = params.get('edit')
  const programParam = params.get('program')
  const rhythmOpen = params.get('rhythm') === '1'
  const { data: plans, isLoading, isFetching } = usePlans()
  const { data: exercises } = useExercises()
  const { data: allSets } = useAllSets()
  const gate = useAiGate()
  const programs = usePrograms()
  const today = trainingDay()
  const rhythm = useTrainingRhythm(today)

  const [sheet, setSheet] = useState<null | 'create' | 'ai'>(null)
  const [busy, setBusy] = useState(false)
  const [showUnplanned, setShowUnplanned] = useState(false)
  const aiAvailable = gate.enabled && (exercises?.length ?? 0) > 0
  /** KI-Plan nur mit Buddy Plus – sonst Plus-Sheet */
  const openAi = () => gate.requirePlus() && setSheet('ai')

  const exById = useMemo(() => new Map((exercises ?? []).map((e) => [e.id, e])), [exercises])
  const planById = useMemo(() => new Map((plans ?? []).map((p) => [p.id, p])), [plans])
  const { lastDone, history } = rhythm
  const active = programs.active
  const activeDays = useMemo(
    () => (active?.dayIds ?? []).map((id) => planById.get(id)).filter((p): p is PlanWithPositions => !!p),
    [active, planById],
  )
  const trainedToday = useMemo(() => sessionDates(allSets ?? []).includes(today), [allSets, today])
  // Sätze je Übung – für „zuletzt … kg“ in den aufgeklappten Trainingstagen
  const setsByExercise = useMemo(() => {
    const m = new Map<string, SetWithDate[]>()
    for (const s of allSets ?? []) {
      const list = m.get(s.exercise_id)
      if (list) list.push(s)
      else m.set(s.exercise_id, [s])
    }
    return m
  }, [allSets])
  const lastWeight = (exId: string) => lastTopWeight(setsByExercise.get(exId) ?? [])?.weight ?? null

  // Was ist als Nächstes dran? (heute schon trainiert → ab morgen)
  const next = useMemo(() => {
    if (!active) return null
    const n = nextTraining({ days: activeDays, schedule: active.schedule, history, lastDone, today, trainedToday })
    const plan = n ? planById.get(n.planId) : undefined
    return n && plan ? { plan, when: whenLabel(n.offset, shiftDate(today, n.offset)) } : null
  }, [active, activeDays, history, lastDone, today, trainedToday, planById])
  const doneWeek = useMemo(() => doneThisWeek(history, today, true), [history, today])

  const paused = programs.programs.filter((p) => p.id !== active?.id)
  const planned = new Set(programs.programs.flatMap((p) => p.dayIds))
  const unplanned = (plans ?? []).filter((p) => !planned.has(p.id))

  const subtitle = useMemo(() => {
    if (!plans) return 'Lädt…'
    const n = programs.programs.length
    const d = plans.length
    const head = `${n} ${n === 1 ? 'Plan' : 'Pläne'} · ${d} ${d === 1 ? 'Trainingstag' : 'Trainingstage'}`
    let recent: PlanWithExercises | null = null
    let recentDate = ''
    for (const p of plans) {
      const x = lastDone.get(p.id)
      if (x && x > recentDate) {
        recent = p
        recentDate = x
      }
    }
    return n > 0 || !recent ? head : `${head} · zuletzt: ${recent.name} ${agoLong(recentDate, today)}`
  }, [plans, programs.programs.length, lastDone, today])

  function closeEditor() {
    // Mit Verlauf (per push geöffnet) → zurück; Direktaufruf → Parameter entfernen.
    if (location.key !== 'default') navigate(-1)
    else setParams({}, { replace: true })
  }

  const openDay = (id: string) => setParams({ edit: id })
  const openProgram = (id: string) => setParams({ program: id })
  const startPlan = (plan: PlanWithExercises) => navigate('/', { state: { startPlanId: plan.id } })

  async function activate(id: string) {
    if (busy) return
    setBusy(true)
    try {
      await programs.activate(id)
      document.querySelector('main')?.scrollTo({ top: 0, behavior: 'smooth' })
    } finally {
      setBusy(false)
    }
  }

  const editPlan = editId ? plans?.find((p) => p.id === editId) : undefined

  // ?new=1 (z. B. aus der Suche) → „Neuer Trainingstag“ direkt öffnen
  const wantsNew = params.get('new') === '1'
  useEffect(() => {
    if (!wantsNew) return
    setSheet('create')
    setParams({}, { replace: true })
  }, [wantsNew, setParams])

  // Editor-ID zeigt auf gelöschten/unbekannten Trainingstag → Parameter still entfernen.
  useEffect(() => {
    if (editId && plans && !isFetching && !editPlan) setParams({}, { replace: true })
  }, [editId, plans, isFetching, editPlan, setParams])

  if (rhythmOpen || programParam) {
    return (
      <ProgramEditor programId={rhythmOpen ? 'active' : programParam!} focusRhythm={rhythmOpen} onClose={closeEditor} />
    )
  }

  if (editId && editPlan) {
    return (
      <PlanEditor
        plan={editPlan}
        exercises={exercises ?? []}
        onBack={closeEditor}
        onStart={() => startPlan(editPlan)}
        autoPick={params.get('pick') === '1'}
      />
    )
  }

  const hasPlans = (plans?.length ?? 0) > 0
  const hasExercises = (exercises?.length ?? 0) > 0
  const flexibleWeek = active?.schedule?.type === 'flexible' && !!active.schedule.perDay
  let idx = 1

  // Trainingstage als aufklappbare Liste (Übungen mit Bildchen); Start nur über den Knopf
  const dayList = (list: PlanWithExercises[], noteOf?: (p: PlanWithExercises) => string | null) => (
    <PlanDayList
      plans={list}
      exById={exById}
      today={today}
      lastWeight={lastWeight}
      noteOf={noteOf}
      lastDoneOf={(p) => lastDone.get(p.id)}
      onEditDay={(p) => openDay(p.id)}
      onStartDay={startPlan}
      onOpenExercise={(id) => navigate(`/exercises/${id}`)}
    />
  )

  return (
    <div className="space-y-4">
      <header className="flex items-start justify-between gap-3" style={enter(0)}>
        <div className="min-w-0">
          <h1 className="text-[34px] font-bold leading-tight tracking-[-0.03em]">Pläne</h1>
          <p className="tabular truncate text-sm text-cocoa-light">{subtitle}</p>
        </div>
        <div className="mt-1.5 flex shrink-0 gap-2">
          <button
            className="grid h-11 w-11 place-items-center rounded-full bg-cream text-cocoa transition active:scale-90"
            onClick={() => navigate('/exercises', { replace: true })}
            aria-label="Übungen"
            title="Übungen"
          >
            <List size={19} />
          </button>
          {hasPlans && (
            <button
              className="grid h-11 w-11 place-items-center rounded-full bg-cream text-cocoa transition active:scale-90"
              onClick={() => openProgram('new')}
              aria-label="Neuer Plan"
              title="Neuer Plan"
            >
              <Plus size={20} strokeWidth={2.4} />
            </button>
          )}
        </div>
      </header>

      {isLoading && (
        <div className="space-y-3" aria-hidden>
          <div className="h-56 animate-pulse rounded-[30px] bg-sand" />
          <div className="space-y-2">
            <div className="h-[100px] animate-pulse rounded-[24px] bg-sand" />
            <div className="h-[100px] animate-pulse rounded-[24px] bg-sand" />
          </div>
        </div>
      )}

      {/* 1. Hauptkarte: der aktive Plan (oder: noch keiner) */}
      {hasPlans && programs.ready && active && (
        <ProgramHero
          program={active}
          days={activeDays}
          next={next}
          doneWeek={doneWeek}
          onEdit={() => openProgram(active.id)}
          onStart={startPlan}
          style={enter(idx++)}
        />
      )}
      {hasPlans && programs.ready && !active && (
        <section
          className="hero bg-cocoa p-5 text-bg dark:bg-sand-light dark:text-cocoa"
          style={enter(idx++)}
          aria-label="Kein aktiver Plan"
        >
          <p className="text-[13px] font-medium text-bg/60 dark:text-cocoa-light">Noch kein Plan aktiv</p>
          <h2 className="mt-1 text-[28px] font-bold leading-tight tracking-[-0.03em]">Mach einen Plan daraus</h2>
          <p className="mt-1 text-sm text-bg/60 dark:text-cocoa-light">Trainingstage wählen, Rhythmus festlegen.</p>
          <button className="btn-primary mt-4 h-[54px] w-full gap-2 text-base" onClick={() => openProgram('new')}>
            <Plus size={18} strokeWidth={2.5} />
            Plan erstellen
          </button>
        </section>
      )}

      {/* 2. Trainingstage des aktiven Plans */}
      {active && activeDays.length > 0 && (
        <section className="space-y-2.5" style={enter(idx++)}>
          <SectionHead title="Trainingstage" action="Hinzufügen" onAction={() => setSheet('create')} />
          {dayList(
            activeDays,
            (plan) =>
              dayRhythmLabel(active.schedule, plan.id) ?? (definesDays(active.schedule) ? 'Nicht im Rhythmus' : null),
          )}
        </section>
      )}

      {/* 3. Woche: flexibel = je Trainingstag, feste Tage = nächste 7 Tage */}
      {!isLoading &&
        active &&
        (flexibleWeek ? (
          <WeekGoalCard
            program={active}
            days={activeDays}
            doneWeek={doneWeek}
            onOpen={() => setParams({ rhythm: '1' })}
            style={enter(idx++)}
          />
        ) : (
          <RhythmCard onOpen={() => setParams({ rhythm: '1' })} style={enter(idx++)} />
        ))}

      {/* 4. Pausierte Pläne */}
      {paused.length > 0 && (
        <section className="space-y-2.5" style={enter(idx++)}>
          <SectionHead title="Weitere Pläne" />
          <PausedPrograms
            programs={paused}
            nameOf={(id) => planById.get(id)?.name ?? null}
            busy={busy}
            onOpen={openProgram}
            onActivate={activate}
          />
        </section>
      )}

      {/* Neuer Plan als kleine dunkle Kachel */}
      {hasPlans && (
        <button
          className="ink press flex w-full items-center gap-3 rounded-[24px] bg-cocoa px-4 py-3.5 text-left text-bg dark:text-cocoa"
          onClick={() => openProgram('new')}
          style={enter(idx++)}
        >
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-bg/10 dark:bg-white/10">
            <Plus size={18} strokeWidth={2.4} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-semibold">Neuer Plan</span>
            <span className="block truncate text-xs opacity-60">Trainingstage wählen, Rhythmus festlegen</span>
          </span>
          <ChevronRight size={16} className="shrink-0 opacity-60" />
        </button>
      )}

      {/* 5. Ganz unten: Trainingstage in keinem Plan (eingeklappt; ohne aktiven Plan offen) */}
      {unplanned.length > 0 && (
        <section className="space-y-2.5" style={enter(idx++)}>
          {active ? (
            <button
              type="button"
              className="flex w-full items-center justify-between rounded-[24px] bg-cream px-4 py-3.5 text-left"
              aria-expanded={showUnplanned}
              onClick={() => setShowUnplanned((v) => !v)}
            >
              <span>
                <span className="block text-[15px] font-semibold">Nicht eingeplant</span>
                <span className="block text-xs text-cocoa-light">
                  {unplanned.length} {unplanned.length === 1 ? 'Trainingstag' : 'Trainingstage'} in keinem Plan
                </span>
              </span>
              <ChevronDown
                size={18}
                className={`shrink-0 text-cocoa-muted transition-transform ${showUnplanned ? 'rotate-180' : ''}`}
              />
            </button>
          ) : (
            <SectionHead title="Trainingstage" action="Hinzufügen" onAction={() => setSheet('create')} />
          )}
          {(showUnplanned || !active) && dayList(unplanned)}
        </section>
      )}

      {!isLoading && plans && !hasPlans && (
        <section className="space-y-4 pt-2" style={enter(1)}>
          <div className="flex flex-col items-center text-center">
            <MyBuddy size={96} mood="happy" />
            <h2 className="mt-3 text-[22px] font-bold tracking-[-0.02em]">Noch keine Trainingstage</h2>
            <p className="mt-1 max-w-xs text-sm text-cocoa-light">
              Stell dir Trainingstage wie „Push“ oder „Beine“ zusammen – daraus wird dein Plan.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <EmptyTile
              primary
              icon={<Plus size={22} />}
              title="Trainingstag"
              desc="Vorlage oder selbst"
              onClick={() => setSheet('create')}
            />
            {aiAvailable ? (
              <EmptyTile
                icon={<Sparkles size={22} />}
                title="Mit KI erstellen"
                desc={gate.locked ? 'Mit Buddy Plus' : 'Aus deinem Wunsch'}
                onClick={openAi}
              />
            ) : (
              <EmptyTile
                icon={<Dumbbell size={22} />}
                title={hasExercises ? 'Übungen' : 'Übungen anlegen'}
                desc={hasExercises ? 'Deine Übungsliste' : 'Zuerst die Grundlage'}
                onClick={() => navigate('/exercises')}
              />
            )}
          </div>
          {exercises && exercises.length < 5 && <StarterSetCard tone="brand" />}
        </section>
      )}

      {sheet === 'create' && (
        <NewPlanSheet
          onClose={() => setSheet(null)}
          onCreated={(id, pick) => {
            setSheet(null)
            // Neuer Trainingstag gehört gleich zum aktiven Plan
            void programs.addDayToActive(id)
            setParams(pick ? { edit: id, pick: '1' } : { edit: id })
          }}
          onAi={aiAvailable ? openAi : undefined}
          onWizard={() => {
            setSheet(null)
            openPlanWizard()
          }}
        />
      )}

      {sheet === 'ai' && (
        <Sheet title="KI-Plan" onClose={() => setSheet(null)}>
          <AiPlanGeneratorBody onClose={() => setSheet(null)} />
        </Sheet>
      )}
    </div>
  )
}

/** Karte „Nächste 7 Tage“ (feste Tage / Reihenfolge) bzw. Hinweis, wenn noch kein Rhythmus festgelegt ist. */
function RhythmCard({ onOpen, style }: { onOpen: () => void; style?: CSSProperties }) {
  const today = trainingDay()
  const { schedule, history } = useTrainingRhythm(today)
  const { data: plans } = usePlans()
  const nameOf = (id: string) => plans?.find((p) => p.id === id)?.name ?? 'Trainingstag'
  const configured = isConfigured(schedule)
  const days = definesDays(schedule) ? upcoming(schedule, history, today, 7) : []

  return (
    <button
      type="button"
      onClick={onOpen}
      style={style}
      className="card press block w-full text-left"
      aria-label="Rhythmus bearbeiten"
    >
      <span className="flex items-center justify-between gap-3">
        <Label>{days.length > 0 ? 'Nächste 7 Tage' : 'Rhythmus'}</Label>
        <span className="flex shrink-0 items-center gap-0.5 text-sm font-semibold text-brand">
          {configured ? 'Ändern' : 'Festlegen'}
          <ChevronRight size={15} />
        </span>
      </span>
      {days.length === 0 && (
        <span className="mt-1.5 flex items-center gap-2.5">
          {!configured && <CalendarDays size={18} className="shrink-0 text-cocoa-light" />}
          <span className="truncate text-[17px] font-semibold tracking-[-0.01em] text-cocoa">
            {configured ? describeSchedule(schedule) : 'Wann trainierst du?'}
          </span>
        </span>
      )}

      {days.length > 0 && (
        <span className="mt-3 grid grid-cols-7 gap-1.5" aria-label="Nächste 7 Tage">
          {days.map((d, k) => {
            const train = d.plan.kind === 'train' ? nameOf(d.plan.planId) : null
            const label = train ?? (d.plan.kind === 'rest' ? 'Ruhetag' : 'frei')
            return (
              <span
                key={d.date}
                className="flex min-w-0 flex-col items-center gap-1"
                title={`${WEEKDAY_SHORT[d.weekday]}: ${label}`}
              >
                <span className={`text-[11px] font-semibold ${k === 0 ? 'text-cocoa' : 'text-cocoa-muted'}`}>
                  {k === 0 ? 'Heute' : WEEKDAY_SHORT[d.weekday]}
                </span>
                <span
                  className={`anim-grow-y grid h-10 w-full place-items-center rounded-xl text-[11px] font-bold ${
                    d.done
                      ? 'bg-brand text-on-brand'
                      : train
                        ? 'bg-sand text-cocoa'
                        : 'bg-sand/60 text-cocoa-muted dark:bg-sand/50'
                  } ${k === 0 && !d.done ? 'ring-2 ring-inset ring-cocoa/70' : ''}`}
                  style={{ animationDelay: `${k * 40}ms` }}
                >
                  {d.done ? (
                    <Check size={15} strokeWidth={3} />
                  ) : train ? (
                    train.slice(0, 2)
                  ) : d.plan.kind === 'rest' ? (
                    <Moon size={13} />
                  ) : (
                    '·'
                  )}
                </span>
                <span className="w-full truncate text-center text-[10px] text-cocoa-light">
                  {train ?? (d.plan.kind === 'rest' ? 'Ruhe' : '')}
                </span>
              </span>
            )
          })}
        </span>
      )}
    </button>
  )
}

function EmptyTile({
  icon,
  title,
  desc,
  onClick,
  primary = false,
}: {
  icon: ReactNode
  title: string
  desc: string
  onClick: () => void
  primary?: boolean
}) {
  return (
    <button
      className={`press relative flex h-36 flex-col justify-between overflow-hidden rounded-[24px] p-4 text-left ${
        primary ? 'ink bg-cocoa text-bg dark:text-cocoa' : 'bg-cream text-cocoa'
      }`}
      onClick={onClick}
    >
      <span
        className={`relative grid h-11 w-11 place-items-center rounded-full ${
          primary ? 'bg-bg/10 dark:bg-white/10' : 'bg-sand text-cocoa'
        }`}
      >
        {icon}
      </span>
      <span className="relative">
        <span className="block font-bold leading-tight">{title}</span>
        <span className={`mt-0.5 block text-xs ${primary ? 'opacity-60' : 'text-cocoa-light'}`}>{desc}</span>
      </span>
    </button>
  )
}
