// Wann und wie lief eine Übung zuletzt? Für jede Übungsauswahl („vor 12 Tagen · 60 kg × 10“ / „Noch nie gemacht“).
// Reine Logik – getestet in exerciseHistory.test.ts.

import { isPerformed } from './analytics'
import type { SetWithDate } from '../types'

export interface LastTime {
  date: string
  weight: number
  reps: number
  /** Sekunden bei Zeit-Übungen */
  seconds: number
}

/** Letztes Mal je Übung: bester Arbeitssatz des letzten Tages (höchstes Gewicht, dann Wdh.). */
export function lastTimes(sets: readonly SetWithDate[]): Map<string, LastTime> {
  const out = new Map<string, LastTime>()
  for (const s of sets) {
    if (!isPerformed(s) || s.set_type === 'warmup') continue
    const weight = Math.max(s.weight, s.weight_right ?? 0)
    const reps = Math.max(s.reps, s.reps_right ?? 0)
    const cur = out.get(s.exercise_id)
    if (
      cur &&
      (cur.date > s.date ||
        (cur.date === s.date && (cur.weight > weight || (cur.weight === weight && cur.reps >= reps))))
    )
      continue
    out.set(s.exercise_id, { date: s.date, weight, reps, seconds: s.duration_s ?? 0 })
  }
  return out
}

/** „60 kg × 10“, ohne Gewicht „10 Wdh.“, auf Zeit „45 s“. */
export function lastSetText(l: LastTime): string {
  if (l.weight > 0) return `${l.weight.toLocaleString('de-DE', { maximumFractionDigits: 2 })} kg × ${l.reps}`
  return l.reps > 0 ? `${l.reps} Wdh.` : `${l.seconds} s`
}

/** Gemachte zuerst (zuletzt oben), dann alle anderen nach Name. */
export function splitByHistory<T extends { id: string; name: string }>(
  list: readonly T[],
  last: ReadonlyMap<string, LastTime>,
): { done: T[]; fresh: T[] } {
  const byName = (a: T, b: T) => a.name.localeCompare(b.name, 'de')
  return {
    done: list
      .filter((e) => last.has(e.id))
      .sort((a, b) => last.get(b.id)!.date.localeCompare(last.get(a.id)!.date) || byName(a, b)),
    fresh: list.filter((e) => !last.has(e.id)).sort(byName),
  }
}
