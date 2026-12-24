import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Pencil, Play, Plus, Trash2 } from 'lucide-react'
import { useDeletePlan, useRemovePlanExercise, useRenamePlan, useReorderPlanExercises } from '../../hooks/usePlans'
import { estimateMinutes } from '../../lib/home'
import type { Exercise, PlanWithExercises } from '../../types'
import { CoverageBar } from '../exercises/MuscleBits'
import { BigNum, SectionHead } from '../ui/f2'
import { CATEGORY_LABEL, CATEGORY_ON_DARK, categoryShares, enter, muscleWeights } from '../exercises/muscle'
import { usePlanContent } from '../../hooks/usePlanContent'
import { SwapSheet } from '../exercises/SwapList'
import { ExercisePickerSheet } from './ExercisePickerSheet'
import { SetPlanSheet } from './SetPlanSheet'
import { ExerciseSortList } from './ExerciseSortList'
import { ExerciseThumb } from '../exercises/ExerciseThumbRow'
import { moveItem } from '../../lib/newPlan'
import { useSetPlans } from '../../hooks/useSetPlans'
import { describeSets, plannedPartner, setPlanTypes } from '../../lib/setPlan'
import { askConfirm } from '../ui/ConfirmHost'

/** Trainingstag-Editor: Name inline, Kennzahlen, nummerierte Übungen, fester Start-Knopf. */
export function PlanEditor({
  plan,
  exercises,
  onBack,
  onStart,
  autoPick = false,
  inPrograms = [],
}: {
  plan: PlanWithExercises
  exercises: Exercise[]
  onBack: () => void
  onStart: () => void
  /** Neuer leerer Plan: Übungsauswahl sofort öffnen */
  autoPick?: boolean
  /** Namen der Pläne, in denen das Training steckt */
  inPrograms?: readonly string[]
}) {
  const renamePlan = useRenamePlan()
  const deletePlan = useDeletePlan()
  const removeEx = useRemovePlanExercise()
  const reorder = useReorderPlanExercises()
  const [name, setName] = useState(plan.name)
  const [pickerOpen, setPickerOpen] = useState(autoPick && plan.exercise_ids.length === 0)
  const navigate = useNavigate()
  const sets = useSetPlans()
  const [setsFor, setSetsFor] = useState<Exercise | null>(null)
  const [swapFor, setSwapFor] = useState<Exercise | null>(null)
  const content = usePlanContent()
  const exById = useMemo(() => new Map(exercises.map((e) => [e.id, e])), [exercises])

  useEffect(() => setName(plan.name), [plan.name])

  const exs = plan.exercise_ids.map((id) => exById.get(id)).filter((e): e is Exercise => Boolean(e))
  const weights = muscleWeights(exs)
  const shares = categoryShares(weights)
  const count = plan.exercise_ids.length

  function commitName() {
    const n = name.trim()
    if (n && n !== plan.name) renamePlan.mutate({ id: plan.id, name: n })
    else setName(plan.name)
  }

  async function removePlan() {
    const ok = await askConfirm({
      title: `„${plan.name}“ löschen?`,
      text: 'Es fällt auch aus deinen Plänen. Deine Übungen und dein Verlauf bleiben erhalten.',
      confirm: 'Löschen',
      danger: true,
    })
    if (!ok) return
    // Erst Editor schließen, dann löschen — sonst konkurriert das Aufräumen des
    // ?edit-Parameters mit dem Zurück-Navigieren.
    onBack()
    deletePlan.mutate(plan.id)
  }

  const minutes = count > 0 ? estimateMinutes(count) : 0
  return (
    <div className="space-y-4">
      {/* Hauptkarte: Name (direkt änderbar), Kennzahlen groß, Muskel-Abdeckung */}
      <section
        className="hero relative overflow-hidden bg-cocoa p-5 text-bg shadow-[0_18px_40px_-20px_rgb(0_0_0/0.5)] dark:bg-sand-light dark:text-cocoa dark:shadow-none"
        style={enter(0)}
      >
        <div className="flex items-center justify-between gap-3">
          <p className="min-w-0 truncate text-[13px] font-medium text-bg/60 dark:text-cocoa-light">
            {inPrograms.length ? `Training in „${inPrograms.join('“ und „')}“` : 'Training ohne Plan'}
          </p>
          <button
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-bg/10 transition active:scale-90 dark:bg-white/10"
            aria-label="Training löschen"
            onClick={removePlan}
            disabled={deletePlan.isPending}
          >
            <Trash2 size={16} />
          </button>
        </div>
        <label className="group relative -mt-1 flex items-center gap-2">
          <input
            className="min-w-0 flex-1 rounded-xl bg-transparent py-0.5 text-[32px] font-bold leading-tight tracking-[-0.035em] outline-none placeholder:text-bg/40 focus:bg-bg/10 focus:px-2 dark:placeholder:text-cocoa-muted dark:focus:bg-white/10"
            aria-label="Name des Trainings"
            placeholder="Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            onBlur={commitName}
            onKeyDown={(e) => {
              if (e.key === 'Enter') e.currentTarget.blur()
            }}
          />
          <Pencil size={16} className="shrink-0 opacity-50 group-focus-within:hidden" aria-hidden />
        </label>

        <div className="mt-4 flex items-end gap-7">
          <div>
            <BigNum value={count} size="lg" />
            <p className="mt-1 text-xs text-bg/60 dark:text-cocoa-light">{count === 1 ? 'Übung' : 'Übungen'}</p>
          </div>
          <div>
            <BigNum value={minutes || '–'} unit={minutes ? 'min' : undefined} size="lg" />
            <p className="mt-1 text-xs text-bg/60 dark:text-cocoa-light">Dauer ca.</p>
          </div>
          <div>
            <BigNum value={weights.length || '–'} size="lg" />
            <p className="mt-1 text-xs text-bg/60 dark:text-cocoa-light">Muskeln</p>
          </div>
        </div>

        {shares.length > 0 && (
          <div className="mt-4">
            <CoverageBar shares={shares} onDark />
            <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1">
              {shares.map((s) => (
                <span
                  key={s.category}
                  className="flex items-center gap-1.5 text-[11px] text-bg/70 dark:text-cocoa-light"
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${CATEGORY_ON_DARK[s.category]}`} />
                  {CATEGORY_LABEL[s.category]}
                  <span className="tabular opacity-60">{Math.round(s.share * 100)} %</span>
                </span>
              ))}
            </div>
          </div>
        )}
      </section>

      <section className="space-y-2.5" style={enter(1)}>
        <SectionHead title="Übungen" />

        {count > 0 ? (
          <ExerciseSortList
            rows={plan.exercise_ids.map((id) => {
              const ex = exById.get(id)
              return {
                id,
                title: ex?.name ?? 'Übung',
                sub: describeSets(
                  setPlanTypes(sets.planned(plan.id, id) ?? sets.usual(id), 0),
                  !!plannedPartner(sets.plans[plan.id], id, plan.exercise_ids),
                ),
                art: <ExerciseThumb exercise={ex} muscle={ex?.muscle_group} className="h-10 w-10" />,
              }
            })}
            onMove={(from, to) =>
              reorder.mutate({ plan_id: plan.id, exercise_ids: moveItem(plan.exercise_ids, from, to) })
            }
            onRemove={(id) => removeEx.mutate({ plan_id: plan.id, exercise_id: id })}
            onTap={(id) => setSetsFor(exById.get(id) ?? null)}
            onSwap={(id) => setSwapFor(exById.get(id) ?? null)}
            tapLabel="– Sätze festlegen"
          />
        ) : (
          <p className="px-1 text-sm text-cocoa-light">Noch keine Übungen in diesem Training.</p>
        )}
        <button
          type="button"
          className="press flex h-[52px] w-full items-center justify-center gap-2 rounded-full bg-cream text-[15px] font-semibold"
          onClick={() => setPickerOpen(true)}
        >
          <Plus size={17} strokeWidth={2.5} />
          Übung hinzufügen
        </button>
      </section>

      {/* Platz für den festen Start-Knopf */}
      <div className="h-16" aria-hidden />

      <div
        className="pointer-events-none fixed inset-x-0 z-10 mx-auto max-w-md px-4"
        style={{ bottom: 'calc(88px + env(safe-area-inset-bottom))' }}
      >
        <button
          className="btn-primary pointer-events-auto h-[54px] w-full gap-2 text-base"
          onClick={onStart}
          disabled={count === 0}
        >
          <Play size={18} className="fill-current" />
          Training starten
          {minutes > 0 && <span className="tabular font-medium opacity-70">· ~{minutes} min</span>}
        </button>
      </div>

      {setsFor && (
        <SetPlanSheet
          day={plan}
          exercise={setsFor}
          exById={exById}
          onOpenExercise={() => navigate(`/exercises/${setsFor.id}`)}
          onClose={() => setSetsFor(null)}
        />
      )}
      {swapFor && (
        <SwapSheet
          target={{ id: swapFor.id, name: swapFor.name, muscle: swapFor.muscle_group }}
          exclude={plan.exercise_ids}
          onPick={(id) => {
            setSwapFor(null)
            void content.swap(plan, swapFor.id, id)
          }}
          onClose={() => setSwapFor(null)}
        />
      )}
      {pickerOpen && <ExercisePickerSheet plan={plan} exercises={exercises} onClose={() => setPickerOpen(false)} />}
    </div>
  )
}
