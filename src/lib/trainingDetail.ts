// Reine Helfer für die Detailansicht eines Trainings (Verlauf) und die Trainingstage (Pläne):
// Satz-Zusammenfassung, Rekord-Sätze, Muskel-Verteilung, Ziel-Wiederholungen, letztes Gewicht.

import { isPerformed, isTimedSet, onlyWorking, setBest1RM } from './analytics'
import type { Exercise, MuscleGroup, SetWithDate, WorkoutSet } from '../types'

type SetLike = Pick<WorkoutSet, 'reps' | 'weight' | 'reps_right' | 'weight_right' | 'set_type' | 'duration_s'>

/** Zahl kurz auf Deutsch: 82.5 → „82,5“. */
export const kgText = (n: number) => n.toLocaleString('de-DE', { maximumFractionDigits: 2 })

const range = (a: number, b: number, fmt: (n: number) => string = String) => (a === b ? fmt(a) : `${fmt(a)}–${fmt(b)}`)

/** Ein Satz als Kachel-Text: „80 × 8“, „12 Wdh.“ (ohne Gewicht), „45 s“, „L 20 × 10 · R 20 × 9“. */
export function setLabel(s: SetLike): string {
  if (isTimedSet(s)) return `${s.duration_s} s`
  const one = (w: number, r: number) => (w > 0 ? `${kgText(w)} × ${r}` : `${r} Wdh.`)
  if (s.reps_right != null) return `L ${one(s.weight, s.reps)} · R ${one(s.weight_right ?? s.weight, s.reps_right)}`
  return one(s.weight, s.reps)
}

/**
 * Arbeitssätze kompakt: „3 × 8 · 80 kg“, „3 × 6–8 · 80 kg“, „3 × 8 · 80–90 kg“, „3 × 12“ (ohne Gewicht),
 * „3 × 45 s“ (Zeit-Sätze). Aufwärm- und Dropsätze zählen nicht mit; ohne Arbeitssatz `null`.
 */
export function setSummary(sets: SetLike[]): string | null {
  const work = sets.filter((s) => s.set_type === 'working' && isPerformed(s))
  if (work.length === 0) return null
  const n = work.length
  if (work.every(isTimedSet)) {
    const d = work.map((s) => s.duration_s ?? 0)
    return `${n} × ${range(Math.min(...d), Math.max(...d))} s`
  }
  const lifted = work.filter((s) => !isTimedSet(s))
  const reps = lifted.flatMap((s) => (s.reps_right != null ? [s.reps, s.reps_right] : [s.reps])).filter((r) => r > 0)
  const weights = lifted.map((s) => Math.max(s.weight, s.weight_right ?? 0))
  const lo = Math.min(...weights)
  const hi = Math.max(...weights)
  const head = `${n} × ${reps.length ? range(Math.min(...reps), Math.max(...reps)) : '–'}`
  if (hi <= 0) return head
  return `${head} · ${lo > 0 ? range(lo, hi, kgText) : `bis ${kgText(hi)}`} kg`
}

/** Übungen eines Trainings in der Reihenfolge, in der sie dran waren; Sätze nach Nummer sortiert. */
export function exerciseGroups<T extends Pick<WorkoutSet, 'exercise_id' | 'set_number' | 'created_at'>>(
  sets: T[],
): { exerciseId: string; sets: T[] }[] {
  const by = new Map<string, { exerciseId: string; sets: T[]; first: string; idx: number }>()
  sets.forEach((s, idx) => {
    const g = by.get(s.exercise_id)
    if (!g) by.set(s.exercise_id, { exerciseId: s.exercise_id, sets: [s], first: s.created_at ?? '', idx })
    else {
      g.sets.push(s)
      if ((s.created_at ?? '') < g.first) g.first = s.created_at ?? ''
    }
  })
  return [...by.values()]
    .sort((a, b) => a.first.localeCompare(b.first) || a.idx - b.idx)
    .map(({ exerciseId, sets: list }) => ({
      exerciseId,
      sets: [...list].sort((a, b) => a.set_number - b.set_number),
    }))
}

/**
 * Rekord-Sätze: je Training und Übung der beste Satz (geschätztes 1RM), wenn er den Bestwert aller
 * früheren Tage übertrifft – dieselbe Regel wie die Rekord-Zahl im Verlauf (`workoutMetas`).
 */
export function recordSetIds(allSets: SetWithDate[]): Set<string> {
  const byDate = new Map<string, SetWithDate[]>()
  for (const s of onlyWorking(allSets)) {
    const list = byDate.get(s.date)
    if (list) list.push(s)
    else byDate.set(s.date, [s])
  }
  const out = new Set<string>()
  const best = new Map<string, number>()
  for (const date of [...byDate.keys()].sort()) {
    const top = new Map<string, { id: string; exId: string; v: number }>()
    for (const s of byDate.get(date)!) {
      const k = `${s.workout_id}|${s.exercise_id}`
      const v = setBest1RM(s)
      const cur = top.get(k)
      if (!cur || v > cur.v) top.set(k, { id: s.id, exId: s.exercise_id, v })
    }
    for (const { id, exId, v } of top.values()) {
      const prior = best.get(exId) ?? 0
      if (prior > 0 && v > prior + 0.01) out.add(id)
    }
    for (const { exId, v } of top.values()) best.set(exId, Math.max(best.get(exId) ?? 0, v))
  }
  return out
}

/** Ausgeführte Arbeits- und Dropsätze je Hauptmuskel, absteigend (ohne Aufwärmsätze). */
export function setsPerMuscle(
  sets: (SetLike & Pick<WorkoutSet, 'exercise_id'>)[],
  muscleOf: (exerciseId: string) => MuscleGroup | null | undefined,
): { label: MuscleGroup; value: number }[] {
  const by = new Map<MuscleGroup, number>()
  for (const s of sets) {
    if (s.set_type === 'warmup' || !isPerformed(s)) continue
    const m = muscleOf(s.exercise_id)
    if (m) by.set(m, (by.get(m) ?? 0) + 1)
  }
  return [...by.entries()].sort((a, b) => b[1] - a[1]).map(([label, value]) => ({ label, value }))
}

export interface SplitPart {
  label: string
  value: number
  /** Anteil 0–1 */
  share: number
  /** Sammelposten „Weitere“ */
  rest?: boolean
}

/**
 * Anteile für einen Muskel-Balken: absteigend, höchstens `max` Teile – mehr werden zu „Weitere“ zusammengefasst.
 * Teile ohne Wert fallen weg.
 */
export function splitParts(items: { label: string; value: number }[], max = 4): SplitPart[] {
  const list = items.filter((i) => i.value > 0).sort((a, b) => b.value - a.value)
  const total = list.reduce((s, i) => s + i.value, 0)
  if (total <= 0) return []
  const keep = list.length > max ? list.slice(0, max - 1) : list
  const parts: SplitPart[] = keep.map((i) => ({ label: i.label, value: i.value, share: i.value / total }))
  if (list.length > max) {
    const v = list.slice(max - 1).reduce((s, i) => s + i.value, 0)
    parts.push({ label: 'Weitere', value: v, share: v / total, rest: true })
  }
  return parts
}

/** Ziel-Wiederholungen einer Übung: „6–10 Wdh.“ bzw. „8 Wdh.“ (ohne sinnvolle Angabe `null`). */
export function repTargetLabel(ex: Pick<Exercise, 'target_rep_min' | 'target_rep_max'>): string | null {
  const a = ex.target_rep_min
  const b = Math.max(ex.target_rep_max, a)
  if (!(a > 0)) return null
  return `${range(a, b)} Wdh.`
}

/** Höchstes Arbeitsgewicht im letzten Training einer Übung (ohne Gewicht bzw. nie trainiert: `null`). */
export function lastTopWeight(sets: SetWithDate[]): { weight: number; date: string } | null {
  const work = onlyWorking(sets)
  if (work.length === 0) return null
  const date = work.reduce((d, s) => (s.date > d ? s.date : d), '')
  const weight = Math.max(...work.filter((s) => s.date === date).map((s) => Math.max(s.weight, s.weight_right ?? 0)))
  return weight > 0 ? { weight, date } : null
}

/** Uhrzeit des ersten und letzten ausgeführten Satzes („18:02“–„18:54“), wenn sie plausibel auseinanderliegen. */
export function sessionClock(
  sets: (Pick<WorkoutSet, 'created_at'> & SetLike)[],
  fmt: (d: Date) => string = (d) => d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }),
): { from: string; to: string } | null {
  const t = sets
    .filter(isPerformed)
    .map((s) => Date.parse(s.created_at))
    .filter(Number.isFinite)
  if (t.length < 2) return null
  const a = Math.min(...t)
  const b = Math.max(...t)
  const min = (b - a) / 60000
  if (min < 10 || min > 240) return null
  return { from: fmt(new Date(a)), to: fmt(new Date(b)) }
}
