// Läuft gerade ein Training? Steuert, ob die App beim Öffnen im Fitness-
// oder im Ernährungsbereich startet. Ein Training gilt als laufend, wenn es
// heute gestartet/bespielt und nicht beendet wurde und die letzte Aktivität
// höchstens 3 Stunden her ist.
import { trainingDay } from './day'
import { track } from './track'

const KEY = 'workout_active'
const MAX_IDLE_MS = 3 * 60 * 60 * 1000

/** Training gestartet oder Satz erledigt → als laufend merken. */
export function touchWorkout(date = trainingDay()): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ date, at: Date.now() }))
  } catch {
    /* ignore */
  }
}

/** Training beendet. */
export function endWorkout(): void {
  track('workout_finished')
  try {
    localStorage.removeItem(KEY)
  } catch {
    /* ignore */
  }
}

export function isWorkoutRunning(now = Date.now(), today = trainingDay()): boolean {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) || 'null') as { date: string; at: number } | null
    return !!p && p.date === today && now - p.at < MAX_IDLE_MS
  } catch {
    return false
  }
}

// ---- Beendet / fortsetzen -------------------------------------------------
// „Beenden“ schließt das Training wirklich ab: Die Trainingsseite zeigt danach „Training beendet“
// statt weiterzulaufen. Fortsetzen hebt das auf. Gemerkt auf dem Gerät und (ab Migration 0050)
// zusätzlich in workouts.finished_at.

const DONE_KEY = 'workout_finished_ids'

function readDone(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(DONE_KEY) || '[]')
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []
  } catch {
    return []
  }
}

/** Training als beendet merken (die letzten 60 reichen). */
export function markWorkoutFinished(workoutId: string): void {
  try {
    const list = readDone().filter((x) => x !== workoutId)
    localStorage.setItem(DONE_KEY, JSON.stringify([...list, workoutId].slice(-60)))
  } catch {
    /* ignore */
  }
  // endWorkout() ruft der Aufrufer selbst (sonst doppelt gezählt)
}

/** Beendetes Training wieder aufnehmen. */
export function resumeWorkout(workoutId: string): void {
  try {
    localStorage.setItem(DONE_KEY, JSON.stringify(readDone().filter((x) => x !== workoutId)))
  } catch {
    /* ignore */
  }
  touchWorkout()
}

/** Ist das Training beendet? (Datenbank-Feld oder Gerät) */
export function isWorkoutFinished(w: { id: string; finished_at?: string | null } | null | undefined): boolean {
  if (!w) return false
  if (w.finished_at) return true
  return readDone().includes(w.id)
}
