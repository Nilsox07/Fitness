import { useMemo } from 'react'
import { useAllSets } from './useWorkouts'
import { lastSetText, lastTimes, type LastTime } from '../lib/exerciseHistory'
import { trainingDay } from '../lib/day'
import { agoLong } from '../components/exercises/muscle'

/** Wann lief welche Übung zuletzt? `line` = eine Zeile für jede Übungsauswahl. */
export function useLastTimes() {
  const { data: allSets } = useAllSets()
  const last = useMemo<Map<string, LastTime>>(() => lastTimes(allSets ?? []), [allSets])
  const today = trainingDay()
  const line = (id: string) => {
    const l = last.get(id)
    return l ? `${agoLong(l.date, today)} · ${lastSetText(l)}` : 'Noch nie gemacht'
  }
  return { last, line }
}
