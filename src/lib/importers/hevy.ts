// Hevy-Export (workouts.csv): title, start_time, end_time, description, exercise_title, superset_id,
// exercise_notes, set_index, set_type, weight_kg | weight_lbs, reps, distance_km | distance_miles,
// duration_seconds, rpe. set_type: normal, warmup, dropset, failure.
// Reine Logik – getestet in importers.test.ts.

import { findCol, toKg, type CsvTable } from './csv'
import { trainingDate } from './dates'
import { WorkoutGroups, clean, cleanNote, hasData, makeReader, pos, setKind } from './common'
import { emptyImport, type ImportSet, type ParseOptions, type ParsedImport } from './types'

export function isHevy(headers: readonly string[]): boolean {
  return findCol(headers, ['exercise title']) >= 0 && findCol(headers, ['start time', 'set index']) >= 0
}

export function parseHevy(t: CsvTable, o: ParseOptions = {}): ParsedImport {
  const h = t.headers
  const lbs = findCol(h, ['weight lbs'])
  const miles = findCol(h, ['distance miles', 'distance mi'])
  const c = {
    title: findCol(h, ['title']),
    start: findCol(h, ['start time']),
    end: findCol(h, ['end time']),
    notes: findCol(h, ['description']),
    exercise: findCol(h, ['exercise title']),
    type: findCol(h, ['set type']),
    weight: lbs >= 0 ? lbs : findCol(h, ['weight kg', 'weight']),
    reps: findCol(h, ['reps']),
    distance: miles >= 0 ? miles : findCol(h, ['distance km', 'distance']),
    seconds: findCol(h, ['duration seconds', 'duration']),
    rpe: findCol(h, ['rpe']),
  }
  const out = emptyImport('hevy')
  const unit = lbs >= 0 ? 'lbs' : 'kg'
  const perM = miles >= 0 ? 1609.344 : 1000
  const r = makeReader(t, [c.weight, c.reps, c.distance, c.seconds, c.rpe], [c.start, c.end])
  const groups = new WorkoutGroups()

  for (const row of t.rows) {
    out.rows++
    const dt = r.date(row, c.start)
    const exercise = clean(r.str(row, c.exercise), 120)
    const kind = setKind(r.str(row, c.type))
    if (!kind) continue
    if (!dt || !exercise) {
      out.badRows++
      continue
    }
    const key = `${r.str(row, c.title)}|${r.str(row, c.start)}`
    const w = groups.get(key, () => {
      const end = r.date(row, c.end)
      let durationS: number | null = null
      if (end?.time && dt.time) {
        const ms = Date.parse(`${end.date}T${end.time}`) - Date.parse(`${dt.date}T${dt.time}`)
        durationS = pos(Math.round(ms / 1000), 86400)
      }
      return {
        date: trainingDate(dt, o.dayCutoffH),
        time: dt.time,
        name: clean(r.str(row, c.title), 80),
        notes: cleanNote(r.str(row, c.notes)),
        durationS,
      }
    })
    const weight = pos(r.num(row, c.weight), 5000)
    const rpe = r.num(row, c.rpe)
    const set: ImportSet = {
      exercise,
      type: kind.type,
      failure: kind.failure || (rpe != null && rpe >= 10),
      weightKg: weight != null ? toKg(weight, unit) : null,
      reps: pos(r.num(row, c.reps), 5000),
      seconds: pos(r.num(row, c.seconds), 86400),
      meters: pos((r.num(row, c.distance) ?? 0) * perM),
    }
    if (hasData(set)) w.sets.push(set)
    else out.badRows++
  }
  out.workouts = groups.list()
  return out
}
