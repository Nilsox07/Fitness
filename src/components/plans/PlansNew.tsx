import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { CalendarDays, Check, ChevronRight, Dumbbell, List, Moon, PenLine, Plus, Sparkles, Wand2 } from 'lucide-react'
import { openPlanWizard } from '../onboarding/Onboarding'
import { useExercises } from '../../hooks/useExercises'
import { useAllSets, useWorkouts } from '../../hooks/useWorkouts'
import { useAiGate } from '../../hooks/usePremium'
import { PlusBadge } from '../premium/PlusBadge'
import { nextPlanPosition, useCreatePlan, usePlans } from '../../hooks/usePlans'
import { getPlanQueue } from '../../lib/workoutSession'
import { lastDoneByPlan, suggestNextPlan } from '../../lib/home'
import { trainingDay } from '../../lib/day'
import { WEEKDAY_SHORT, definesDays, describeSchedule, isConfigured, upcoming } from '../../lib/schedule'
import { useTrainingRhythm } from '../../hooks/usePrefsSync'
import { RhythmEditor } from '../profile/RhythmEditor'
import { StarterSetCard } from '../exercises/StarterSet'
import type { PlanWithExercises } from '../../types'
import { Sheet } from '../workout/Sheet'
import { agoLong, enter } from '../exercises/muscle'
import { MyBuddy } from '../buddy/MyBuddy'
import { AiPlanGeneratorBody } from './AiPlanGenerator'
import { PlanHero, PlanTile } from './PlanCard'
import { Label, SectionHead } from '../ui/f2'
import { PlanEditor } from './PlanEditor'

/**
 * Pläne im Routine-Stil (Neu-Modus): Liste mit Play-Knopf, Editor per ?edit=<id>,
 * Trainingsrhythmus oben als Karte, Editor per ?rhythm=1.
 */
export default function PlansNew() {
  const navigate = useNavigate()
  const location = useLocation()
  const [params, setParams] = useSearchParams()
  const editId = params.get('edit')
  const rhythmOpen = params.get('rhythm') === '1'
  const { data: plans, isLoading, isFetching } = usePlans()
  const { data: exercises } = useExercises()
  const { data: workouts } = useWorkouts()
  const { data: allSets } = useAllSets()
  const gate = useAiGate()
  const createPlan = useCreatePlan()

  const [sheet, setSheet] = useState<null | 'create' | 'ai'>(null)
  const [newName, setNewName] = useState('')
  const aiAvailable = gate.enabled && (exercises?.length ?? 0) > 0
  /** KI-Plan nur mit Buddy Plus – sonst Plus-Sheet */
  const openAi = () => gate.requirePlus() && setSheet('ai')
  const today = trainingDay()

  const exById = useMemo(() => new Map((exercises ?? []).map((e) => [e.id, e])), [exercises])

  // Wann lief welcher Plan zuletzt? Vorschlag wie auf dem Start-Screen (Plan-Zuordnung nur vor heute).
  const { suggested, lastDone } = useMemo(() => {
    const list = plans ?? []
    const sets = allSets ?? []
    const before = new Map<string, string>()
    const all = new Map<string, string>()
    for (const w of workouts ?? []) {
      const q = getPlanQueue(w.id)
      if (!q?.planId) continue
      if ((all.get(q.planId) ?? '') < w.date) all.set(q.planId, w.date)
      if (w.date < today && (before.get(q.planId) ?? '') < w.date) before.set(q.planId, w.date)
    }
    const anyFilled = list.some((p) => p.exercise_ids.length > 0)
    return {
      suggested: anyFilled ? suggestNextPlan(list, sets, before) : null,
      lastDone: lastDoneByPlan(list, sets, all),
    }
  }, [plans, workouts, allSets, today])

  // Untertitel: „3 Pläne · zuletzt: Push vor 3 Tagen"
  const subtitle = useMemo(() => {
    if (!plans) return 'Lädt…'
    const n = plans.length
    const head = `${n} ${n === 1 ? 'Plan' : 'Pläne'}`
    let recent: PlanWithExercises | null = null
    let recentDate = ''
    for (const p of plans) {
      const d = lastDone.get(p.id)
      if (d && d > recentDate) {
        recent = p
        recentDate = d
      }
    }
    return recent ? `${head} · zuletzt: ${recent.name} ${agoLong(recentDate, today)}` : head
  }, [plans, lastDone, today])

  function openRhythm() {
    setParams({ rhythm: '1' })
  }

  function openEditor(id: string) {
    setParams({ edit: id })
  }

  function closeEditor() {
    // Mit Verlauf (per push geöffnet) → zurück; Direktaufruf → Parameter entfernen.
    if (location.key !== 'default') navigate(-1)
    else setParams({}, { replace: true })
  }

  function startPlan(plan: PlanWithExercises) {
    navigate('/', { state: { startPlanId: plan.id } })
  }

  async function submitCreate() {
    const name = newName.trim()
    if (!name || createPlan.isPending) return
    const plan = await createPlan.mutateAsync({ name, position: nextPlanPosition(plans) })
    setNewName('')
    setSheet(null)
    openEditor(plan.id)
  }

  const editPlan = editId ? plans?.find((p) => p.id === editId) : undefined

  // ?new=1 (z. B. aus dem Trainingsrhythmus) → „Neuer Plan“ direkt öffnen
  const wantsNew = params.get('new') === '1'
  useEffect(() => {
    if (!wantsNew) return
    setSheet('create')
    setParams({}, { replace: true })
  }, [wantsNew, setParams])

  // Editor-ID zeigt auf gelöschten/unbekannten Plan → Parameter still entfernen.
  useEffect(() => {
    if (editId && plans && !isFetching && !editPlan) setParams({}, { replace: true })
  }, [editId, plans, isFetching, editPlan, setParams])

  if (rhythmOpen) {
    return (
      <div className="anim-fade space-y-4">
        <header>
          <h1 className="text-[34px] font-bold leading-tight tracking-[-0.03em]">Rhythmus</h1>
          <p className="text-sm text-cocoa-light">Wann du trainierst – Tage, Reihenfolge oder flexibel</p>
        </header>
        <RhythmEditor />
      </div>
    )
  }

  if (editId && editPlan) {
    return (
      <PlanEditor
        plan={editPlan}
        exercises={exercises ?? []}
        onBack={closeEditor}
        onStart={() => startPlan(editPlan)}
      />
    )
  }

  const hasPlans = (plans?.length ?? 0) > 0
  const hasExercises = (exercises?.length ?? 0) > 0
  let idx = 1

  const hero = hasPlans ? (plans!.find((p) => p.id === suggested?.id) ?? null) : null
  const others = (plans ?? []).filter((p) => p.id !== hero?.id)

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
          <button
            className="grid h-11 w-11 place-items-center rounded-full bg-cream text-cocoa transition active:scale-90"
            onClick={() => setSheet('create')}
            aria-label="Neuer Plan"
            title="Neuer Plan"
          >
            <Plus size={20} strokeWidth={2.4} />
          </button>
        </div>
      </header>

      {isLoading && (
        <div className="space-y-3" aria-hidden>
          <div className="h-56 animate-pulse rounded-[30px] bg-sand" />
          <div className="grid grid-cols-2 gap-3">
            <div className="h-[156px] animate-pulse rounded-[24px] bg-sand" />
            <div className="h-[156px] animate-pulse rounded-[24px] bg-sand" />
          </div>
        </div>
      )}

      {hero && (
        <ul style={enter(idx++)}>
          <PlanHero
            plan={hero}
            exById={exById}
            lastDone={lastDone.get(hero.id)}
            today={today}
            onOpen={() => openEditor(hero.id)}
            onStart={() => startPlan(hero)}
          />
        </ul>
      )}

      {others.length > 0 && (
        <section className="space-y-2.5" style={enter(idx++)}>
          {hero && <SectionHead title="Weitere Pläne" />}
          <ul className="grid grid-cols-2 gap-3">
            {others.map((plan, i) => (
              <PlanTile
                key={plan.id}
                plan={plan}
                exById={exById}
                lastDone={lastDone.get(plan.id)}
                today={today}
                onOpen={() => openEditor(plan.id)}
                onStart={() => startPlan(plan)}
                style={{ animationDelay: `${120 + i * 50}ms` }}
              />
            ))}
          </ul>
        </section>
      )}

      {!isLoading && hasPlans && <RhythmCard onOpen={openRhythm} style={enter(idx++)} />}

      <div className="divide-y divide-sand-dark/40 overflow-hidden rounded-[24px] bg-cream" style={enter(idx++)}>
        <button
          className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors active:bg-sand-light"
          onClick={openPlanWizard}
        >
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[14px] bg-sand text-cocoa">
            <Wand2 size={18} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-semibold">Plan zusammenstellen lassen</span>
            <span className="block truncate text-xs text-cocoa-light">Ziel, Tage & Ausdauer – Buddy fragt kurz</span>
          </span>
          <ChevronRight size={16} className="shrink-0 text-cocoa-muted" />
        </button>
        {hasPlans && aiAvailable && (
          <button
            className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors active:bg-sand-light"
            onClick={openAi}
          >
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[14px] bg-sand text-cocoa">
              <Sparkles size={18} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-semibold">Plan mit KI erstellen</span>
              <span className="block truncate text-xs text-cocoa-light">Wunsch eingeben, Vorschlag übernehmen</span>
            </span>
            {gate.locked && <PlusBadge />}
            <ChevronRight size={16} className="shrink-0 text-cocoa-muted" />
          </button>
        )}
      </div>

      {!isLoading && plans && !hasPlans && (
        <section className="space-y-4 pt-2" style={enter(1)}>
          <div className="flex flex-col items-center text-center">
            <MyBuddy size={96} mood="happy" />
            <h2 className="mt-3 text-[22px] font-bold tracking-[-0.02em]">Noch keine Pläne</h2>
            <p className="mt-1 max-w-xs text-sm text-cocoa-light">
              Stell dir Routinen wie „Push" oder „Beine" zusammen und starte sie mit einem Tipp.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <EmptyTile
              primary
              icon={<PenLine size={22} />}
              title="Selbst erstellen"
              desc="Übungen frei wählen"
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
        <Sheet title="Neuer Plan" onClose={() => setSheet(null)}>
          <label className="label" htmlFor="new-plan-name">
            Name
          </label>
          <input
            id="new-plan-name"
            className="input"
            placeholder="z. B. Push Day"
            autoFocus
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') submitCreate()
            }}
          />
          <div className="flex flex-wrap gap-1.5">
            {['Push', 'Pull', 'Beine', 'Oberkörper', 'Ganzkörper'].map((n) => (
              <button
                key={n}
                type="button"
                className="h-9 rounded-full bg-sand px-3.5 text-[13px] font-medium text-cocoa transition active:scale-95"
                onClick={() => setNewName(n)}
              >
                {n}
              </button>
            ))}
          </div>
          <button
            className="btn-primary h-12 w-full"
            onClick={submitCreate}
            disabled={!newName.trim() || createPlan.isPending}
          >
            {createPlan.isPending ? 'Lege an…' : 'Plan erstellen'}
          </button>
          {aiAvailable && (
            <button className="btn-ghost flex h-12 w-full items-center justify-center gap-1.5 text-sm" onClick={openAi}>
              <Sparkles size={16} /> Plan mit KI erstellen
              {gate.locked && <PlusBadge />}
            </button>
          )}
        </Sheet>
      )}

      {sheet === 'ai' && (
        <Sheet title="KI-Plan" onClose={() => setSheet(null)}>
          <AiPlanGeneratorBody onClose={() => setSheet(null)} />
        </Sheet>
      )}
    </div>
  )
}

/** Karte „Trainingsrhythmus": Kurzbeschreibung + Vorschau der nächsten 7 Tage. */
function RhythmCard({ onOpen, style }: { onOpen: () => void; style?: CSSProperties }) {
  const today = trainingDay()
  const { schedule, history } = useTrainingRhythm(today)
  const { data: plans } = usePlans()
  const nameOf = (id: string) => plans?.find((p) => p.id === id)?.name ?? 'Plan'
  const configured = isConfigured(schedule)
  const days = definesDays(schedule) ? upcoming(schedule, history, today, 7) : []

  return (
    <button
      type="button"
      onClick={onOpen}
      style={style}
      className="card press block w-full text-left"
      aria-label="Trainingsrhythmus bearbeiten"
    >
      <span className="flex items-center justify-between gap-3">
        <Label>Trainingsrhythmus</Label>
        <span className="flex shrink-0 items-center gap-0.5 text-sm font-semibold text-brand">
          {configured ? 'Ändern' : 'Festlegen'}
          <ChevronRight size={15} />
        </span>
      </span>
      <span className="mt-1.5 flex items-center gap-2.5">
        {!configured && <CalendarDays size={18} className="shrink-0 text-cocoa-light" />}
        <span className="truncate text-[17px] font-semibold tracking-[-0.01em] text-cocoa">
          {configured ? describeSchedule(schedule) : 'Wann trainierst du?'}
        </span>
      </span>

      {days.length > 0 && (
        <span className="mt-3.5 grid grid-cols-7 gap-1.5" aria-label="Nächste 7 Tage">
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
        primary ? 'bg-cocoa text-bg dark:bg-sand-light dark:text-cocoa' : 'bg-cream text-cocoa'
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
