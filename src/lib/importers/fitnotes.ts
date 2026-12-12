// FitNotes-Export: Date, Exercise, Category, Weight (kgs|lbs), Reps, Distance, Distance Unit, Time, Comment.
// Ohne Trainings-Gruppen → ein Training je Tag. Die Kategorie hilft beim Zuordnen (Muskelgruppe, Ausdauer).
// Reine Logik – getestet in importers.test.ts.

import { findCol, metersPer, parseDuration, toKg, unitOf, weightUnitOf, type CsvTable } from './csv'
import { WorkoutGroups, clean, hasData, makeReader, pos } from './common'
import { emptyImport, type ImportSet, type ParseOptions, type ParsedImport } from './types'
import type { MuscleGroup } from '../../types'

export function isFitNotes(headers: readonly string[]): boolean {
  return (
    findCol(headers, ['exercise']) >= 0 &&
    findCol(headers, ['category']) >= 0 &&
    findCol(headers, ['reps']) >= 0 &&
    findCol(headers, ['date']) >= 0
  )
}

/** FitNotes-Kategorien (englisch/deutsch) → Muskelgruppe der App. */
const CATEGORY: Record<string, MuscleGroup> = {
  chest: 'Brust',
  brust: 'Brust',
  back: 'Rücken',
  rücken: 'Rücken',
  ruecken: 'Rücken',
  legs: 'Beine',
  beine: 'Beine',
  shoulders: 'Schultern',
  schultern: 'Schultern',
  biceps: 'Bizeps',
  bizeps: 'Bizeps',
  triceps: 'Trizeps',
  trizeps: 'Trizeps',
  abs: 'Bauch',
  bauch: 'Bauch',
  core: 'Bauch',
  forearms: 'Unterarme',
  unterarme: 'Unterarme',
  calves: 'Waden',
  waden: 'Waden',
  glutes: 'Gesäß',
  gesäß: 'Gesäß',
  hamstrings: 'Beinbeuger',
}

export function categoryHint(category: string): { muscle?: MuscleGroup | null; cardio?: boolean } | null {
  const k = category.trim().toLowerCase()
  if (!k) return null
  if (/^(cardio|ausdauer|kardio)$/.test(k)) return { cardio: true }
  return CATEGORY[k] ? { muscle: CATEGORY[k] } : null
}

export function parseFitNotes(t: CsvTable, o: ParseOptions = {}): ParsedImport {
  const h = t.headers
  const c = {
    date: findCol(h, ['date']),
    exercise: findCol(h, ['exercise']),
    category: findCol(h, ['category']),
    weight: findCol(h, ['weight']),
    reps: findCol(h, ['reps']),
    distance: findCol(h, ['distance']),
    distUnit: findCol(h, ['distance unit']),
    time: findCol(h, ['time', 'duration']),
  }
  const out = emptyImport('fitnotes')
  const headerUnit = weightUnitOf(unitOf(h[c.weight])?.replace(/s$/, '') ?? null)
  out.unitUnknown = !headerUnit
  const unit = headerUnit ?? o.unit ?? 'kg'
  const r = makeReader(t, [c.weight, c.reps, c.distance], [c.date])
  const groups = new WorkoutGroups()

  for (const row of t.rows) {
    out.rows++
    const dt = r.date(row, c.date)
    const exercise = clean(r.str(row, c.exercise), 120)
    if (!dt || !exercise) {
      out.badRows++
      continue
    }
    const hint = categoryHint(r.str(row, c.category))
    if (hint && !out.hints[exercise]) out.hints[exercise] = hint
    const w = groups.get(dt.date, () => ({ date: dt.date, time: null, name: null, notes: null, durationS: null }))
    const weight = pos(r.num(row, c.weight), 5000)
    const perM = metersPer(r.str(row, c.distUnit).toLowerCase() || null, unit === 'lbs' ? 1609.344 : 1000)
    const set: ImportSet = {
      exercise,
      type: 'working',
      failure: false,
      weightKg: weight != null ? toKg(weight, unit) : null,
      reps: pos(r.num(row, c.reps), 5000),
      seconds: pos(parseDuration(r.str(row, c.time)), 86400),
      meters: pos((r.num(row, c.distance) ?? 0) * perM),
    }
    if (hasData(set)) w.sets.push(set)
    else out.badRows++
  }
  out.workouts = groups.list()
  return out
}
