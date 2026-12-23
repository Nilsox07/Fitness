import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { Check, ChevronDown, ChevronRight, List, Moon, Plus } from 'lucide-react'
import { useExercises } from '../../hooks/useExercises'
import { usePlans, type PlanWithPositions } from '../../hooks/usePlans'
import { usePlanBuilder } from '../../hooks/usePlanBuilder'
import { usePrograms } from '../../hooks/usePrograms'
import { trainingDay, shiftDate } from '../../lib/day'
import { errText } from '../../lib/errorText'
import { sessionDates } from '../../lib/analytics'
import { lastTopWeight } from '../../lib/trainingDetail'
import { useAllSets } from '../../hooks/useWorkouts'
import { WEEKDAY_SHORT, definesDays, upcoming, weekdayIndex, weeklyGoal } from '../../lib/schedule'
import {
  addDayToProgram,
  dayRhythmLabel,
  doneThisWeek,
  nextTraining,
  removeDayFromProgram,
  type Program,
} from '../../lib/programs'
import type { DraftDay } from '../../lib/newPlan'
import { useTrainingRhythm } from '../../hooks/usePrefsSync'
import type { PlanWithExercises, SetWithDate } from '../../types'
import { loadLibrary } from '../../lib/exerciseLibrary'
import { enter } from '../exercises/muscle'
import { PlanDayList } from './PlanCard'
import { Label, SectionHead } from '../ui/f2'
import { PlanEditor } from './PlanEditor'
import { NewPlan } from './NewPlan'
import { DayPickSheet } from './DayPickSheet'
import { ExercisePickerSheet } from './ExercisePickerSheet'
import { PlanSettingsSheet } from './PlanSettingsSheet'
import { PausedPrograms, ProgramHero, whenLabel } from './ProgramCards'

/**
 * Pläne: oben der Plan (Hauptkarte mit Start), darunter seine Trainingstage – aufklappen, Übungen direkt
 * hinzufügen –, dann weitere Pläne und nicht eingeplante Trainingstage. ?program=<id> zeigt einen anderen Plan
 * genauso, ?program=new legt einen an (ohne Pläne gleich hier), ?rhythm=1 öffnet Name & Rhythmus,
 * ?edit=<id> den Trainingstag-Editor.
 */
export default function PlansNew() {
  const navigate = useNavigate()
  const location = useLocation()
  const [params, setParams] = useSearchParams()
  const editId = params.get('edit')
  const programParam = params.get('program')
  const { data: plans, isLoading, isFetching } = usePlans()
  const { data: exercises } = useExercises()
  const { data: allSets } = useAllSets()
  const programs = usePrograms()
  const builder = usePlanBuilder()
  const today = trainingDay()
  const rhythm = useTrainingRhythm(today)

  const [adding, setAdding] = useState(false)
  const [settings, setSettings] = useState(false)
  /** Trainingstag, zu dem gerade Übungen gewählt werden */
  const [pickFor, setPickFor] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [showUnplanned, setShowUnplanned] = useState(false)

  const exById = useMemo(() => new Map((exercises ?? []).map((e) => [e.id, e])), [exercises])
  const planById = useMemo(() => new Map((plans ?? []).map((p) => [p.id, p])), [plans])
  const { lastDone, history } = rhythm
  // Gezeigter Plan: der aktive oder – per ?program=<id> – ein anderer
  const program = programs.programs.find((p) => p.id === programParam) ?? programs.active
  const isActive = !!program && program.id === programs.active?.id
  const days = useMemo(
    () => (program?.dayIds ?? []).map((id) => planById.get(id)).filter((p): p is PlanWithPositions => !!p),
    [program, planById],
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
    if (!program) return null
    const n = nextTraining({ days, schedule: program.schedule, history, lastDone, today, trainedToday })
    const plan = n ? planById.get(n.planId) : undefined
    return n && plan ? { plan, when: whenLabel(n.offset, shiftDate(today, n.offset)) } : null
  }, [program, days, history, lastDone, today, trainedToday, planById])
  const doneWeek = useMemo(() => doneThisWeek(history, today, true), [history, today])
  const week = useMemo(() => {
    const start = shiftDate(today, -weekdayIndex(today))
    const done = sessionDates(allSets ?? []).filter((d) => d >= start && d <= today).length
    return program ? { done, goal: weeklyGoal(program.schedule) } : null
  }, [allSets, program, today])

  const others = programs.programs.filter((p) => p.id !== program?.id)
  const planned = new Set(programs.programs.flatMap((p) => p.dayIds))
  const unplanned = (plans ?? []).filter((p) => !planned.has(p.id))

  function closeSub() {
    // Mit Verlauf (per push geöffnet) → zurück; Direktaufruf → Parameter entfernen.
    if (location.key !== 'default') navigate(-1)
    else setParams({}, { replace: true })
  }

  const startPlan = (plan: PlanWithExercises) => navigate('/', { state: { startPlanId: plan.id } })
  const toTop = () => document.querySelector('main')?.scrollTo({ top: 0, behavior: 'smooth' })

  async function run(fn: () => Promise<unknown>) {
    if (busy) return
    setBusy(true)
    setErr(null)
    try {
      await fn()
    } catch (e) {
      setErr(`Hat nicht geklappt: ${errText(e, 'unbekannter Fehler')}`)
    } finally {
      setBusy(false)
    }
  }

  const activate = (id: string) =>
    run(async () => {
      await programs.activate(id)
      if (programParam) setParams({}, { replace: true })
      toTop()
    })

  /** Trainingstag anlegen (falls neu) und in den gezeigten Plan aufnehmen; leere öffnen gleich die Übungen. */
  const addDay = (day: DraftDay) =>
    run(async () => {
      const [id] = await builder.buildDays([day], day.from.kind === 'template' ? await loadLibrary() : null)
      if (program) await programs.upsert(addDayToProgram(program, id))
      setAdding(false)
      if (day.from.kind === 'list' && day.from.ids.length === 0) setPickFor(id)
    })

  const removeDay = (p: Program, dayId: string) => run(() => programs.upsert(removeDayFromProgram(p, dayId)))

  const editPlan = editId ? plans?.find((p) => p.id === editId) : undefined

  // Links von außen: ?new=1 (Suche) = Trainingstag hinzufügen, ?rhythm=1 = Name & Rhythmus
  const wantsNew = params.get('new') === '1'
  const wantsRhythm = params.get('rhythm') === '1'
  useEffect(() => {
    if (!wantsNew && !wantsRhythm) return
    if (wantsNew) setAdding(true)
    else setSettings(true)
    setParams({}, { replace: true })
  }, [wantsNew, wantsRhythm, setParams])

  // Editor-ID zeigt auf gelöschten/unbekannten Trainingstag → Parameter still entfernen.
  useEffect(() => {
    if (editId && plans && !isFetching && !editPlan) setParams({}, { replace: true })
  }, [editId, plans, isFetching, editPlan, setParams])

  if (isLoading || !programs.ready)
    return (
      <div className="space-y-3" aria-hidden>
        <div className="h-56 animate-pulse rounded-[30px] bg-sand" />
        <div className="h-[100px] animate-pulse rounded-[24px] bg-sand" />
        <div className="h-[100px] animate-pulse rounded-[24px] bg-sand" />
      </div>
    )

  if (editId && editPlan)
    return (
      <PlanEditor
        plan={editPlan}
        exercises={exercises ?? []}
        onBack={closeSub}
        onStart={() => startPlan(editPlan)}
        autoPick={params.get('pick') === '1'}
      />
    )

  // Neuer Plan – ohne einen einzigen Trainingstag ist das gleich der Einstieg
  if (programParam === 'new' || (!plans?.length && !programs.programs.length && !adding))
    return (
      <NewPlan
        onDone={() => {
          setParams({}, { replace: true })
          toTop()
        }}
      />
    )

  let idx = 1
  const dayList = (list: PlanWithExercises[], inPlan: Program | null) => (
    <PlanDayList
      plans={list}
      exById={exById}
      today={today}
      lastWeight={lastWeight}
      noteOf={(p) => (inPlan ? dayNote(inPlan, p.id, isActive ? doneWeek : null) : null)}
      lastDoneOf={(p) => lastDone.get(p.id)}
      onEditDay={(p) => setParams({ edit: p.id })}
      onAddExercise={(p) => setPickFor(p.id)}
      onRemoveDay={inPlan ? (p) => removeDay(inPlan, p.id) : undefined}
      onStartDay={startPlan}
      onOpenExercise={(id) => navigate(`/exercises/${id}`)}
    />
  )
  const pickPlan = pickFor ? planById.get(pickFor) : undefined

  return (
    <div className="space-y-5">
      <header className="flex items-center justify-between gap-3" style={enter(0)}>
        <h1 className="min-w-0 truncate text-[34px] font-bold leading-tight tracking-[-0.03em]">Pläne</h1>
        <div className="flex shrink-0 gap-2">
          <button
            className="grid h-11 w-11 place-items-center rounded-full bg-cream text-cocoa transition active:scale-90"
            onClick={() => navigate('/exercises', { replace: true })}
            aria-label="Übungen"
            title="Übungen"
          >
            <List size={19} />
          </button>
          <button
            className="press flex h-11 items-center gap-1.5 rounded-full bg-cocoa pl-3.5 pr-4 text-sm font-semibold text-bg"
            onClick={() => setParams({ program: 'new' })}
          >
            <Plus size={17} strokeWidth={2.5} />
            Neuer Plan
          </button>
        </div>
      </header>

      {err && !adding && (
        <p role="alert" className="px-1 text-sm text-gold">
          {err}
        </p>
      )}

      {program ? (
        <>
          <ProgramHero
            program={program}
            next={next}
            week={week}
            busy={busy}
            onEdit={() => setSettings(true)}
            onStart={startPlan}
            onActivate={isActive ? undefined : () => activate(program.id)}
            style={enter(idx++)}
          />
          <section className="space-y-2.5" style={enter(idx++)}>
            <SectionHead title="Trainingstage" />
            {dayList(days, program)}
            <button
              type="button"
              className="press flex h-[52px] w-full items-center justify-center gap-2 rounded-full bg-cream text-[15px] font-semibold"
              onClick={() => setAdding(true)}
            >
              <Plus size={17} strokeWidth={2.5} />
              Trainingstag hinzufügen
            </button>
          </section>
          {isActive && <WeekCard onOpen={() => setSettings(true)} style={enter(idx++)} />}
        </>
      ) : (
        <section className="hero bg-cocoa p-5 text-bg dark:bg-sand-light dark:text-cocoa" style={enter(idx++)}>
          <h2 className="text-[28px] font-bold leading-tight tracking-[-0.03em]">Noch kein Plan</h2>
          <p className="mt-1 text-sm text-bg/60 dark:text-cocoa-light">Zwei Fragen, dann steht er.</p>
          <button
            className="btn-primary mt-4 h-[54px] w-full gap-2 text-base"
            onClick={() => setParams({ program: 'new' })}
          >
            <Plus size={18} strokeWidth={2.5} />
            Plan anlegen
          </button>
        </section>
      )}

      {others.length > 0 && (
        <section className="space-y-2.5" style={enter(idx++)}>
          <SectionHead title="Weitere Pläne" />
          <PausedPrograms
            programs={others}
            activeId={programs.active?.id ?? null}
            nameOf={(id) => planById.get(id)?.name ?? null}
            busy={busy}
            onOpen={(id) => {
              setParams({ program: id })
              toTop()
            }}
            onActivate={activate}
          />
        </section>
      )}

      {/* Ganz unten: Trainingstage in keinem Plan (eingeklappt; ohne Plan offen) */}
      {unplanned.length > 0 && (
        <section className="space-y-2.5" style={enter(idx++)}>
          {program ? (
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
            <SectionHead title="Trainingstage" />
          )}
          {(showUnplanned || !program) && dayList(unplanned, null)}
        </section>
      )}

      {adding && (
        <DayPickSheet
          exclude={program?.dayIds}
          busy={busy}
          error={err}
          onPick={addDay}
          onClose={() => {
            setAdding(false)
            setErr(null)
          }}
        />
      )}
      {pickPlan && <ExercisePickerSheet plan={pickPlan} exercises={exercises ?? []} onClose={() => setPickFor(null)} />}
      {settings && program && (
        <PlanSettingsSheet
          key={program.id}
          program={program}
          onClose={() => setSettings(false)}
          onDeleted={() => {
            setSettings(false)
            if (programParam) setParams({}, { replace: true })
          }}
        />
      )}
    </div>
  )
}

/** Wann der Tag dran ist: „1 von 2 diese Woche“, „Mo · Do“ … */
function dayNote(p: Program, dayId: string, done: ReadonlyMap<string, number> | null): string | null {
  const s = p.schedule
  const goal = s?.type === 'flexible' ? s.perDay?.[dayId] : undefined
  if (goal && done) return `${Math.min(goal, done.get(dayId) ?? 0)} von ${goal} diese Woche`
  return dayRhythmLabel(s, dayId) ?? (definesDays(s) ? 'Nicht im Rhythmus' : null)
}

/** Karte „Nächste 7 Tage“ – nur bei festen Tagen oder Reihenfolge. */
function WeekCard({ onOpen, style }: { onOpen: () => void; style?: CSSProperties }) {
  const today = trainingDay()
  const { schedule, history } = useTrainingRhythm(today)
  const { data: plans } = usePlans()
  const nameOf = (id: string) => plans?.find((p) => p.id === id)?.name ?? 'Trainingstag'
  if (!definesDays(schedule)) return null
  const days = upcoming(schedule, history, today, 7)

  return (
    <button
      type="button"
      onClick={onOpen}
      style={style}
      className="card press block w-full text-left"
      aria-label="Rhythmus bearbeiten"
    >
      <span className="flex items-center justify-between gap-3">
        <Label>Nächste 7 Tage</Label>
        <span className="flex shrink-0 items-center gap-0.5 text-sm font-semibold text-brand">
          Ändern
          <ChevronRight size={15} />
        </span>
      </span>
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
    </button>
  )
}
