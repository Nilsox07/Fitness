import { useAddPlanExercise, useRemovePlanExercise, useReorderPlanExercises } from './usePlans'
import { useSetPlans } from './useSetPlans'
import type { Swap } from '../lib/swap'
import type { PlanWithExercises } from '../types'

/** Übungen eines Trainings auf einen neuen Stand bringen; beim Tausch wandert die Satz-Vorgabe mit. */
export function usePlanContent() {
  const add = useAddPlanExercise()
  const remove = useRemovePlanExercise()
  const reorder = useReorderPlanExercises()
  const sets = useSetPlans()

  async function apply(plan: PlanWithExercises, next: readonly string[], swapped: readonly Swap[] = []) {
    const have = new Set(plan.exercise_ids)
    const want = new Set(next)
    // erst dazu, dann weg: bricht etwas ab, fehlt nie eine Übung
    for (const [position, exercise_id] of next.entries())
      if (!have.has(exercise_id)) await add.mutateAsync({ plan_id: plan.id, exercise_id, position })
    for (const [from, to] of swapped) {
      const planned = sets.planned(plan.id, from)
      if (planned) await sets.set(plan.id, to, { ...planned, superset: null })
    }
    for (const exercise_id of plan.exercise_ids)
      if (!want.has(exercise_id)) await remove.mutateAsync({ plan_id: plan.id, exercise_id })
    await reorder.mutateAsync({ plan_id: plan.id, exercise_ids: [...next] })
  }
  const swap = (plan: PlanWithExercises, from: string, to: string) =>
    apply(
      plan,
      plan.exercise_ids.includes(to)
        ? plan.exercise_ids.filter((id) => id !== from)
        : plan.exercise_ids.map((id) => (id === from ? to : id)),
      [[from, to]],
    )
  return { apply, swap }
}
