// Rückfall für unbekannte CSV-Dateien: Spalten raten (deutsch/englisch), der Nutzer kann sie ändern.
// Training (Datum, Übung, Wdh. …) oder Körpergewicht (Datum, Gewicht – z. B. Withings, Renpho, Libra).
// Auch der eigene CSV-Export der App wird so wieder lesbar.
// Reine Logik – getestet in importers.test.ts.

import { findCol, normHeader, parseDuration, toKg, unitOf, weightUnitOf, type CsvTable, type WeightUnit } from './csv'
import { trainingDate } from './dates'
import { WorkoutGroups, clean, hasData, makeReader, pos, setKind } from './common'
import { emptyImport, type ImportSet, type ImportWeight, type ParseOptions, type ParsedImport } from './types'

export type GenericKind = 'training' | 'weight'

export interface GenericColumns {
  kind: GenericKind
  date: number
  exercise: number
  reps: number
  weight: number
  setType: number
  workout: number
  seconds: number
}

export type ColumnKey = Exclude<keyof GenericColumns, 'kind'>

const ALIASES: Record<ColumnKey, string[]> = {
  date: [
    'date',
    'datum',
    'day',
    'tag',
    'time of measurement',
    'measurement time',
    'start time',
    'zeitpunkt',
    'timestamp',
    'date time',
    'datetime',
  ],
  exercise: ['exercise', 'übung', 'uebung', 'exercise name', 'exercise title', 'übungsname', 'name der übung'],
  reps: ['reps', 'wdh', 'wdh.', 'wiederholungen', 'repetitions', 'reps count'],
  weight: [
    'weight',
    'gewicht',
    'körpergewicht',
    'koerpergewicht',
    'body weight',
    'bodyweight',
    'last',
    'kilo',
    'kg',
    'lbs',
  ],
  setType: ['typ', 'type', 'set type', 'satztyp', 'satz typ', 'art'],
  workout: ['workout', 'workout name', 'training', 'title', 'einheit', 'routine'],
  seconds: ['seconds', 'sekunden', 'duration', 'dauer', 'zeit (s)', 'time (s)'],
}

/** Spalten raten. Ohne Übung und Wdh. gilt die Datei als Gewichts-Verlauf. */
export function guessColumns(headers: readonly string[]): GenericColumns {
  const g = {} as Record<ColumnKey, number>
  for (const k of Object.keys(ALIASES) as ColumnKey[]) g[k] = findCol(headers, ALIASES[k])
  // Datum notfalls irgendeine Spalte mit „date“/„datum“ im Namen
  if (g.date < 0) g.date = headers.findIndex((h) => /date|datum|zeit|time/.test(normHeader(h)))
  const kind: GenericKind = g.exercise >= 0 || g.reps >= 0 ? 'training' : 'weight'
  return { kind, ...g }
}

/** Reicht die Zuordnung zum Lesen? */
export function columnsComplete(c: GenericColumns): boolean {
  return c.kind === 'training' ? c.date >= 0 && c.exercise >= 0 && c.reps >= 0 : c.date >= 0 && c.weight >= 0
}

/** Sieht nach Gewichts-Verlauf aus (sicher genug, um ohne Rückfrage zu lesen)? */
export function looksLikeWeights(headers: readonly string[]): boolean {
  const g = guessColumns(headers)
  return g.kind === 'weight' && g.date >= 0 && g.weight >= 0 && findCol(headers, ['calories', 'kalorien', 'meal']) < 0
}

/** Einheit aus Spaltenname oder Kommentar („#Units:lbs“, Libra). */
function unitFrom(t: CsvTable, col: number): WeightUnit | null {
  const fromHeader = weightUnitOf(unitOf(t.headers[col]))
  if (fromHeader) return fromHeader
  const h = normHeader(t.headers[col] ?? '')
  if (h === 'kg' || h === 'kilo') return 'kg'
  if (h === 'lbs' || h === 'lb') return 'lbs'
  for (const c of t.comments) {
    const m = c.toLowerCase().match(/units?\s*[:=]\s*(kg|lbs?)/)
    if (m) return m[1] === 'kg' ? 'kg' : 'lbs'
  }
  return null
}

export function parseGeneric(t: CsvTable, cols: GenericColumns, o: ParseOptions = {}): ParsedImport {
  return cols.kind === 'weight' ? parseWeights(t, cols, o) : parseTraining(t, cols, o)
}

function parseTraining(t: CsvTable, c: GenericColumns, o: ParseOptions): ParsedImport {
  const out = emptyImport('generic')
  const known = c.weight >= 0 ? unitFrom(t, c.weight) : 'kg'
  out.unitUnknown = !known
  const unit = known ?? o.unit ?? 'kg'
  const r = makeReader(t, [c.weight, c.reps, c.seconds], [c.date])
  const groups = new WorkoutGroups()
  for (const row of t.rows) {
    out.rows++
    const dt = r.date(row, c.date)
    const exercise = clean(r.str(row, c.exercise), 120)
    const kind = setKind(r.str(row, c.setType))
    if (!kind) continue
    if (!dt || !exercise) {
      out.badRows++
      continue
    }
    const date = trainingDate(dt, o.dayCutoffH)
    const name = clean(r.str(row, c.workout), 80)
    const w = groups.get(`${date}|${name ?? ''}`, () => ({ date, time: dt.time, name, notes: null, durationS: null }))
    const weight = pos(r.num(row, c.weight), 5000)
    const set: ImportSet = {
      exercise,
      type: kind.type,
      failure: kind.failure,
      weightKg: weight != null ? toKg(weight, unit) : null,
      reps: pos(r.num(row, c.reps), 5000),
      seconds: pos(parseDuration(r.str(row, c.seconds)), 86400),
      meters: null,
    }
    if (hasData(set)) w.sets.push(set)
    else out.badRows++
  }
  out.workouts = groups.list()
  return out
}

function parseWeights(t: CsvTable, c: GenericColumns, o: ParseOptions): ParsedImport {
  const out = emptyImport('weight')
  const known = unitFrom(t, c.weight)
  const r = makeReader(t, [c.weight], [c.date])
  const raw: { date: string; time: string | null; v: number }[] = []
  for (const row of t.rows) {
    out.rows++
    const dt = r.date(row, c.date)
    const v = pos(r.num(row, c.weight))
    if (!dt || v == null) {
      out.badRows++
      continue
    }
    raw.push({ date: dt.date, time: dt.time, v })
  }
  // Ohne Einheit: Werte über 200 sind fast sicher Pfund
  const unit: WeightUnit = known ?? o.unit ?? (median(raw.map((x) => x.v)) > 200 ? 'lbs' : 'kg')
  out.unitUnknown = !known
  const all = raw.map((x) => ({ date: x.date, time: x.time, kg: toKg(x.v, unit) }))
  out.badRows += all.filter((w) => !plausibleKg(w.kg)).length
  out.weights = dailyWeights(all)
  return out
}

function median(xs: number[]): number {
  if (!xs.length) return 0
  const s = [...xs].sort((a, b) => a - b)
  return s[Math.floor(s.length / 2)]
}

export const plausibleKg = (kg: number) => kg >= 20 && kg <= 400

/** Je Tag ein Gewicht: die früheste Messung (morgens), unplausible Werte fallen weg. Aufsteigend sortiert. */
export function dailyWeights(list: readonly ImportWeight[]): ImportWeight[] {
  const byDay = new Map<string, ImportWeight>()
  for (const w of list) {
    if (!plausibleKg(w.kg)) continue
    const cur = byDay.get(w.date)
    if (!cur || (w.time != null && (cur.time == null || w.time < cur.time))) byDay.set(w.date, w)
  }
  return [...byDay.values()].sort((a, b) => a.date.localeCompare(b.date))
}
