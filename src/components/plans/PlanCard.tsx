import { useState, type CSSProperties } from 'react'
import { ChevronDown, Pencil, Play, Plus, X } from 'lucide-react'
import { estimateMinutes } from '../../lib/home'
import { kgText, repTargetLabel, splitParts } from '../../lib/trainingDetail'
import type { Exercise, PlanWithExercises } from '../../types'
import { agoLong, muscleWeights } from '../exercises/muscle'
import { ExerciseThumbRow } from '../exercises/ExerciseThumbRow'
import { MuscleSplitBar } from '../exercises/MuscleSplit'
import { Collapse } from '../ui/Collapse'
import { useSetPlans } from '../../hooks/useSetPlans'
import { describeSets, plannedPartner, setPlanTypes } from '../../lib/setPlan'
import { SetStrip } from './SetPlanSheet'

type DayProps = {
  plan: PlanWithExercises
  exById: Map<string, Exercise>
  lastDone: string | null | undefined
  today: string
  /** Wann der Trainingstag im Plan dran ist („2× pro Woche“, „Mo · Do“) */
  note?: string | null
  /** Höchstes Gewicht im letzten Training einer Übung (kg) – null = nichts zeigen */
  lastWeight: (exerciseId: string) => number | null
  open: boolean
  onToggle: () => void
  onEdit: () => void
  onAddExercise: () => void
  /** aus dem Plan nehmen (Trainingstag bleibt) */
  onRemove?: () => void
  onStart: () => void
  /** Sätze einer Übung festlegen (Dropsatz, Supersatz …) */
  onEditSets: (exerciseId: string) => void
  style?: CSSProperties
}

/**
 * Trainingstag als aufklappbare Karte: Dauer-Kachel, Name, Übungen · zuletzt, Muskel-Mix als Segmente und
 * ein klarer Start-Knopf. Antippen klappt die Übungen auf (mit Bildchen, Sätzen, letztem Gewicht; antippen = Sätze festlegen) –
 * gestartet wird nur über den Knopf; Übung hinzufügen, bearbeiten und aus dem Plan nehmen stehen darunter.
 */
export function PlanDayCard({
  plan,
  exById,
  lastDone,
  today,
  note,
  lastWeight,
  open,
  onToggle,
  onEdit,
  onAddExercise,
  onRemove,
  onStart,
  onEditSets,
  style,
}: DayProps) {
  const exs = plan.exercise_ids.map((id) => exById.get(id)).filter((e): e is Exercise => Boolean(e))
  const sets = useSetPlans()
  const setTypesOf = (id: string) => setPlanTypes(sets.planned(plan.id, id) ?? sets.usual(id), 0)
  const supersetOf = (id: string) => !!plannedPartner(sets.plans[plan.id], id, plan.exercise_ids)
  const count = plan.exercise_ids.length
  const minutes = count > 0 ? estimateMinutes(count) : 0
  const parts = splitParts(
    muscleWeights(exs).map((w) => ({ label: w.muscle, value: w.weight })),
    4,
  )
  const meta = [
    count === 0 ? 'Noch keine Übungen' : `${count} ${count === 1 ? 'Übung' : 'Übungen'}`,
    count > 0 && (agoLong(lastDone, today) ?? 'noch nie'),
  ]
    .filter(Boolean)
    .join(' · ')

  return (
    <li className="card anim-rise" style={style}>
      <div className="flex items-center gap-3">
        <button
          type="button"
          className="flex min-w-0 flex-1 items-center gap-3 text-left"
          onClick={onToggle}
          aria-expanded={open}
          aria-label={`${plan.name}: Übungen ${open ? 'zuklappen' : 'zeigen'}`}
        >
          <span
            className="flex h-[52px] w-12 shrink-0 flex-col items-center justify-center rounded-[14px] bg-sand text-cocoa"
            aria-hidden
          >
            <span className="tabular text-[20px] font-bold leading-none tracking-[-0.03em]">{minutes || '–'}</span>
            <span className="mt-1 text-[10px] font-semibold uppercase leading-none tracking-[0.06em] text-cocoa-muted">
              Min
            </span>
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[17px] font-semibold tracking-[-0.01em]">{plan.name}</span>
            <span className="tabular mt-0.5 block truncate text-xs text-cocoa-light">{meta}</span>
            {note && <span className="tabular block truncate text-xs font-semibold text-cocoa">{note}</span>}
          </span>
          <ChevronDown
            size={18}
            className={`shrink-0 text-cocoa-muted transition-transform duration-300 ${open ? 'rotate-180' : ''}`}
          />
        </button>
        {count > 0 && (
          <button
            type="button"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-cocoa text-bg transition active:scale-90"
            onClick={onStart}
            aria-label={`${plan.name} starten`}
          >
            <Play size={16} className="ml-0.5 fill-current" />
          </button>
        )}
      </div>

      {/* Muskel-Mix: kleine Segmente nach Anteil, daneben die Muskeln */}
      {parts.length > 0 && (
        <button
          type="button"
          className="mt-2 flex w-full items-center gap-2.5 pl-[60px] text-left"
          onClick={onToggle}
          tabIndex={-1}
          aria-hidden
        >
          <MuscleSplitBar parts={parts} thin className="w-20 shrink-0" />
          <span className="truncate text-[12px] text-cocoa-muted">
            {parts
              .filter((p) => !p.rest)
              .slice(0, 3)
              .map((p) => p.label)
              .join(' · ')}
          </span>
        </button>
      )}

      <Collapse open={open}>
        {() => (
          <div className="mt-3 border-t border-sand-dark/40 pt-2">
            {exs.length > 0 && (
              <ul className="divide-y divide-sand-dark/40">
                {exs.map((ex, i) => {
                  const w = lastWeight(ex.id)
                  return (
                    <li key={ex.id} className="anim-rise py-0.5" style={{ animationDelay: `${Math.min(i, 8) * 40}ms` }}>
                      <ExerciseThumbRow
                        exercise={ex}
                        name={ex.name}
                        muscle={ex.muscle_group}
                        sub={`${describeSets(setTypesOf(ex.id))} · ${repTargetLabel(ex)}`}
                        right={
                          w != null && (
                            <span className="text-right">
                              <span className="tabular block text-[15px] font-bold leading-tight tracking-[-0.02em]">
                                {kgText(w)}
                                <span className="ml-0.5 text-[11px] font-medium text-cocoa-light">kg</span>
                              </span>
                              <span className="block text-[11px] text-cocoa-muted">zuletzt</span>
                            </span>
                          )
                        }
                        onClick={() => onEditSets(ex.id)}
                      >
                        <span className="flex items-center gap-2">
                          <SetStrip types={setTypesOf(ex.id)} />
                          {supersetOf(ex.id) && (
                            <span className="text-[11px] font-semibold text-cocoa-light">Supersatz</span>
                          )}
                        </span>
                      </ExerciseThumbRow>
                    </li>
                  )
                })}
              </ul>
            )}
            <div className={`flex gap-2 pt-2 ${exs.length > 0 ? 'mt-1 border-t border-sand-dark/40' : ''}`}>
              <button
                type="button"
                className="press flex h-11 flex-1 items-center justify-center gap-1.5 rounded-full bg-sand text-sm font-semibold"
                onClick={onAddExercise}
              >
                <Plus size={16} strokeWidth={2.5} /> Übung
              </button>
              <button
                type="button"
                className="press flex h-11 flex-1 items-center justify-center gap-1.5 rounded-full bg-sand text-sm font-semibold"
                onClick={onEdit}
              >
                <Pencil size={15} /> Bearbeiten
              </button>
              {onRemove && (
                <button
                  type="button"
                  className="press grid h-11 w-11 shrink-0 place-items-center rounded-full bg-sand text-cocoa-light"
                  onClick={onRemove}
                  aria-label={`${plan.name} aus dem Plan nehmen`}
                >
                  <X size={17} />
                </button>
              )}
            </div>
          </div>
        )}
      </Collapse>
    </li>
  )
}

/** Liste aufklappbarer Trainingstage; höchstens einer ist offen. */
export function PlanDayList({
  plans,
  exById,
  today,
  lastWeight,
  noteOf,
  lastDoneOf,
  onEditDay,
  onAddExercise,
  onRemoveDay,
  onStartDay,
  onEditSets,
}: {
  plans: PlanWithExercises[]
  exById: Map<string, Exercise>
  today: string
  lastWeight: (exerciseId: string) => number | null
  noteOf?: (plan: PlanWithExercises) => string | null
  lastDoneOf: (plan: PlanWithExercises) => string | null | undefined
  onEditDay: (plan: PlanWithExercises) => void
  onAddExercise: (plan: PlanWithExercises) => void
  onRemoveDay?: (plan: PlanWithExercises) => void
  onStartDay: (plan: PlanWithExercises) => void
  onEditSets: (plan: PlanWithExercises, exerciseId: string) => void
}) {
  const [openId, setOpenId] = useState<string | null>(null)
  return (
    <ul className="space-y-2">
      {plans.map((plan, i) => (
        <PlanDayCard
          key={plan.id}
          plan={plan}
          exById={exById}
          today={today}
          lastWeight={lastWeight}
          lastDone={lastDoneOf(plan)}
          note={noteOf?.(plan)}
          open={openId === plan.id}
          onToggle={() => setOpenId((id) => (id === plan.id ? null : plan.id))}
          onEdit={() => onEditDay(plan)}
          onAddExercise={() => onAddExercise(plan)}
          onRemove={onRemoveDay && (() => onRemoveDay(plan))}
          onStart={() => onStartDay(plan)}
          onEditSets={(id) => onEditSets(plan, id)}
          style={{ animationDelay: `${120 + Math.min(i, 8) * 50}ms` }}
        />
      ))}
    </ul>
  )
}
