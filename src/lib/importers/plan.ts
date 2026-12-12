// Aus dem gelesenen Import und der Übungs-Zuordnung die Zeilen für die Datenbank bauen – und dabei
// alles weglassen, was schon da ist (erneuter Import derselben Datei legt nichts doppelt an):
// - Training: Tag mit genau diesen Sätzen (Übung, Gewicht, Wdh./Zeit) schon vorhanden → überspringen
// - Ausdauer: gleicher Tag, Sportart und Dauer (±1 min) → überspringen
// - Essen: gleicher Tag, Name und kcal → überspringen
// - Gewicht: Tag hat schon ein Gewicht → überspringen
// Reine Logik – getestet in plan.test.ts.

import { activityKcal } from '../sports'
import { normalize } from '../exerciseLibrary'
import type { Micros } from '../micros'
import type { Meal, SetType } from '../../types'
import type { ImportWorkout, ParsedImport } from './types'

/** Ziel einer fremden Übung nach dem Anlegen fehlender Übungen. */
export type Resolved = { kind: 'exercise'; id: string } | { kind: 'cardio'; sport: string } | { kind: 'skip' }

export interface ExistingData {
  sets: readonly { date: string; exercise_id: string; weight: number; reps: number; duration_s?: number | null }[]
  foods: readonly { date: string; name: string; kcal: number }[]
  weightDates: readonly string[]
  activities: readonly { date: string; sport: string; minutes: number }[]
}

export interface PlanOptions {
  /** Spalte workout_sets.duration_s vorhanden (Migration 0049)? Sonst fallen reine Zeit-Sätze weg. */
  durationColumn: boolean
  /** Körpergewicht für die Kalorien der Ausdauer-Einheiten */
  bodyKg: number
  /** „Strong“ – für die Notiz an Ausdauer-Einheiten */
  sourceLabel: string
}

export interface PlannedSet {
  exercise_id: string
  set_number: number
  reps: number
  weight: number
  set_type: SetType
  to_failure: boolean
  duration_s: number | null
}

export interface PlannedWorkout {
  date: string
  time: string | null
  name: string | null
  notes: string | null
  durationS: number | null
  sets: PlannedSet[]
}

export interface PlannedActivity {
  date: string
  sport: string
  minutes: number
  intensity: 'moderate'
  distance_km: number | null
  kcal: number
  note: string | null
}

export interface PlannedFood {
  date: string
  name: string
  amount_g: number | null
  kcal: number
  protein: number
  carbs: number
  fat: number
  fiber: number
  sugar: number
  sat_fat: number
  salt: number
  barcode: null
  meal: Meal | null
  micros: Micros | null
}

export interface PlannedWeight {
  date: string
  weight_kg: number
}

export interface PlanStats {
  workouts: number
  sets: number
  exercises: number
  activities: number
  foods: number
  weights: number
  dupWorkouts: number
  dupActivities: number
  dupFoods: number
  dupWeights: number
  /** Zeit-/Strecken-Sätze ohne Wdh., die nicht gespeichert werden können */
  skippedTimed: number
  /** Ausdauer ohne Zeitangabe */
  skippedCardio: number
  /** Sätze von Übungen, die „nicht übernehmen“ sind */
  skippedSets: number
}

export interface ImportPlan {
  workouts: PlannedWorkout[]
  activities: PlannedActivity[]
  foods: PlannedFood[]
  weights: PlannedWeight[]
  stats: PlanStats
}

const round2 = (n: number) => Math.round(n * 100) / 100
const setSig = (exerciseId: string, weight: number, reps: number, duration: number | null | undefined) =>
  `${exerciseId}|${Math.round(weight * 100)}|${reps}|${reps > 0 ? 0 : Math.round(duration ?? 0)}`

/** Zähler-Multimenge: „ist noch einer übrig?“ – jeder vorhandene Eintrag passt nur einmal. */
class Bag {
  private m = new Map<string, number>()
  add(k: string) {
    this.m.set(k, (this.m.get(k) ?? 0) + 1)
  }
  count(k: string) {
    return this.m.get(k) ?? 0
  }
  has(k: string) {
    return this.count(k) > 0
  }
  take(k: string): boolean {
    const n = this.m.get(k) ?? 0
    if (n <= 0) return false
    this.m.set(k, n - 1)
    return true
  }
}

export function buildPlan(
  data: Pick<ParsedImport, 'workouts' | 'foods' | 'weights'>,
  resolve: (exercise: string) => Resolved,
  existing: ExistingData,
  o: PlanOptions,
): ImportPlan {
  const stats: PlanStats = {
    workouts: 0,
    sets: 0,
    exercises: 0,
    activities: 0,
    foods: 0,
    weights: 0,
    dupWorkouts: 0,
    dupActivities: 0,
    dupFoods: 0,
    dupWeights: 0,
    skippedTimed: 0,
    skippedCardio: 0,
    skippedSets: 0,
  }

  // ---- vorhandene Sätze je Tag
  const setsByDay = new Map<string, Bag>()
  for (const s of existing.sets) {
    let b = setsByDay.get(s.date)
    if (!b) setsByDay.set(s.date, (b = new Bag()))
    b.add(setSig(s.exercise_id, Number(s.weight) || 0, Number(s.reps) || 0, s.duration_s))
  }
  const acts = new Bag()
  for (const a of existing.activities) acts.add(`${a.date}|${a.sport}|${Math.round(a.minutes)}`)

  const workouts: PlannedWorkout[] = []
  const activities: PlannedActivity[] = []
  const usedExercises = new Set<string>()

  for (const w of data.workouts) {
    const sets = planSets(w, resolve, o, stats)
    if (sets.length) {
      const bag = setsByDay.get(w.date)
      const sigs = sets.map((s) => setSig(s.exercise_id, s.weight, s.reps, s.duration_s))
      if (bag && isSubset(bag, sigs)) {
        for (const k of sigs) bag.take(k)
        stats.dupWorkouts++
      } else {
        workouts.push({ date: w.date, time: w.time, name: w.name, notes: w.notes, durationS: w.durationS, sets })
        stats.workouts++
        stats.sets += sets.length
        for (const s of sets) usedExercises.add(s.exercise_id)
      }
    }
    for (const a of planCardio(w, resolve, o, stats)) {
      const near = [a.minutes, a.minutes - 1, a.minutes + 1]
        .map((m) => `${a.date}|${a.sport}|${m}`)
        .find((k) => acts.has(k))
      if (near) {
        acts.take(near)
        stats.dupActivities++
      } else {
        activities.push(a)
        stats.activities++
      }
    }
  }
  stats.exercises = usedExercises.size

  // ---- Essen
  const foodBag = new Bag()
  const foodSig = (date: string, name: string, kcal: number) => `${date}|${normalize(name)}|${Math.round(kcal)}`
  for (const f of existing.foods) foodBag.add(foodSig(f.date, f.name, Number(f.kcal) || 0))
  const foods: PlannedFood[] = []
  for (const f of data.foods) {
    if (foodBag.take(foodSig(f.date, f.name, f.kcal))) {
      stats.dupFoods++
      continue
    }
    foods.push({
      date: f.date,
      name: f.name,
      amount_g: f.amountG,
      kcal: f.kcal,
      protein: f.protein,
      carbs: f.carbs,
      fat: f.fat,
      fiber: f.fiber,
      sugar: f.sugar,
      sat_fat: f.satFat,
      salt: f.salt,
      barcode: null,
      meal: f.meal,
      micros: f.micros,
    })
  }
  stats.foods = foods.length

  // ---- Gewicht (ein Eintrag je Tag)
  const days = new Set(existing.weightDates)
  const weights: PlannedWeight[] = []
  for (const w of data.weights) {
    if (days.has(w.date)) {
      stats.dupWeights++
      continue
    }
    days.add(w.date)
    weights.push({ date: w.date, weight_kg: round2(w.kg) })
  }
  stats.weights = weights.length

  return { workouts, activities, foods, weights, stats }
}

/** Sind alle Sätze (mit Wiederholungen gezählt) schon vorhanden? */
function isSubset(bag: Bag, sigs: string[]): boolean {
  const need = new Map<string, number>()
  for (const k of sigs) need.set(k, (need.get(k) ?? 0) + 1)
  for (const [k, n] of need) if (bag.count(k) < n) return false
  return true
}

function planSets(w: ImportWorkout, resolve: (e: string) => Resolved, o: PlanOptions, stats: PlanStats): PlannedSet[] {
  const out: PlannedSet[] = []
  const no = new Map<string, number>()
  for (const s of w.sets) {
    const t = resolve(s.exercise)
    if (t.kind === 'skip') {
      stats.skippedSets++
      continue
    }
    if (t.kind !== 'exercise') continue
    const reps = Math.round(s.reps ?? 0)
    let duration: number | null = null
    if (reps <= 0) {
      if ((s.seconds ?? 0) > 0 && o.durationColumn) duration = Math.round(s.seconds!)
      else {
        stats.skippedTimed++
        continue
      }
    }
    const n = (no.get(t.id) ?? 0) + 1
    no.set(t.id, n)
    out.push({
      exercise_id: t.id,
      set_number: n,
      reps: Math.max(0, reps),
      weight: Math.min(99999, round2(s.weightKg ?? 0)),
      set_type: s.type,
      to_failure: s.failure,
      duration_s: duration,
    })
  }
  return out
}

/** Ausdauer je Training und Übung zu einer Einheit zusammenfassen (Zeit und Strecke addiert). */
function planCardio(w: ImportWorkout, resolve: (e: string) => Resolved, o: PlanOptions, stats: PlanStats) {
  const sum = new Map<string, { sport: string; s: number; m: number }>()
  for (const s of w.sets) {
    const t = resolve(s.exercise)
    if (t.kind !== 'cardio') continue
    const cur = sum.get(s.exercise) ?? { sport: t.sport, s: 0, m: 0 }
    cur.s += s.seconds ?? 0
    cur.m += s.meters ?? 0
    sum.set(s.exercise, cur)
  }
  const out: PlannedActivity[] = []
  for (const x of sum.values()) {
    if (x.s < 30) {
      stats.skippedCardio++
      continue
    }
    const minutes = Math.min(1440, Math.max(1, Math.round(x.s / 60)))
    out.push({
      date: w.date,
      sport: x.sport,
      minutes,
      intensity: 'moderate',
      distance_km: x.m > 0 ? Math.min(9999, round2(x.m / 1000)) : null,
      kcal: activityKcal(x.sport, 'moderate', minutes, o.bodyKg),
      note: `Übernommen aus ${o.sourceLabel}`,
    })
  }
  return out
}
