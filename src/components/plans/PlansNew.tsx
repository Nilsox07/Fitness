import { useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { ChevronDown, List, Plus } from 'lucide-react'
import { useExercises } from '../../hooks/useExercises'
import { usePlans, type PlanWithPositions } from '../../hooks/usePlans'
import { usePlanBuilder } from '../../hooks/usePlanBuilder'
import { usePrograms } from '../../hooks/usePrograms'
import { trainingDay, shiftDate } from '../../lib/day'
import { errText } from '../../lib/errorText'
import { sessionDates } from '../../lib/analytics'
import { lastTopWeight } from '../../lib/trainingDetail'
import { useAllSets } from '../../hooks/useWorkouts'
import { definesDays, upcoming, weekdayIndex, weeklyGoal } from '../../lib/schedule'
import {
  addDayToProgram,
  dayRhythmLabel,
  doneThisWeek,
  nextTraining,
  removeDayFromProgram,
  type Program,
} from '../../lib/programs'
import { nextDayName, templateItems, type DraftDay } from '../../lib/newPlan'
import { useTrainingRhythm } from '../../hooks/usePrefsSync'
import type { PlanWithExercises, SetWithDate } from '../../types'
import { loadLibrary } from '../../lib/exerciseLibrary'
import { enter } from '../exercises/muscle'
import { PlanDayList } from './PlanCard'
import { SectionHead } from '../ui/f2'
import { PlanEditor } from './PlanEditor'
import { NewPlan } from './NewPlan'
import { DraftDaySheet } from './DraftDaySheet'
import { ExercisePickerSheet } from './ExercisePickerSheet'
import { PlanSettingsSheet } from './PlanSettingsSheet'
import { SetPlanSheet } from './SetPlanSheet'
import { WEEKDAY_LONG, WeekPlan } from './WeekPlan'
import { PausedPrograms, ProgramHero, whenLabel } from './ProgramCards'

const NONE: ReadonlySet<number> = new Set()

/**
 * Pläne: oben der Plan (Hauptkarte mit Start), darunter seine Trainingstage – aufklappen, Übungen direkt
 * hinzufügen, Sätze festlegen –, die Woche, dann weitere Pläne und nicht eingeplante Trainingstage. ?program=<id> zeigt einen anderen Plan
 * genauso, ?program=new legt einen an, ?rhythm=1 springt zur Woche,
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
  const [settings, setSettings] = useState<false | 'plan' | 'rotation'>(false)
  const weekRef = useRef<HTMLElement>(null)
  /** Sätze einer Übung festlegen: Trainingstag + Übung */
  const [setsFor, setSetsFor] = useState<{ day: string; ex: string } | null>(null)
  /** Trainingstag, zu dem gerade Übungen gewählt werden */
  const [pickFor, setPickFor] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  /** Zuletzt hinzugefügter Trainingstag – sagt unter der Woche, wo er gelandet ist */
  const [added, setAdded] = useState<{ program: string; id: string } | null>(null)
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
  /** Wochentage (0 = Mo), an denen diese Woche schon trainiert wurde */
  const trainedDays = useMemo(() => {
    const start = shiftDate(today, -weekdayIndex(today))
    return new Set(
      sessionDates(allSets ?? [])
        .filter((d) => d >= start && d <= today)
        .map(weekdayIndex),
    )
  }, [allSets, today])
  const week = program ? { done: trainedDays.size, goal: weeklyGoal(program.schedule) } : null

  /** Zeile unter den festen Wochentagen: neuer Tag oder diese Woche getauscht */
  const weekHint = useMemo(() => {
    const s = program?.schedule
    if (!program || s?.type !== 'weekdays') return null
    const nameOf = (id: string) => planById.get(id)?.name
    if (added?.program === program.id && nameOf(added.id)) {
      const i = s.days.indexOf(added.id)
      return i < 0
        ? `Deine Woche ist voll. Tippe auf einen Tag, um „${nameOf(added.id)}“ einzuplanen.`
        : `„${nameOf(added.id)}“ ist jetzt am ${WEEKDAY_LONG[i]} dran. Zum Ändern antippen.`
    }
    if (!isActive) return null
    const swap = upcoming(s, history, today, 7 - weekdayIndex(today))
      .slice(trainedToday ? 1 : 0)
      .find((u) => u.plan.kind === 'train' && u.plan.planId !== s.days[u.weekday])
    return swap?.plan.kind === 'train'
      ? `Diese Woche getauscht: ${WEEKDAY_LONG[swap.weekday]} ist „${nameOf(swap.plan.planId)}“ dran.`
      : null
  }, [program, isActive, added, planById, history, today, trainedToday])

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

  /** `quick` = Einstellung, die sofort sichtbar ist: schnelles Tippen (−/+) nicht verschlucken */
  async function run(fn: () => Promise<unknown>, quick = false) {
    if (busy && !quick) return
    if (quick) return void fn().catch((e) => setErr(`Hat nicht geklappt: ${errText(e, 'unbekannter Fehler')}`))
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

  /** Trainingstag anlegen (falls neu) und in den gezeigten Plan aufnehmen. */
  const addDay = (day: DraftDay) =>
    run(async () => {
      if (!program) return
      const [id] = await builder.buildDays([day], templateItems(day).length ? await loadLibrary() : null)
      setAdding(false)
      const next = addDayToProgram(program, id)
      await programs.upsert(next)
      setAdded({ program: next.id, id })
      if (next.schedule?.type === 'weekdays')
        window.setTimeout(() => weekRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 150)
    })

  const removeDay = (p: Program, dayId: string) => run(() => programs.upsert(removeDayFromProgram(p, dayId)))

  const editPlan = editId ? plans?.find((p) => p.id === editId) : undefined

  // Links von außen: ?new=1 (Suche) = Training hinzufügen, ?rhythm=1 = Woche
  const wantsNew = params.get('new') === '1'
  const wantsRhythm = params.get('rhythm') === '1'
  const hasProgram = !!program
  useEffect(() => {
    if ((!wantsNew && !wantsRhythm) || !programs.ready) return
    // Ein Training gehört immer in einen Plan – ohne Plan entsteht erst der
    if (wantsNew && !hasProgram) return setParams({ program: 'new' }, { replace: true })
    if (wantsNew) setAdding(true)
    // erst scrollen, wenn die Seite steht
    else if (!plans) return
    else window.setTimeout(() => weekRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 100)
    setParams({}, { replace: true })
  }, [wantsNew, wantsRhythm, hasProgram, setParams, programs.ready, plans])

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
        inPrograms={programs.programs.filter((p) => p.dayIds.includes(editPlan.id)).map((p) => p.name)}
        exercises={exercises ?? []}
        onBack={closeSub}
        onStart={() => startPlan(editPlan)}
        autoPick={params.get('pick') === '1'}
      />
    )

  if (programParam === 'new')
    return (
      <NewPlan
        onClose={closeSub}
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
      onEditSets={(p, ex) => setSetsFor({ day: p.id, ex })}
    />
  )
  const setsDay = setsFor ? planById.get(setsFor.day) : undefined
  const setsEx = setsFor ? exById.get(setsFor.ex) : undefined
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
          {program && (
            <button
              className="press flex h-11 items-center gap-1.5 rounded-full bg-cocoa pl-3.5 pr-4 text-sm font-semibold text-bg"
              onClick={() => setParams({ program: 'new' })}
            >
              <Plus size={17} strokeWidth={2.5} />
              Neuer Plan
            </button>
          )}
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
            onEdit={() => setSettings('plan')}
            onStart={startPlan}
            onActivate={isActive ? undefined : () => activate(program.id)}
            style={enter(idx++)}
          />
          <section className="space-y-2.5" style={enter(idx++)}>
            <SectionHead title="Trainings in diesem Plan" />
            {dayList(days, program)}
            <button
              type="button"
              className="press flex h-[52px] w-full items-center justify-center gap-2 rounded-full bg-cream text-[15px] font-semibold"
              onClick={() => setAdding(true)}
            >
              <Plus size={17} strokeWidth={2.5} />
              Training hinzufügen
            </button>
          </section>
          {days.length > 0 && (
            <WeekPlan
              program={program}
              days={days}
              today={weekdayIndex(today)}
              done={isActive ? trainedDays : NONE}
              onChange={(p) => run(() => programs.upsert(p), true)}
              onRotation={() => setSettings('rotation')}
              hint={weekHint}
              sectionRef={weekRef}
              style={enter(idx++)}
            />
          )}
        </>
      ) : (
        <section className="hero bg-cocoa p-5 text-bg dark:bg-sand-light dark:text-cocoa" style={enter(idx++)}>
          <h2 className="text-[28px] font-bold leading-tight tracking-[-0.03em]">Dein erster Plan</h2>
          <p className="mt-1 text-sm text-bg/60 dark:text-cocoa-light">
            Buddy geht ihn Schritt für Schritt mit dir durch.
          </p>
          <button
            className="btn-primary mt-4 h-[54px] w-full gap-2 text-base"
            onClick={() => setParams({ program: 'new' })}
          >
            <Plus size={18} strokeWidth={2.5} />
            Neuen Plan anlegen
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
                  {unplanned.length} {unplanned.length === 1 ? 'Training' : 'Trainings'} in keinem Plan
                </span>
              </span>
              <ChevronDown
                size={18}
                className={`shrink-0 text-cocoa-muted transition-transform ${showUnplanned ? 'rotate-180' : ''}`}
              />
            </button>
          ) : (
            <SectionHead title="Trainings ohne Plan" />
          )}
          {(showUnplanned || !program) && dayList(unplanned, null)}
        </section>
      )}

      {adding && (
        <DraftDaySheet
          day={{ key: 'new', name: nextDayName(days.map((d) => d.name)), from: { kind: 'items', items: [] } }}
          isNew
          exclude={program?.dayIds}
          busy={busy}
          error={err}
          onSave={addDay}
          onClose={() => {
            setAdding(false)
            setErr(null)
          }}
        />
      )}
      {pickPlan && <ExercisePickerSheet plan={pickPlan} exercises={exercises ?? []} onClose={() => setPickFor(null)} />}
      {setsDay && setsEx && (
        <SetPlanSheet
          key={`${setsDay.id}-${setsEx.id}`}
          day={setsDay}
          exercise={setsEx}
          exById={exById}
          onOpenExercise={() => navigate(`/exercises/${setsEx.id}`)}
          onClose={() => setSetsFor(null)}
        />
      )}
      {settings && program && (
        <PlanSettingsSheet
          key={program.id}
          program={program}
          openRotation={settings === 'rotation'}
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
  return (
    dayRhythmLabel(s, dayId) ??
    (definesDays(s) ? (s?.type === 'weekdays' ? 'Noch kein Wochentag' : 'Nicht im Rhythmus') : null)
  )
}
