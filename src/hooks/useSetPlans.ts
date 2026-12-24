// Satz-Vorgaben je Übung im Trainingstag lesen und speichern (siehe src/lib/setPlan.ts).

import { useCallback, useMemo } from 'react'
import { useAllSets } from './useWorkouts'
import { useUserPrefs } from './usePrefsSync'
import { isPerformed } from '../lib/analytics'
import { planSetTypes, recentSessionTypes } from '../lib/setScheme'
import { setPlanFrom, withSetPlan, type SetPlan } from '../lib/setPlan'
import type { SetWithDate } from '../types'

export function useSetPlans() {
  const { prefs, save } = useUserPrefs()
  const { data: allSets } = useAllSets()
  const byExercise = useMemo(() => {
    const m = new Map<string, SetWithDate[]>()
    for (const s of allSets ?? []) {
      if (!isPerformed(s)) continue
      const l = m.get(s.exercise_id)
      if (l) l.push(s)
      else m.set(s.exercise_id, [s])
    }
    return m
  }, [allSets])

  /** Ohne Vorgabe: so viele Sätze, wie das Training heute anlegen würde. */
  const usual = useCallback(
    (exId: string): SetPlan =>
      setPlanFrom(
        planSetTypes({
          scheme: prefs.setScheme,
          last: [],
          sessions: recentSessionTypes(byExercise.get(exId) ?? []),
          muscleWarm: true,
        }),
      ),
    [prefs.setScheme, byExercise],
  )

  const planned = (dayId: string, exId: string): SetPlan | null => prefs.setPlans[dayId]?.[exId] ?? null

  return {
    plans: prefs.setPlans,
    usual,
    planned,
    set: (dayId: string, exId: string, plan: SetPlan | null) =>
      save((cur) => ({
        setPlans: withSetPlan(cur.setPlans, dayId, exId, plan, plan?.superset ? usual(plan.superset) : undefined),
      })),
  }
}
