import { useMemo } from 'react'
import { usePlans } from './usePlans'
import { useExercises } from './useExercises'
import { useAllSets, useWorkouts } from './useWorkouts'
import { useTrainingRhythm } from './usePrefsSync'
import { getPlanQueue } from '../lib/workoutSession'
import { lastDoneByPlan, suggestNextPlan, weekDates } from '../lib/home'
import { sessionDates } from '../lib/analytics'
import { plannedTrainingDates } from '../lib/schedule'
import type { Exercise, PlanWithExercises } from '../types'

/** Was heute im Training ansteht (Rhythmus oder Vorschlag) – für „Heute“ und den Training-Tab. */
export function useTodayPlan(today: string): {
  plan: PlanWithExercises | null
  exercises: Exercise[]
  fromRhythm: boolean
  isRest: boolean
  trainedToday: boolean
  /** Mo–So dieser Woche: trainiert / geplant */
  week: { date: string; trained: boolean; planned: boolean }[]
  lastDone: Map<string, string | null>
  loading: boolean
} {
  const { data: plans } = usePlans()
  const { data: workouts } = useWorkouts()
  const { data: allSets } = useAllSets()
  const { data: exercises } = useExercises()
  const rhythm = useTrainingRhythm(today)

  return useMemo(() => {
    const list = plans ?? []
    const sets = allSets ?? []
    const queueDates = new Map<string, string>()
    for (const w of workouts ?? []) {
      if (w.date >= today) continue
      const q = getPlanQueue(w.id)
      if (q && (queueDates.get(q.planId) ?? '') < w.date) queueDates.set(q.planId, w.date)
    }
    const suggested = suggestNextPlan(list, sets, queueDates)
    const rhythmPlan =
      rhythm.today.kind === 'train'
        ? (list.find((p) => p.id === (rhythm.today as { planId: string }).planId) ?? null)
        : null
    const plan = rhythmPlan ?? suggested ?? null
    const exById = new Map((exercises ?? []).map((e) => [e.id, e]))
    const dates = new Set(sessionDates(sets))
    const days = weekDates(today)
    const planned = plannedTrainingDates(rhythm.schedule, rhythm.history, today, days)
    return {
      plan,
      exercises: plan ? plan.exercise_ids.map((id) => exById.get(id)).filter((e): e is Exercise => !!e) : [],
      fromRhythm: !!rhythmPlan,
      isRest: rhythm.today.kind === 'rest',
      trainedToday: dates.has(today),
      week: days.map((d) => ({ date: d, trained: dates.has(d), planned: planned.has(d) })),
      lastDone: lastDoneByPlan(list, sets, queueDates),
      loading: plans === undefined,
    }
  }, [plans, workouts, allSets, exercises, rhythm.today, rhythm.schedule, rhythm.history, today])
}
