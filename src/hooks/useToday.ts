// Alles, was „Heute“ und die Homescreen-Widgets brauchen, an einer Stelle.
// Ernährungs- und Uhr-Daten werden nur geladen, wenn die Module an sind.

import { useMemo } from 'react'
import { usePrefs } from '../lib/prefs'
import { localDate, shiftDate, trainingDay, actDay } from '../lib/day'
import { sumEntries } from '../lib/nutrition'
import { trainedOn } from '../lib/dayTarget'
import { isPerformed, sessionDates } from '../lib/analytics'
import { weekStreakWithFreezes } from '../lib/streaks'
import { weekDates } from '../lib/home'
import {
  activityLoad,
  baseline,
  capabilities,
  cardioSummary,
  readiness,
  type Capabilities,
  type Readiness,
} from '../lib/health'
import { useFoodEntries, useNutritionSettings } from './useNutrition'
import { useWater } from './useWater'
import { useCycleState } from './useCycle'
import { PHASE_LABEL, readinessEffect, trainingHint } from '../lib/cycle'
import { useAllSets } from './useWorkouts'
import { usePlans } from './usePlans'
import { useStreakState } from './useStreak'
import { useTrainingRhythm, useUserPrefs } from './usePrefsSync'
import { useHealthActivities, useHealthDaily, useHealthSleep } from './useHealth'
import type { HealthActivity, HealthSleep } from '../types'
import { useKcalTarget } from './useKcalTarget'
import { recoveryBalance, typicalSetsPerSession, type RecoveryBalance } from '../lib/recovery'

export interface TodaySummary {
  day: string
  trainingDay: string
  kcalEaten: number
  kcalTarget: number
  proteinEaten: number
  proteinTarget: number
  waterMl: number
  waterTarget: number
  nextWorkout: string | null
  restDay: boolean
  trainedToday: boolean
  streakWeeks: number
  weekDone: number
  weekGoal: number
  readiness: Readiness | null
  /** Erholungs-Regler (erschöpft … ausgeruht) – auch ohne Uhr aus den Sätzen */
  recovery: RecoveryBalance
  /** Was die Uhr überhaupt liefert (null ohne Uhr-Modul) */
  caps: Capabilities | null
  sleep: HealthSleep | null
  steps: number | null
  restingHr: number | null
  hrv: number | null
  lastActivity: HealthActivity | null
  cardioWeek: ReturnType<typeof cardioSummary> | null
  loading: boolean
}

export function useToday(): TodaySummary {
  const { showNutrition, hasWatch } = usePrefs()
  const day = localDate() // Ernährung zählt nach Kalendertag
  const tday = trainingDay()
  const yesterday = shiftDate(day, -1)

  const { data: allSets } = useAllSets()
  const { data: plans } = usePlans()
  const { data: streakState } = useStreakState()
  const rhythm = useTrainingRhythm(tday)
  const { targetOn } = useKcalTarget()
  const sleepNeedMin = useUserPrefs().prefs.sleepGoalMin
  const { data: settings } = useNutritionSettings()
  const { data: entries } = useFoodEntries(day)
  const { data: entriesY } = useFoodEntries(yesterday)
  const { data: water } = useWater(day)
  const { data: waterY } = useWater(yesterday)
  const cycle = useCycleState(day)
  const { data: activities } = useHealthActivities(30)
  const { data: sleepList } = useHealthSleep(30)
  const { data: daily } = useHealthDaily(30)

  return useMemo(() => {
    const dates = sessionDates(allSets ?? [])
    const week = weekDates(tday)
    const totals = sumEntries(entries ?? [])
    const trainedToday = trainedOn(tday, allSets)
    // Laut Rhythmus oder (flexibel) Vorschlag aus dem aktiven Trainingsplan – an Ruhetagen keiner
    const planName = rhythm.pick.rest ? null : ((plans ?? []).find((p) => p.id === rhythm.pick.planId)?.name ?? null)

    // Uhr: letzte Nacht, Schritte heute, Tagesform
    const sleep = hasWatch ? ((sleepList ?? []).find((s) => s.date === day) ?? null) : null
    const today = hasWatch ? ((daily ?? []).find((d) => d.date === day) ?? null) : null
    let ready: Readiness | null = null

    // Erholung: harte Sätze gestern/vorgestern (Trainingstag), übliche Satzzahl der letzten 4 Wochen
    const tYesterday = shiftDate(tday, -1)
    const tBefore = shiftDate(tday, -2)
    const hardOn = (d: string) =>
      (allSets ?? []).filter((s) => s.date === d && s.set_type !== 'warmup' && isPerformed(s)).length
    const since = shiftDate(tday, -28)
    const cardioOn = (d: string) =>
      hasWatch
        ? (activities ?? []).filter((a) => actDay(a.started_at) === d).reduce((s, a) => s + activityLoad(a), 0)
        : null
    const lastNight = hasWatch ? ((sleepList ?? []).find((s) => s.date === day) ?? null) : null
    const recovery = recoveryBalance({
      setsYesterday: hardOn(tYesterday),
      setsDayBefore: hardOn(tBefore),
      typicalSets: typicalSetsPerSession((allSets ?? []).filter((s) => s.date >= since && s.date < tday)),
      cardioYesterday: cardioOn(tYesterday),
      cardioDayBefore: cardioOn(tBefore),
      sleepRatio: lastNight?.asleep_min && sleepNeedMin ? lastNight.asleep_min / sleepNeedMin : null,
    })
    if (hasWatch) {
      // Belastung der letzten zwei Tage: gestern voll, vorgestern halb
      const before = shiftDate(yesterday, -1)
      const loadOn = (d: string) =>
        (activities ?? []).filter((a) => actDay(a.started_at) === d).reduce((s, a) => s + activityLoad(a), 0)
      const setsOn = (d: string) =>
        (allSets ?? []).filter((s) => s.date === d && s.set_type !== 'warmup' && (s.reps ?? 0) > 0).length
      const totY = sumEntries(entriesY ?? [])
      const targetY = targetOn(yesterday)
      const nutritionKnown = showNutrition && (entriesY?.length ?? 0) > 0
      ready = readiness({
        sleepMin: sleep?.asleep_min ?? null,
        sleepNeedMin,
        hrv: today?.hrv_ms ?? null,
        hrvBaseline: baseline(daily ?? [], 'hrv_ms', day),
        restingHr: today?.resting_hr ?? null,
        restingHrBaseline: baseline(daily ?? [], 'resting_hr', day),
        cardioLoad: loadOn(yesterday) + loadOn(before) / 2,
        strengthSets: setsOn(yesterday) + setsOn(before) / 2,
        deepMin: sleep?.deep_min ?? null,
        cycle: cycle
          ? {
              label: `${PHASE_LABEL[cycle.phase]} · Tag ${cycle.day}`,
              effect: readinessEffect(cycle),
              text: trainingHint(cycle),
            }
          : null,
        waterRatioYesterday:
          showNutrition && waterY && settings?.water_target_ml ? waterY.ml / settings.water_target_ml : null,
        kcalBalanceYesterday: nutritionKnown && targetY ? totY.kcal - targetY : null,
        proteinRatioYesterday:
          nutritionKnown && settings?.protein_target ? totY.protein / settings.protein_target : null,
      })
    }

    return {
      day,
      trainingDay: tday,
      kcalEaten: Math.round(totals.kcal),
      kcalTarget: targetOn(day),
      proteinEaten: Math.round(totals.protein),
      proteinTarget: settings?.protein_target ?? 0,
      waterMl: water?.ml ?? 0,
      waterTarget: settings?.water_target_ml ?? 2500,
      nextWorkout: planName,
      restDay: rhythm.today.kind === 'rest',
      trainedToday,
      streakWeeks: weekStreakWithFreezes(dates, streakState?.frozen_weeks ?? []),
      weekDone: dates.filter((d) => week.includes(d)).length,
      weekGoal: rhythm.goal,
      readiness: ready,
      recovery,
      caps: hasWatch ? capabilities(daily ?? [], sleepList ?? [], activities ?? []) : null,
      sleep,
      steps: today?.steps ?? null,
      restingHr: today?.resting_hr ?? null,
      hrv: today?.hrv_ms ?? null,
      lastActivity: hasWatch ? ((activities ?? [])[0] ?? null) : null,
      cardioWeek: hasWatch ? cardioSummary(activities ?? [], week[0], week[6]) : null,
      loading: allSets === undefined,
    }
  }, [
    allSets,
    plans,
    streakState,
    rhythm.pick,
    rhythm.today,
    rhythm.goal,
    targetOn,
    settings,
    entries,
    entriesY,
    water,
    waterY,
    cycle,
    activities,
    sleepList,
    daily,
    hasWatch,
    showNutrition,
    day,
    tday,
    yesterday,
    sleepNeedMin,
  ])
}
