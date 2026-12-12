// Gemeinsames Datenmodell aller Importe: Jede Quelle (Strong, Hevy, FitNotes, MyFitnessPal, Cronometer,
// Waagen-Apps, eigene CSV) wird erst in dieses neutrale Format gelesen, dann zugeordnet und gespeichert.

import type { Micros } from '../micros'
import type { Meal, MuscleGroup, SetType } from '../../types'
import type { WeightUnit } from './csv'

export type SourceId = 'strong' | 'hevy' | 'fitnotes' | 'mfp' | 'cronometer' | 'weight' | 'generic'

export interface ImportSet {
  /** Übungsname wie in der fremden App */
  exercise: string
  type: SetType
  failure: boolean
  weightKg: number | null
  reps: number | null
  seconds: number | null
  meters: number | null
}

export interface ImportWorkout {
  /** Trainings-Tag YYYY-MM-DD */
  date: string
  /** Start (lokal, HH:MM:SS) */
  time: string | null
  name: string | null
  notes: string | null
  durationS: number | null
  sets: ImportSet[]
}

export interface ImportWeight {
  date: string
  time: string | null
  kg: number
}

export interface ImportFood {
  date: string
  meal: Meal | null
  name: string
  amountG: number | null
  kcal: number
  protein: number
  carbs: number
  fat: number
  fiber: number
  sugar: number
  satFat: number
  /** Salz in g */
  salt: number
  micros: Micros | null
}

/** Zusatzwissen zu einer Übung aus der Datei (FitNotes-Kategorie). */
export interface ExerciseHint {
  muscle?: MuscleGroup | null
  cardio?: boolean
}

export interface ParsedImport {
  sources: SourceId[]
  workouts: ImportWorkout[]
  weights: ImportWeight[]
  foods: ImportFood[]
  /** Schlüssel: Übungsname wie in der Datei */
  hints: Record<string, ExerciseHint>
  /** Die Datei sagt nicht, ob kg oder lbs → in der Vorschau fragen */
  unitUnknown: boolean
  /** Gelesene Datenzeilen und übersprungene (unlesbar/leer) */
  rows: number
  badRows: number
}

export interface ParseOptions {
  /** Gewichts-Einheit, wenn die Datei sie nicht nennt */
  unit?: WeightUnit
  /** Tageswechsel der App (Stunde), für Trainings nach Mitternacht */
  dayCutoffH?: number
}

export function emptyImport(source?: SourceId): ParsedImport {
  return {
    sources: source ? [source] : [],
    workouts: [],
    weights: [],
    foods: [],
    hints: {},
    unitUnknown: false,
    rows: 0,
    badRows: 0,
  }
}

/** Mehrere gelesene Dateien (z. B. aus einer ZIP) zusammenführen. */
export function mergeImports(list: readonly ParsedImport[]): ParsedImport {
  const out = emptyImport()
  for (const p of list) {
    for (const s of p.sources) if (!out.sources.includes(s)) out.sources.push(s)
    out.workouts.push(...p.workouts)
    out.weights.push(...p.weights)
    out.foods.push(...p.foods)
    Object.assign(out.hints, p.hints)
    out.unitUnknown ||= p.unitUnknown
    out.rows += p.rows
    out.badRows += p.badRows
  }
  return out
}
