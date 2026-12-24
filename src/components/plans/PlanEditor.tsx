import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronDown, ChevronUp, Pencil, Play, Plus, Trash2, X } from 'lucide-react'
import { useDeletePlan, useRemovePlanExercise, useRenamePlan, useReorderPlanExercises } from '../../hooks/usePlans'
import { estimateMinutes } from '../../lib/home'
import type { Exercise, PlanWithExercises } from '../../types'
import { CoverageBar } from '../exercises/MuscleBits'
import { BigNum, SectionHead } from '../ui/f2'
import { CATEGORY_LABEL, CATEGORY_ON_DARK, categoryShares, enter, muscleWeights } from '../exercises/muscle'
import { ExercisePickerSheet } from './ExercisePickerSheet'
import { SetPlanSheet } from './SetPlanSheet'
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
}: {
  plan: PlanWithExercises
  exercises: Exercise[]
  onBack: () => void
  onStart: () => void
  /** Neuer leerer Plan: Übungsauswahl sofort öffnen */
  autoPick?: boolean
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

  function move(index: number, dir: -1 | 1) {
    const next = index + dir
    if (next < 0 || next >= plan.exercise_ids.length) return
    const ids = [...plan.exercise_ids]
    ;[ids[index], ids[next]] = [ids[next], ids[index]]
    reorder.mutate({ plan_id: plan.id, exercise_ids: ids })
  }

  async function removePlan() {
    const ok = await askConfirm({
      title: `„${plan.name}“ löschen?`,
      text: 'Er fällt auch aus deinen Plänen. Deine Übungen und alle Trainings bleiben erhalten.',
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
  const rowBtn =
    'grid h-10 w-9 shrink-0 place-items-center rounded-full text-cocoa-muted transition active:bg-sand disabled:opacity-25'

  return (
    <div className="space-y-4">
      {/* Hauptkarte: Name (direkt änderbar), Kennzahlen groß, Muskel-Abdeckung */}
      <section
        className="hero relative overflow-hidden bg-cocoa p-5 text-bg shadow-[0_18px_40px_-20px_rgb(0_0_0/0.5)] dark:bg-sand-light dark:text-cocoa dark:shadow-none"
        style={enter(0)}
      >
        <div className="flex items-center justify-between gap-3">
          <p className="text-[13px] font-medium text-bg/60 dark:text-cocoa-light">Trainingstag</p>
          <button
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-bg/10 transition active:scale-90 dark:bg-white/10"
            aria-label="Trainingstag löschen"
            onClick={removePlan}
            disabled={deletePlan.isPending}
          >
            <Trash2 size={16} />
          </button>
        </div>
        <label className="group relative -mt-1 flex items-center gap-2">
          <input
            className="min-w-0 flex-1 rounded-xl bg-transparent py-0.5 text-[32px] font-bold leading-tight tracking-[-0.035em] outline-none placeholder:text-bg/40 focus:bg-bg/10 focus:px-2 dark:placeholder:text-cocoa-muted dark:focus:bg-white/10"
            aria-label="Name des Trainingstags"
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
        <SectionHead title="Übungen" action="Hinzufügen" onAction={() => setPickerOpen(true)} />

        <div className="overflow-hidden rounded-[24px] bg-cream">
          {count > 0 ? (
            <ul className="divide-y divide-sand-dark/40">
              {plan.exercise_ids.map((exId, i) => {
                const ex = exById.get(exId)
                return (
                  <li
                    key={exId}
                    className="anim-rise flex items-center gap-2 py-1.5 pl-4 pr-1.5"
                    style={{ animationDelay: `${80 + i * 40}ms` }}
                  >
                    <span className="tabular w-5 shrink-0 text-center text-[15px] font-bold text-cocoa-muted">
                      {i + 1}
                    </span>
                    <button
                      type="button"
                      className="min-w-0 flex-1 py-1 pl-1 text-left"
                      onClick={() => ex && setSetsFor(ex)}
                      aria-label={`${ex?.name ?? 'Übung'}: Sätze festlegen`}
                    >
                      <span className="block truncate text-[15px] font-semibold">{ex?.name ?? 'Übung'}</span>
                      <span className="tabular block truncate text-xs text-cocoa-light">
                        {describeSets(
                          setPlanTypes(sets.planned(plan.id, exId) ?? sets.usual(exId), 0),
                          !!plannedPartner(sets.plans[plan.id], exId, plan.exercise_ids),
                        )}
                      </span>
                    </button>
                    <button className={rowBtn} aria-label="Nach oben" disabled={i === 0} onClick={() => move(i, -1)}>
                      <ChevronUp size={18} />
                    </button>
                    <button
                      className={rowBtn}
                      aria-label="Nach unten"
                      disabled={i === count - 1}
                      onClick={() => move(i, 1)}
                    >
                      <ChevronDown size={18} />
                    </button>
                    <button
                      className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-cocoa-muted transition hover:text-brand active:bg-sand"
                      aria-label="Übung entfernen"
                      onClick={() => removeEx.mutate({ plan_id: plan.id, exercise_id: exId })}
                    >
                      <X size={17} />
                    </button>
                  </li>
                )
              })}
            </ul>
          ) : (
            <p className="px-4 pt-4 text-sm text-cocoa-light">Noch keine Übungen an diesem Trainingstag.</p>
          )}

          <button
            className={`flex w-full items-center gap-3 px-4 py-3 text-left text-[15px] font-semibold text-cocoa transition active:bg-sand-light ${
              count > 0 ? 'border-t border-sand-dark/40' : ''
            }`}
            onClick={() => setPickerOpen(true)}
          >
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-sand">
              <Plus size={17} strokeWidth={2.5} />
            </span>
            Übung hinzufügen
          </button>
        </div>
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
      {pickerOpen && <ExercisePickerSheet plan={plan} exercises={exercises} onClose={() => setPickerOpen(false)} />}
    </div>
  )
}
