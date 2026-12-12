import { useCallback, useEffect, useMemo, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useAllSets } from '../../hooks/useWorkouts'
import { useUserPrefs, useWeeklyGoal } from '../../hooks/usePrefsSync'
import { sessionDates, isoWeekKey } from '../../lib/analytics'
import { sessionsInWeek } from '../../lib/home'
import { trainingDay } from '../../lib/day'
import {
  BUDDY_MOMENT_EVENT,
  BuddyMoment,
  hasSeenBuddyMoment,
  markBuddyMomentSeen,
  showBuddyMoment,
  type BuddyMomentEventDetail,
  type BuddyMomentOptions,
} from './BuddyMoment'
import { BuddyLevelUp } from './BuddyLevelUp'
import { count } from '../../lib/plural'

let seq = 0

/**
 * Einmal in `App.tsx` mounten: zeigt Buddy-Momente nacheinander an
 * und beobachtet die automatischen Meilensteine (Wochenziel, Level-up).
 */
export function BuddyMomentHost() {
  const [queue, setQueue] = useState<{ id: number; moment: BuddyMomentOptions }[]>([])

  useEffect(() => {
    const onMoment = (e: Event) => {
      const detail = (e as CustomEvent<BuddyMomentEventDetail>).detail
      const m = detail?.moment
      if (!m || !m.title) return
      if (m.key) {
        if (hasSeenBuddyMoment(m.key)) return
        markBuddyMomentSeen(m.key)
      }
      detail.accepted = true
      seq += 1
      const id = seq
      setQueue((q) => [...q, { id, moment: m }])
    }
    window.addEventListener(BUDDY_MOMENT_EVENT, onMoment)
    return () => window.removeEventListener(BUDDY_MOMENT_EVENT, onMoment)
  }, [])

  const next = useCallback(() => setQueue((q) => q.slice(1)), [])
  const current = queue[0]

  return (
    <>
      <BuddyMilestones />
      {/* key → jeder Moment bekommt frische Timer/Konfetti */}
      {current && <BuddyMoment key={current.id} moment={current.moment} onClose={next} />}
    </>
  )
}

/**
 * Automatische Meilensteine. Während eines laufenden Trainings (Startseite mit heutigem
 * Training bzw. Schnell-Workout) bleibt es still — gefeiert wird danach.
 */
function BuddyMilestones() {
  const { pathname } = useLocation()
  const { data: allSets } = useAllSets()
  const { isLoading: prefsLoading } = useUserPrefs()
  const goal = useWeeklyGoal()
  const today = trainingDay()

  const dates = useMemo(() => (allSets ? sessionDates(allSets) : null), [allSets])
  const trainedToday = Boolean(dates?.includes(today))
  const quiet = (pathname === '/' && trainedToday) || pathname.startsWith('/quick')

  // (a) Wochenziel erreicht
  const weekly = dates ? sessionsInWeek(dates, today) : 0
  useEffect(() => {
    if (quiet || !dates || prefsLoading || goal <= 0 || weekly < goal) return
    showBuddyMoment({
      key: `goal-${isoWeekKey(today)}`,
      mood: 'proud',
      title: 'Wochenziel geschafft!',
      subtitle:
        weekly > goal
          ? `${count(weekly, 'Training', 'Trainings')} diese Woche – alles Weitere ist Bonus.`
          : `${goal} von ${goal} Trainings – ich bin so stolz auf dich!`,
      chips: [
        { value: String(weekly), label: weekly === 1 ? 'Training' : 'Trainings' },
        { value: String(dates.length), label: 'Gesamt' },
      ],
    })
  }, [quiet, dates, prefsLoading, goal, weekly, today])

  // (c) Level-up (eigene Merk-Logik in useBuddyLevelUp)
  return quiet ? null : <BuddyLevelUp />
}
