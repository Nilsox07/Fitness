import { AddTraining } from '../plans/AddTraining'
import { useNavigate } from 'react-router-dom'
import { useMemo, useState } from 'react'
import { useExercises } from '../../hooks/useExercises'
import { usePlans } from '../../hooks/usePlans'
import { useAllSets } from '../../hooks/useWorkouts'
import { useMyProfile } from '../../hooks/useSocial'
import { useStreakState } from '../../hooks/useStreak'
import { lastTrainedPerMuscle, sessionDates } from '../../lib/analytics'
import { weekStreakWithFreezes } from '../../lib/streaks'
import { useTrainingRhythm } from '../../hooks/usePrefsSync'
import { isConfigured, plannedTrainingDates, upcoming } from '../../lib/schedule'
import { lastSessionStats, recoveryLevel, weekDates, type RecoveryLevel } from '../../lib/home'
import { MUSCLE_GROUPS, type MuscleGroup, type PlanWithExercises } from '../../types'
import { HomeHeader } from './HomeHeader'
import { ViewSwitch } from '../ui/ViewSwitch'
import { WeekStrip } from './WeekStrip'
import { NextWorkoutCard } from './NextWorkoutCard'
import { RecoveryCard, type MuscleState } from './RecoveryCard'
import { LastWorkoutCard } from './LastWorkoutCard'
import { useTrainingKcal } from '../../hooks/useTrainingKcal'
import { NutritionRow } from './NutritionRow'
import { ChallengeCard } from './ChallengeCard'
import { RestDayCard } from './RestDayCard'
import { RhythmPrompt } from './RhythmPrompt'
import { CustomizeHome } from './CustomizeHome'
import { useHomeCards } from '../../lib/homeCards'
import { usePrefs } from '../../lib/prefs'
import { Dumbbell, Footprints, Timer, Plus } from 'lucide-react'
import { CardioPlanCard } from '../today/CardioPlanCard'

/** Training-Tab: Plan (Start) und Verlauf (früher Fortschritt). */
export const TRAINING_VIEWS = [
  { id: 'plan', label: 'Plan' },
  { id: 'verlauf', label: 'Verlauf' },
]

const SKIP_MUSCLES = new Set<MuscleGroup>(['Sonstige', 'Ganzkörper'])

/** „morgen", „übermorgen", „am Mittwoch". */
function whenLabel(offset: number, date: string): string {
  if (offset === 1) return 'morgen'
  if (offset === 2) return 'übermorgen'
  return `am ${new Date(date + 'T00:00:00').toLocaleDateString('de-DE', { weekday: 'long' })}`
}

/**
 * Training › Plan (noch kein Training heute): nächstes Training als Hauptkarte,
 * darunter Wochenleiste, optionale Karten und ganz unten der Rhythmus-Hinweis.
 */
export function HomeStart({
  today,
  busy,
  error,
  onStartPlan,
  onStartFree,
}: {
  /** Trainings-Tag (YYYY-MM-DD) */
  today: string
  busy: boolean
  error: Error | null
  onStartPlan: (p: PlanWithExercises) => void
  onStartFree: () => void
}) {
  const [homeCards] = useHomeCards()
  const { showNutrition, hasHybrid } = usePrefs()
  const kcal = useTrainingKcal()
  const { data: allSets } = useAllSets()
  const { data: exercises } = useExercises()
  const { data: plans } = usePlans()
  const { data: profile } = useMyProfile()
  const { data: streakState } = useStreakState()
  const rhythm = useTrainingRhythm(today)
  const navigate = useNavigate()
  const [adding, setAdding] = useState(false)

  const dates = useMemo(() => sessionDates(allSets ?? []), [allSets])
  const trainedDates = useMemo(() => new Set(dates), [dates])
  const streak = weekStreakWithFreezes(dates, streakState?.frozen_weeks ?? [])

  const exById = useMemo(() => new Map((exercises ?? []).map((e) => [e.id, e])), [exercises])

  // Erholung je Muskelgruppe — nur Gruppen, die in den eigenen Übungen vorkommen.
  const muscleStates = useMemo<MuscleState[]>(() => {
    if (!exercises) return []
    const now = new Date(today + 'T12:00:00')
    const last = new Map(lastTrainedPerMuscle(allSets ?? [], exercises, now).map((r) => [r.muscle, r.daysAgo]))
    const own = new Set(exercises.map((e) => e.muscle_group))
    return MUSCLE_GROUPS.filter((m) => own.has(m) && !SKIP_MUSCLES.has(m)).map((m) => {
      const daysAgo = last.get(m) ?? null
      return { muscle: m, daysAgo, level: recoveryLevel(daysAgo) }
    })
  }, [exercises, allSets, today])
  const recovery = useMemo(
    () => new Map<MuscleGroup, RecoveryLevel>(muscleStates.map((s) => [s.muscle, s.level])),
    [muscleStates],
  )

  // Was ist heute dran? Rhythmus oder Vorschlag – nur aus dem aktiven Trainingsplan (zentral in useTrainingRhythm)
  const { lastDone } = rhythm
  const inPlan = useMemo(() => new Set(rhythm.dayIds), [rhythm.dayIds])

  // Trainingsrhythmus: was steht heute an, welche Tage sind diese Woche geplant?
  const planById = useMemo(() => new Map((plans ?? []).map((p) => [p.id, p])), [plans])
  const planned = useMemo(
    () => plannedTrainingDates(rhythm.schedule, rhythm.history, today, weekDates(today)),
    [rhythm.schedule, rhythm.history, today],
  )
  const suggested = rhythm.pick.planId ? (planById.get(rhythm.pick.planId) ?? null) : null
  const isRest = rhythm.pick.rest
  const nextUp = useMemo(() => {
    if (!isRest) return null
    const days = upcoming(rhythm.schedule, rhythm.history, today, 8)
    for (let k = 1; k < days.length; k++) {
      const p = days[k].plan
      if (p.kind === 'train') {
        const plan = planById.get(p.planId)
        if (plan) return { plan, name: plan.name, when: whenLabel(k, days[k].date) }
      }
    }
    return null
  }, [isRest, rhythm.schedule, rhythm.history, today, planById])
  const showPrompt = rhythm.ready && (plans?.length ?? 0) > 0 && !isConfigured(rhythm.schedule)

  const last = useMemo(() => lastSessionStats(allSets ?? [], today), [allSets, today])
  const lastNames = (last?.exerciseIds ?? []).map((id) => exById.get(id)?.name).filter((n): n is string => Boolean(n))

  const dateLabel = new Date(today + 'T00:00:00').toLocaleDateString('de-DE', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  })

  let i = 0
  return (
    <div className="space-y-4">
      <HomeHeader name={profile?.display_name ?? null} dateLabel={dateLabel} streak={streak} />
      <div className="flex items-center justify-between gap-2">
        <ViewSwitch options={TRAINING_VIEWS} />
        <div className="flex items-center gap-2">
          <CustomizeHome area="training" />
          <button
            type="button"
            className="press flex h-11 items-center gap-1.5 rounded-full bg-cocoa pl-3 pr-4 text-sm font-semibold text-bg"
            onClick={() => setAdding(true)}
          >
            <Plus size={17} strokeWidth={2.5} /> Neu
          </button>
        </div>
      </div>
      {/* Reihenfolge: Hauptkarte (nächstes Training) → Woche → Optionales → Rhythmus-Hinweis */}
      {plans === undefined ? (
        <div className="h-72 animate-pulse rounded-3xl bg-sand" aria-hidden />
      ) : isRest && plans.length > 0 ? (
        <RestDayCard
          plans={plans}
          nextUp={nextUp && { name: nextUp.name, when: nextUp.when }}
          highlightId={nextUp?.plan.id ?? suggested?.id ?? null}
          exerciseCount={(p) => p.exercise_ids.filter((id) => exById.has(id)).length}
          lastDone={lastDone}
          today={today}
          busy={busy}
          error={error}
          onStartFree={onStartFree}
          index={++i}
          inPlan={inPlan}
          programName={rhythm.program?.name ?? null}
        />
      ) : (
        <NextWorkoutCard
          plans={plans}
          suggested={suggested}
          fromRhythm={rhythm.pick.fromRhythm}
          chosen={rhythm.pick.chosen}
          inPlan={inPlan}
          programName={rhythm.program?.name ?? null}
          exById={exById}
          recovery={recovery}
          lastDone={lastDone}
          today={today}
          busy={busy}
          error={error}
          onStartPlan={onStartPlan}
          onStartFree={onStartFree}
          index={++i}
          extras={[
            { to: '/exercises', label: 'Übungen', sub: 'Bibliothek', Icon: Dumbbell },
            { to: '/quick', label: 'Home-Workout', sub: 'Ohne Geräte', Icon: Timer },
            ...(hasHybrid ? [{ to: '/hybrid', label: 'Hybrid', sub: 'Laufen + Stationen', Icon: Footprints }] : []),
          ]}
        />
      )}
      <WeekStrip today={today} trainedDates={trainedDates} goal={rhythm.goal} planned={planned} index={++i} />
      <CardioPlanCard />
      {homeCards.recovery && <RecoveryCard items={muscleStates} index={++i} />}
      {homeCards.lastWorkout && last && (
        <LastWorkoutCard stats={last} today={today} names={lastNames} index={++i} kcal={kcal.strengthOn(last.date)} />
      )}
      {homeCards.nutrition && showNutrition && <NutritionRow allSets={allSets} index={++i} />}
      {homeCards.challenge && <ChallengeCard index={++i} />}
      {showPrompt && <RhythmPrompt index={++i} />}
      {adding && <AddTraining onDone={() => navigate('/plans')} onClose={() => setAdding(false)} />}
    </div>
  )
}
