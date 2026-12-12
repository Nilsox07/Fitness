// Datenbank-Zugriffe des Imports: vorhandene Einträge im Zeitraum laden (seitenweise – Supabase liefert
// je Abfrage höchstens 1.000 Zeilen), in Paketen einfügen und einen Import rückgängig machen.
// Fehlende Spalten älterer Datenbank-Stände (duration_s, finished_at) werden erkannt und ausgelassen.

import { supabase } from '../../lib/supabase'
import { chunk, type LastImport } from '../../lib/importers/summary'
import type { ExistingData } from '../../lib/importers/plan'

type Err = { code?: string; message?: string } | null

const isMissingColumn = (e: Err, col: string) =>
  !!e &&
  (e.code === 'PGRST204' || e.code === '42703' || /column|schema cache/i.test(e.message ?? '')) &&
  (e.message ?? '').includes(col)
const isMissingTable = (e: Err) =>
  !!e && (e.code === '42P01' || e.code === 'PGRST205' || /relation|does not exist|schema cache/i.test(e.message ?? ''))
/** Doppelte ID: das Paket kam schon an (z. B. Antwort ging verloren). */
const isDuplicate = (e: Err) => e?.code === '23505'

let durationColumn: Promise<boolean> | null = null
/** Gibt es workout_sets.duration_s (Migration 0049)? Einmal je App-Start geprüft. */
export function hasDurationColumn(): Promise<boolean> {
  durationColumn ??= Promise.resolve(supabase.from('workout_sets').select('duration_s').limit(1)).then(
    ({ error }) => !error,
    () => false,
  )
  return durationColumn
}

/** Was wir vom Supabase-Abfrage-Baustein brauchen (seitenweise nach ID). */
interface Query<T> extends PromiseLike<{ data: (T & { id: string })[] | null; error: Err }> {
  order: (col: string) => Query<T>
  limit: (n: number) => Query<T>
  gt: (col: string, v: string) => Query<T>
}

/**
 * Alle Zeilen seitenweise nach ID holen (Supabase liefert je Abfrage höchstens 1.000 Zeilen). Weiter, bis eine
 * Seite nichts Neues mehr bringt – so klappt es auch bei kleinerem Server-Limit.
 */
async function fetchAll<T>(build: () => unknown): Promise<T[]> {
  const out: T[] = []
  let lastId: string | null = null
  for (let page = 0; page < 1000; page++) {
    let q = (build() as Query<T>).order('id').limit(1000)
    if (lastId != null) q = q.gt('id', lastId)
    const { data, error } = await q
    if (error) throw error
    const fresh = (data ?? []).filter((r) => lastId == null || r.id > lastId)
    if (!fresh.length) break
    out.push(...fresh)
    lastId = fresh[fresh.length - 1].id
  }
  return out
}

/** Vorhandene Einträge im Zeitraum der Datei – Grundlage, um nichts doppelt anzulegen. */
export async function loadExisting(first: string, last: string): Promise<ExistingData> {
  const dur = await hasDurationColumn()
  const [sets, foods, weights, activities] = await Promise.all([
    fetchAll<{
      exercise_id: string
      weight: number
      reps: number
      duration_s?: number | null
      workout: { date: string }
    }>(() =>
      supabase
        .from('workout_sets')
        .select(`id, exercise_id, weight, reps, ${dur ? 'duration_s, ' : ''}workout:workouts!inner(date)`)
        .gte('workout.date', first)
        .lte('workout.date', last),
    ),
    fetchAll<{ date: string; name: string; kcal: number }>(() =>
      supabase.from('food_entries').select('id, date, name, kcal').gte('date', first).lte('date', last),
    ),
    fetchAll<{ date: string }>(() =>
      supabase.from('body_weights').select('id, date').gte('date', first).lte('date', last),
    ),
    // Tabelle fehlt (Migration 0047 nicht ausgeführt) → keine
    fetchAll<{ date: string; sport: string; minutes: number }>(() =>
      supabase.from('manual_activities').select('id, date, sport, minutes').gte('date', first).lte('date', last),
    ).catch(() => []),
  ])
  return {
    sets: sets.map((s) => ({
      date: s.workout.date,
      exercise_id: s.exercise_id,
      weight: Number(s.weight),
      reps: Number(s.reps),
      duration_s: s.duration_s ?? null,
    })),
    foods: foods.map((f) => ({ date: f.date, name: f.name, kcal: Number(f.kcal) })),
    weightDates: weights.map((w) => w.date),
    activities,
  }
}

/** Eigene Übungen frisch vom Server (falls ein vorheriger Versuch schon welche angelegt hat). */
export function loadOwnExercises(): Promise<{ id: string; name: string }[]> {
  return fetchAll<{ id: string; name: string }>(() => supabase.from('exercises').select('id, name'))
}

export interface ExerciseRow {
  id: string
  user_id: string
  name: string
  muscle_group: string
  notes: null
  target_rep_min: number
  target_rep_max: number
  increment: number
  unilateral: boolean
  weight_steps: null
  secondary_muscles: string[]
}

export async function insertExercises(rows: ExerciseRow[]): Promise<void> {
  for (const part of chunk(rows, 100)) {
    const { error } = await supabase.from('exercises').insert(part)
    if (error && !isDuplicate(error)) throw error
  }
}

let finishedColumn = true

/** Trainings einfügen; ohne Spalte finished_at (Migration 0050) ohne sie. */
export async function insertWorkouts(rows: Record<string, unknown>[]): Promise<void> {
  if (finishedColumn) {
    const { error } = await supabase.from('workouts').insert(rows)
    if (!error || isDuplicate(error)) return
    if (!isMissingColumn(error, 'finished_at')) throw error
    finishedColumn = false
  }
  const { error } = await supabase.from('workouts').insert(
    rows.map((r) => {
      const { finished_at: _f, ...rest } = r
      void _f
      return rest
    }),
  )
  if (error && !isDuplicate(error)) throw error
}

export async function insertRows(
  table: 'workout_sets' | 'body_weights',
  rows: Record<string, unknown>[],
): Promise<void> {
  const q =
    table === 'body_weights'
      ? supabase.from(table).upsert(rows, { onConflict: 'user_id,date', ignoreDuplicates: true })
      : supabase.from(table).insert(rows)
  const { error } = await q
  if (error && !isDuplicate(error)) throw error
}

/** Ausdauer-Einheiten; `false`, wenn die Tabelle fehlt (Migration 0047). */
export async function insertActivities(rows: Record<string, unknown>[]): Promise<boolean> {
  const { error } = await supabase.from('manual_activities').insert(rows)
  if (!error || isDuplicate(error)) return true
  if (isMissingTable(error)) return false
  throw error
}

/** Letzten Import löschen. Angelegte Übungen nur, wenn keine Sätze mehr an ihnen hängen. */
export async function undoImport(l: LastImport): Promise<void> {
  const del = async (table: string, ids: string[]) => {
    for (const part of chunk(ids, 100)) {
      const { error } = await supabase.from(table).delete().in('id', part)
      if (error && !(table === 'manual_activities' && isMissingTable(error))) throw error
    }
  }
  await del('workouts', l.workouts) // Sätze hängen per „on delete cascade“ daran
  await del('manual_activities', l.activities)
  await del('food_entries', l.foods)
  await del('body_weights', l.weights)
  const free: string[] = []
  for (const id of l.exercises) {
    const { count, error } = await supabase
      .from('workout_sets')
      .select('id', { count: 'exact', head: true })
      .eq('exercise_id', id)
    if (!error && count === 0) free.push(id)
  }
  await del('exercises', free)
}
