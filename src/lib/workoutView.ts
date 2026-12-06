// Ist gerade die Ansicht „Training läuft“ offen? Dann bleibt der untere Rand frei für
// Timer und Satzaktionen (kein schwebender Buddy-Knopf darüber).
import { useEffect, useSyncExternalStore } from 'react'

let active = 0
const subs = new Set<() => void>()
const emit = () => subs.forEach((f) => f())

export function useWorkoutViewActive(): boolean {
  return useSyncExternalStore(
    (f) => {
      subs.add(f)
      return () => subs.delete(f)
    },
    () => active > 0,
  )
}

/** In der Trainingsansicht aufrufen, solange sie sichtbar ist. */
export function useMarkWorkoutView(on: boolean) {
  useEffect(() => {
    if (!on) return
    active++
    emit()
    return () => {
      active--
      emit()
    }
  }, [on])
}
