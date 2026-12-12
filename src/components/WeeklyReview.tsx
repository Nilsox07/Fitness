import { useEffect, useRef, useState } from 'react'
import { PremiumSheet } from './ui/PremiumSheet'
import { useAiGate } from '../hooks/usePremium'
import { weeklyReviewText } from '../lib/freeTexts'
import { weekStreakWithFreezes } from '../lib/streaks'
import { useStreakState } from '../hooks/useStreak'
import { useAllSets } from '../hooks/useWorkouts'
import { useExercises } from '../hooks/useExercises'
import { useAllFoodEntries, useNutritionSettings } from '../hooks/useNutrition'
import { useBodyWeights } from '../hooks/useBodyWeight'
import { useHealthActivities, useHealthDaily, useHealthSleep } from '../hooks/useHealth'
import { weeklyReviewData } from '../lib/ai'
import { WeeklyReviewView } from './review/WeeklyReviewView'
import { GOAL_LABEL } from '../lib/nutrition'
import { sessionDates } from '../lib/analytics'
import { useUserPrefs, useWeeklyGoal } from '../hooks/usePrefsSync'
import { MyBuddy } from './buddy/MyBuddy'
import { usePrefs } from '../lib/prefs'
import {
  REVIEW_VERSION,
  getSeenWeekId,
  getStoredReview,
  isoWeekId,
  lastWeekRange,
  markSeen,
  reviewStats,
  storeReview,
  type StoredReview,
  watchForAi,
  weekBodyweight,
} from '../lib/weeklyReview'

/**
 * Erzeugt ab Montag automatisch EIN Gesamt-Wochenfazit (Training, Ernährung, mit Uhr auch Schlaf
 * und Erholung) und zeigt es als Popup. Läuft im Hintergrund, einmal pro Kalenderwoche.
 */
export function WeeklyReview() {
  const gate = useAiGate()
  const { data: streakState } = useStreakState()
  const { data: allSets } = useAllSets()
  const weeklyGoal = useWeeklyGoal()
  const sleepGoalMin = useUserPrefs().prefs.sleepGoalMin
  const { data: exercises } = useExercises()
  const { data: foodEntries } = useAllFoodEntries()
  const { data: settings } = useNutritionSettings()
  const { data: weights, isPending: weightsLoading } = useBodyWeights()
  const { showNutrition, hasWatch } = usePrefs()
  // Uhr: 30 Tage reichen für Woche und Vorwoche (gleicher Cache wie „Heute“)
  const daily = useHealthDaily(30)
  const sleep = useHealthSleep(30)
  const activities = useHealthActivities(30)
  const watchLoading = hasWatch && (daily.isPending || sleep.isPending || activities.isPending)

  const [review, setReview] = useState<StoredReview | null>(null)
  const [open, setOpen] = useState(false)
  const tried = useRef(false)

  // Erst nach der Start-Animation zeigen, damit man das Einfliegen von unten sieht.
  const show = () => window.setTimeout(() => setOpen(true), 1400)

  useEffect(() => {
    if (tried.current) return
    // KI-Status abwarten (undefined = lädt noch); ohne KI oder ohne Plus → festes Fazit aus freeTexts.
    if (!gate.ready || !allSets || (showNutrition && !foodEntries) || weightsLoading || watchLoading) return
    tried.current = true
    const useAi = gate.canUse

    const weekId = isoWeekId()
    const stored = getStoredReview()
    const { start, end, label } = lastWeekRange()

    // Kennzahlen rechnet die App selbst (ohne KI) – Uhr-Werte nur mit Uhr, Essen nur mit Ernährungs-Bereich.
    const byId = new Map((exercises ?? []).map((e) => [e.id, e]))
    const stats = reviewStats({
      start,
      end,
      sets: allSets,
      muscleOf: (id) => byId.get(id)?.muscle_group,
      sessionGoal: weeklyGoal,
      food: showNutrition ? (foodEntries ?? []) : null,
      kcalTarget: settings?.kcal_target ?? null,
      proteinTarget: settings?.protein_target ?? null,
      weights: weights ?? [],
      watch: hasWatch
        ? { daily: daily.data ?? [], sleep: sleep.data ?? [], activities: activities.data ?? [], sleepGoalMin }
        : null,
      streakWeeks: weekStreakWithFreezes(sessionDates(allSets), streakState?.frozen_weeks ?? []),
    })
    const freeData = () => weeklyReviewText({ ...stats, weekId: label, goal: settings?.goal ?? null })

    // Schon für diese Woche im neuen Format erstellt → ggf. nur Popup zeigen.
    // (Altes Fließtext-Fazit dieser Woche wird einmal im neuen Format neu erzeugt;
    // ein festes Fazit wird mit Plus einmal durch das KI-Fazit ersetzt.)
    if (stored && stored.weekId === weekId && stored.data && !(stored.free && useAi)) {
      let r = stored
      // Fazit von vor dem Update: Zahlen (Vorwoche, Uhr) einmal nachrechnen – ohne neue KI-Anfrage.
      if ((stored.stats?.v ?? 1) < REVIEW_VERSION) {
        r = { ...stored, stats, weekLabel: label, weekStart: start, ...(stored.free ? { data: freeData() } : {}) }
        storeReview(r)
      }
      setReview(r)
      if (getSeenWeekId() !== weekId) show()
      return
    }

    // Nur erzeugen, wenn es überhaupt Trainings- oder Essensdaten der Vorwoche gibt.
    const anySets = allSets.some((s) => s.date >= start && s.date <= end)
    if (!anySets && !stats.daysLogged) return

    const finish = (data: StoredReview['data'], free: boolean) => {
      const r: StoredReview = {
        weekId,
        text: '',
        createdAt: new Date().toISOString(),
        data,
        stats,
        weekLabel: label,
        weekStart: start,
        ...(free ? { free: true } : {}),
      }
      storeReview(r)
      setReview(r)
      if (getSeenWeekId() !== weekId) show()
    }

    // Kostenlos (oder KI-Fehler): festes Fazit aus den Kennzahlen.
    if (!useAi) {
      finish(freeData(), true)
      return
    }

    ;(async () => {
      try {
        const data = await weeklyReviewData({
          weekLabel: label,
          goalLabel: settings ? GOAL_LABEL[settings.goal] : 'kein Ziel gesetzt',
          training: {
            sessions: stats.sessions,
            sessionGoal: stats.sessionGoal,
            volumeKg: stats.volumeKg,
            prs: stats.prs,
            topMuscles: stats.topMuscles ?? [],
            prevWeek:
              stats.prevSessions != null ? { sessions: stats.prevSessions, volumeKg: stats.prevVolumeKg ?? 0 } : null,
          },
          // Ernährung ausgeblendet → null (reines Trainingsfazit, keine Essensdaten).
          nutrition: showNutrition
            ? {
                daysLogged: stats.daysLogged ?? 0,
                avgKcal: stats.avgKcal ?? 0,
                avgProtein: stats.avgProtein ?? 0,
                target: settings ? { kcal: settings.kcal_target, protein: settings.protein_target } : null,
              }
            : null,
          bodyweight: weekBodyweight(weights ?? [], start, end),
          weightAvg: stats.weightAvg != null ? { week: stats.weightAvg, prevWeek: stats.weightPrevAvg ?? null } : null,
          // Uhr aus → keine Uhr-Werte an die KI.
          recovery: hasWatch ? watchForAi(stats.watch) : null,
        })
        finish(data, false)
      } catch {
        // KI nicht erreichbar → festes Fazit; beim nächsten Öffnen versucht es die KI erneut.
        finish(freeData(), true)
      }
    })()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    gate.ready,
    gate.canUse,
    allSets,
    foodEntries,
    exercises,
    settings,
    weights,
    weightsLoading,
    showNutrition,
    hasWatch,
    watchLoading,
  ])

  function close() {
    markSeen(isoWeekId())
    setOpen(false)
  }

  if (!open || !review) return null

  // Buddy ist stolz, wenn die Woche das (persönliche) Wochenziel erreicht hat.
  const s = review.stats
  const proud = !!s && s.sessions >= Math.max(1, s.sessionGoal)

  return (
    <PremiumSheet
      title="Dein Wochenfazit"
      subtitle="von deinem Buddy"
      leading={<MyBuddy size={44} mood={proud ? 'proud' : 'happy'} />}
      onClose={close}
      z="z-40"
      bodyClassName="space-y-3"
      footer={
        <button className="btn-primary h-[52px] w-full text-base" onClick={close}>
          Los geht's
        </button>
      }
    >
      <WeeklyReviewView review={review} />
    </PremiumSheet>
  )
}
