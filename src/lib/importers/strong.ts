// Strong-Export (CSV): Date, Workout Name, Duration, Exercise Name, Set Order, Weight, Reps, Distance, Seconds,
// Notes, Workout Notes, RPE – in neueren Versionen auch „Workout #“, „Duration (sec)“, „Weight (kg)“ …
// „Set Order“: Zahl = Arbeitssatz, W = Aufwärmen, D = Drop, F = bis Versagen, „Rest Timer“-Zeilen fallen weg.
// Reine Logik – getestet in importers.test.ts.

import { findCol, metersPer, parseDuration, toKg, unitOf, weightUnitOf, type CsvTable } from './csv'
import { trainingDate } from './dates'
import { WorkoutGroups, clean, cleanNote, hasData, makeReader, pos, setKind } from './common'
import { emptyImport, type ImportSet, type ParseOptions, type ParsedImport } from './types'

export function isStrong(headers: readonly string[]): boolean {
  return findCol(headers, ['exercise name']) >= 0 && findCol(headers, ['set order']) >= 0
}

export function parseStrong(t: CsvTable, o: ParseOptions = {}): ParsedImport {
  const h = t.headers
  const c = {
    no: findCol(h, ['workout #', 'workout no', 'workout number']),
    date: findCol(h, ['date']),
    name: findCol(h, ['workout name']),
    duration: findCol(h, ['duration', 'duration (sec)', 'duration (seconds)']),
    exercise: findCol(h, ['exercise name']),
    order: findCol(h, ['set order']),
    weight: findCol(h, ['weight']),
    reps: findCol(h, ['reps']),
    distance: findCol(h, ['distance']),
    seconds: findCol(h, ['seconds']),
    notes: findCol(h, ['workout notes']),
    rpe: findCol(h, ['rpe']),
  }
  const out = emptyImport('strong')
  const headerUnit = weightUnitOf(unitOf(h[c.weight]))
  out.unitUnknown = !headerUnit
  const unit = headerUnit ?? o.unit ?? 'kg'
  // Strecke ohne Einheit: wie das Gewicht (kg → km, lbs → Meilen)
  const perM = metersPer(unitOf(h[c.distance]), unit === 'lbs' ? 1609.344 : 1000)
  const durationInSec = /sec/.test(h[c.duration]?.toLowerCase() ?? '')
  const r = makeReader(t, [c.weight, c.reps, c.distance, c.seconds, c.rpe], [c.date])
  const groups = new WorkoutGroups()

  for (const row of t.rows) {
    out.rows++
    const dt = r.date(row, c.date)
    const exercise = clean(r.str(row, c.exercise), 120)
    const kind = setKind(r.str(row, c.order))
    if (!kind) continue // Pausen-Timer
    if (!dt || !exercise) {
      out.badRows++
      continue
    }
    const key = r.str(row, c.no) || `${r.str(row, c.date)}|${r.str(row, c.name)}`
    const w = groups.get(key, () => ({
      date: trainingDate(dt, o.dayCutoffH),
      time: dt.time,
      name: clean(r.str(row, c.name), 80),
      notes: cleanNote(r.str(row, c.notes)),
      durationS: pos(durationInSec ? r.num(row, c.duration) : parseDuration(r.str(row, c.duration))),
    }))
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
