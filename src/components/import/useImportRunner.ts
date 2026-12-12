// Import ausführen: fehlende Übungen anlegen, vorhandene Einträge laden (nichts doppelt), dann in Paketen
// speichern – mit Fortschritt, Abbrechen zwischen den Paketen und Merkzettel zum Rückgängigmachen.
// Danach werden alle betroffenen Abfragen neu geladen (Verlauf, Rekorde, Auswertungen, Gewicht, Essen).

import { useCallback, useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../../lib/auth'
import { newId } from '../../lib/mutationDefaults'
import { insertFood } from '../../lib/foodInsert'
import { getLinks, libraryToExerciseInput, setLinks, type LibraryExercise } from '../../lib/exerciseLibrary'
import { errText } from '../../lib/errorText'
import { track } from '../../lib/track'
import { localIso } from '../../lib/importers/dates'
import { buildPlan, type PlanStats } from '../../lib/importers/plan'
import {
  exercisesToCreate,
  makeResolver,
  ownByLibrary,
  type ForeignExercise,
  type MapTarget,
  type OwnExercise,
} from '../../lib/importers/exerciseMatch'
import {
  chunk,
  emptyLast,
  lastImportCount,
  saveLastImport,
  summarize,
  workoutBatches,
  type LastImport,
} from '../../lib/importers/summary'
import type { ParsedImport } from '../../lib/importers/types'
import {
  hasDurationColumn,
  insertActivities,
  insertExercises,
  insertRows,
  insertWorkouts,
  loadExisting,
  loadOwnExercises,
  type ExerciseRow,
} from './importApi'

export interface RunInput {
  data: ParsedImport
  foreign: ForeignExercise[]
  mapping: Record<string, MapTarget>
  own: OwnExercise[]
  library: LibraryExercise[] | null
  label: string
  bodyKg: number
}

export interface RunResult {
  stats: PlanStats
  /** wirklich gespeichert (bei Abbruch/Fehler weniger als geplant) */
  saved: { workouts: number; sets: number; activities: number; foods: number; weights: number; exercises: number }
  /** Ausdauer konnte nicht gespeichert werden (Tabelle fehlt) */
  activitiesMissing: boolean
}

export type RunState =
  | { phase: 'idle' }
  | { phase: 'running'; done: number; total: number; step: string; cancelling: boolean }
  | { phase: 'done' | 'cancelled'; result: RunResult }
  | { phase: 'error'; message: string; result: RunResult | null }

/** Alles, was ein Import ändert – danach neu laden (Verlauf, Rekorde, Auswertungen, Gewicht, Essen). */
export const IMPORT_QUERY_KEYS = [
  ['workouts'],
  ['sets'],
  ['exercises'],
  ['body_weights'],
  ['food_entries'],
  ['manual_activities'],
]

export function useImportRunner() {
  const qc = useQueryClient()
  const { user } = useAuth()
  const [state, setState] = useState<RunState>({ phase: 'idle' })
  const cancelRef = useRef(false)
  const alive = useRef(true)

  // Seite verlassen = Import anhalten (das Gespeicherte bleibt und lässt sich rückgängig machen)
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
      cancelRef.current = true
    }
  }, [])

  const set = useCallback((s: RunState) => {
    if (alive.current) setState(s)
  }, [])

  const run = useCallback(
    async (input: RunInput) => {
      if (!user) return
      cancelRef.current = false
      const uid = user.id
      const last: LastImport = emptyLast(input.label)
      const saved: RunResult['saved'] = { workouts: 0, sets: 0, activities: 0, foods: 0, weights: 0, exercises: 0 }
      let stats: PlanStats | null = null
      let activitiesMissing = false
      let done = 0
      let total = 1
      const progress = (step: string) => set({ phase: 'running', done, total, step, cancelling: cancelRef.current })
      // nur merken, wenn wirklich etwas angelegt wurde (sonst bliebe der vorige Import rückgängig-bar)
      const remember = () => lastImportCount(last) + last.exercises.length > 0 && saveLastImport(last)
      const result = (): RunResult => ({ stats: stats!, saved, activitiesMissing })

      try {
        progress('Prüfe, was schon da ist …')
        const sum = summarize(input.data)
        const [existing, durationColumn, fresh] = await Promise.all([
          loadExisting(sum.first ?? '1970-01-01', sum.last ?? '2100-01-01'),
          hasDurationColumn(),
          loadOwnExercises().catch(() => input.own),
        ])
        // Übungen, die ein abgebrochener Versuch schon angelegt hat, wiederverwenden
        const own = [...input.own, ...fresh.filter((e) => !input.own.some((o) => o.id === e.id))]
        const byLibrary = ownByLibrary(own, input.library, getLinks())

        // 1) fehlende Übungen anlegen (nur, was wirklich gebraucht wird)
        const create = exercisesToCreate(input.foreign, input.mapping, own, byLibrary, input.library)
        const ids = new Map(create.map((c) => [c.key, newId()]))
        const resolveDraft = makeResolver(input.foreign, input.mapping, own, byLibrary, ids)
        const opts = { durationColumn, bodyKg: input.bodyKg, sourceLabel: input.label }
        const plan = buildPlan(input.data, resolveDraft, existing, opts)
        stats = plan.stats
        const used = new Set(plan.workouts.flatMap((w) => w.sets.map((s) => s.exercise_id)))
        const needed = create.filter((c) => used.has(ids.get(c.key)!))
        total = Math.max(
          1,
          needed.length + plan.stats.sets + plan.activities.length + plan.foods.length + plan.weights.length,
        )

        if (needed.length) {
          progress('Lege Übungen an …')
          const libById = new Map((input.library ?? []).map((e) => [e.id, e]))
          const rows: ExerciseRow[] = needed.map((c) => {
            const lib = c.libraryId ? libById.get(c.libraryId) : undefined
            const base = lib
              ? libraryToExerciseInput(lib)
              : {
                  name: c.name,
                  muscle_group: c.muscle ?? 'Sonstige',
                  notes: null,
                  target_rep_min: 8,
                  target_rep_max: 12,
                  increment: 2.5,
                  unilateral: false,
                  weight_steps: null,
                  secondary_muscles: [],
                }
            return { ...base, id: ids.get(c.key)!, user_id: uid, notes: null, weight_steps: null }
          })
          await insertExercises(rows)
          last.exercises.push(...rows.map((r) => r.id))
          saved.exercises = rows.length
          setLinks(Object.fromEntries(needed.filter((c) => c.libraryId).map((c) => [ids.get(c.key)!, c.libraryId!])))
          remember()
          done += rows.length
        }

        // 2) Trainings mit Sätzen
        for (const batch of workoutBatches(plan.workouts, 500, 40)) {
          if (cancelRef.current) break
          progress('Übernehme Trainings …')
          const wRows: Record<string, unknown>[] = []
          const sRows: Record<string, unknown>[] = []
          for (const w of batch) {
            const id = newId()
            const start = localIso(w.date, w.time)
            const end = w.durationS ? new Date(Date.parse(start) + w.durationS * 1000).toISOString() : start
            wRows.push({
              id,
              user_id: uid,
              date: w.date,
              name: w.name,
              notes: w.notes,
              created_at: start,
              finished_at: end,
            })
            for (const s of w.sets) {
              const { duration_s, ...rest } = s
              sRows.push({
                id: newId(),
                user_id: uid,
                workout_id: id,
                ...rest,
                ...(durationColumn ? { duration_s } : {}),
              })
            }
          }
          await insertWorkouts(wRows)
          last.workouts.push(...wRows.map((r) => r.id as string))
          remember()
          for (const part of chunk(sRows, 500)) await insertRows('workout_sets', part)
          saved.workouts += wRows.length
          saved.sets += sRows.length
          done += sRows.length
        }

        // 3) Ausdauer-Einheiten
        for (const part of chunk(plan.activities, 200)) {
          if (cancelRef.current || activitiesMissing) break
          progress('Übernehme Ausdauer …')
          const rows = part.map((a) => ({ ...a, id: newId(), user_id: uid }))
          if (!(await insertActivities(rows))) {
            activitiesMissing = true
            break
          }
          last.activities.push(...rows.map((r) => r.id))
          remember()
          saved.activities += rows.length
          done += rows.length
        }

        // 4) Gewicht
        for (const part of chunk(plan.weights, 300)) {
          if (cancelRef.current) break
          progress('Übernehme Gewicht …')
          const rows = part.map((w) => ({ ...w, id: newId(), user_id: uid }))
          await insertRows('body_weights', rows)
          last.weights.push(...rows.map((r) => r.id))
          remember()
          saved.weights += rows.length
          done += rows.length
        }

        // 5) Essen
        for (const part of chunk(plan.foods, 200)) {
          if (cancelRef.current) break
          progress('Übernehme Ernährung …')
          const rows = part.map((f) => ({ ...f, id: newId(), user_id: uid }))
          await insertFood(rows)
          last.foods.push(...rows.map((r) => r.id))
          remember()
          saved.foods += rows.length
          done += rows.length
        }

        track('data_imported', {
          source: input.label,
          workouts: saved.workouts,
          foods: saved.foods,
          weights: saved.weights,
          cancelled: cancelRef.current,
        })
        set({ phase: cancelRef.current ? 'cancelled' : 'done', result: result() })
      } catch (e) {
        remember()
        set({
          phase: 'error',
          message: errText(e, 'Speichern hat nicht geklappt.'),
          result: stats ? result() : null,
        })
      } finally {
        for (const k of IMPORT_QUERY_KEYS) void qc.invalidateQueries({ queryKey: k })
      }
    },
    [qc, set, user],
  )

  const cancel = useCallback(() => {
    cancelRef.current = true
    setState((s) => (s.phase === 'running' ? { ...s, cancelling: true } : s))
  }, [])

  const reset = useCallback(() => set({ phase: 'idle' }), [set])

  return { state, run, cancel, reset }
}
