// Bilanz eines Trainings für den Abschluss („Training beenden“, „Training beendet“):
// Kennzahlen je Übung, die große Zahl der Hauptkarte und Anteile für die Formen.
import type { WorkoutSet } from '../types'
import { setVolume } from './analytics'

export interface ExerciseSummary {
  id: string
  /** Arbeitssätze (ohne Aufwärmen) */
  sets: number
  /** Volumen aller erledigten Sätze dieser Übung (kg) */
  volume: number
  /** Bester Arbeitssatz (Gewicht × Wdh.) */
  top?: WorkoutSet
}

/** Erledigte Sätze je Übung, in der Reihenfolge, in der trainiert wurde. */
export function exerciseSummary(done: WorkoutSet[]): ExerciseSummary[] {
  const map = new Map<string, ExerciseSummary>()
  for (const s of done) {
    let e = map.get(s.exercise_id)
    if (!e) {
      e = { id: s.exercise_id, sets: 0, volume: 0 }
      map.set(s.exercise_id, e)
    }
    e.volume += setVolume(s)
    if (s.set_type === 'warmup') continue
    e.sets++
    const score = (x: WorkoutSet) => x.weight * (x.reps || 1)
    if (!e.top || score(s) > score(e.top)) e.top = s
  }
  return [...map.values()]
}

/** Volumen für die große Zahl: ab 1.000 kg in Tonnen (eine Nachkommastelle), sonst kg. */
export function volumeDisplay(kg: number): { value: string; unit: 't' | 'kg' } {
  const v = Number.isFinite(kg) ? Math.max(0, kg) : 0
  if (v >= 1000) return { value: (v / 1000).toLocaleString('de-DE', { maximumFractionDigits: 1 }), unit: 't' }
  return { value: Math.round(v).toLocaleString('de-DE'), unit: 'kg' }
}

/** Dauer nur anzeigen, wenn sie plausibel ist (sonst null). */
export function plausibleMinutes(minutes: number | null | undefined, max = 600): number | null {
  return minutes != null && Number.isFinite(minutes) && minutes > 0 && minutes < max ? Math.round(minutes) : null
}

/**
 * Die eine große Zahl der Hauptkarte: Volumen, bei reinem Körpergewicht-/Zeittraining die Dauer,
 * sonst die Zahl der Sätze.
 */
export function summaryHeadline({
  volumeKg,
  minutes,
  sets,
}: {
  volumeKg: number
  minutes: number | null
  sets: number
}): { label: string; value: string; unit?: string } {
  if (volumeKg > 0) {
    const v = volumeDisplay(volumeKg)
    return { label: 'Volumen', value: v.value, unit: v.unit }
  }
  if (minutes != null) return { label: 'Dauer', value: String(minutes), unit: 'Min' }
  return { label: 'Sätze', value: String(sets) }
}

/** Anteile 0…1 am größten Wert (für Säulen/Balken), höchstens `max` Einträge in Reihenfolge. */
export function shares(values: number[], max = 8): number[] {
  const list = values.slice(0, max).map((v) => (Number.isFinite(v) ? Math.max(0, v) : 0))
  const top = Math.max(0, ...list)
  return top > 0 ? list.map((v) => v / top) : list.map(() => 0)
}
