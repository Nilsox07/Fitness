import { useMemo } from 'react'
import { usePlans } from './usePlans'
import { useExercises } from './useExercises'
import { useAllSets } from './useWorkouts'
import { useTrainingRhythm } from './usePrefsSync'
import { weekDates } from '../lib/home'
import { sessionDates } from '../lib/analytics'
import { plannedTrainingDates } from '../lib/schedule'
import type { Exercise, PlanWithExercises } from '../types'

/** Was heute im Training ansteht (Rhythmus oder Vorschlag aus dem aktiven Plan) – für „Heute“ und den Training-Tab. */
export function useTodayPlan(today: string): {
  plan: PlanWithExercises | null
  exercises: Exercise[]
  fromRhythm: boolean
  /** Heute selbst gewählt („Anderer Tag“) statt Vorschlag */
  chosen: boolean
  isRest: boolean
  trainedToday: boolean
  /** Mo–So dieser Woche: trainiert / geplant */
  week: { date: string; trained: boolean; planned: boolean }[]
  lastDone: Map<string, string | null>
  /** Name des aktiven Trainingsplans (klein mit anzeigen) */
  programName: string | null
  /** Trainingstage des aktiven Plans (für „Anderer Trainingstag“) */
  inPlan: Set<string>
  loading: boolean
} {
  const { data: plans } = usePlans()
  const { data: allSets } = useAllSets()
  const { data: exercises } = useExercises()
  const { pick, schedule, history, lastDone, program, dayIds } = useTrainingRhythm(today)

  return useMemo(() => {
    const list = plans ?? []
    const sets = allSets ?? []
    const plan = list.find((p) => p.id === pick.planId) ?? null
    const exById = new Map((exercises ?? []).map((e) => [e.id, e]))
    const dates = new Set(sessionDates(sets))
    const days = weekDates(today)
    const planned = plannedTrainingDates(schedule, history, today, days)
    return {
      plan,
      exercises: plan ? plan.exercise_ids.map((id) => exById.get(id)).filter((e): e is Exercise => !!e) : [],
      fromRhythm: pick.fromRhythm,
      chosen: pick.chosen,
      isRest: pick.rest,
      trainedToday: dates.has(today),
      week: days.map((d) => ({ date: d, trained: dates.has(d), planned: planned.has(d) })),
      lastDone,
      programName: program?.name ?? null,
      inPlan: new Set(dayIds),
      loading: plans === undefined,
    }
  }, [plans, allSets, exercises, pick, schedule, history, lastDone, program, dayIds, today])
}
