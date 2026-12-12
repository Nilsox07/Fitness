// Vorschau-Texte, App-Kacheln mit Export-Anleitung, Pakete für große Importe und der „letzte Import“
// (zum Rückgängigmachen). Reine Logik – getestet in importers.test.ts.

import { monthRange } from './dates'
import type { ParsedImport, SourceId } from './types'

const de = (n: number) => n.toLocaleString('de-DE')

export interface ImportSummary {
  workouts: number
  sets: number
  exercises: number
  foods: number
  foodDays: number
  weights: number
  first: string | null
  last: string | null
}

export function summarize(p: Pick<ParsedImport, 'workouts' | 'foods' | 'weights'>): ImportSummary {
  const dates: string[] = []
  const names = new Set<string>()
  let sets = 0
  for (const w of p.workouts) {
    dates.push(w.date)
    sets += w.sets.length
    for (const s of w.sets) names.add(s.exercise)
  }
  const foodDays = new Set(p.foods.map((f) => f.date))
  for (const d of foodDays) dates.push(d)
  for (const w of p.weights) dates.push(w.date)
  dates.sort()
  return {
    workouts: p.workouts.length,
    sets,
    exercises: names.size,
    foods: p.foods.length,
    foodDays: foodDays.size,
    weights: p.weights.length,
    first: dates[0] ?? null,
    last: dates[dates.length - 1] ?? null,
  }
}

/** Eine Zeile je Bereich: „143 Trainings · 2.310 Sätze · 38 Übungen“, „412 Einträge an 180 Tagen“, „230 Gewichtswerte“. */
export function summaryLines(s: ImportSummary): string[] {
  const out: string[] = []
  if (s.workouts)
    out.push(
      `${de(s.workouts)} ${s.workouts === 1 ? 'Training' : 'Trainings'} · ${de(s.sets)} ${s.sets === 1 ? 'Satz' : 'Sätze'} · ${de(s.exercises)} ${s.exercises === 1 ? 'Übung' : 'Übungen'}`,
    )
  if (s.foods)
    out.push(
      `${de(s.foods)} ${s.foods === 1 ? 'Essens-Eintrag' : 'Essens-Einträge'} an ${de(s.foodDays)} ${s.foodDays === 1 ? 'Tag' : 'Tagen'}`,
    )
  if (s.weights) out.push(`${de(s.weights)} ${s.weights === 1 ? 'Gewichtswert' : 'Gewichtswerte'}`)
  return out
}

/** Hauptkarte der Vorschau: große Zahl (wichtigster Bereich) und Zeilen darunter. */
export function previewHero(s: ImportSummary): { n: number; unit: string; lines: string[] } {
  const pl = (n: number, one: string, many: string) => `${de(n)} ${n === 1 ? one : many}`
  const weights = s.weights ? pl(s.weights, 'Gewichtswert', 'Gewichtswerte') : null
  if (s.workouts) {
    const lines = [`${pl(s.sets, 'Satz', 'Sätze')} · ${pl(s.exercises, 'Übung', 'Übungen')}`]
    if (s.foods) lines.push(`${pl(s.foods, 'Essens-Eintrag', 'Essens-Einträge')} an ${pl(s.foodDays, 'Tag', 'Tagen')}`)
    if (weights) lines.push(weights)
    return { n: s.workouts, unit: s.workouts === 1 ? 'Training' : 'Trainings', lines }
  }
  if (s.foods)
    return {
      n: s.foods,
      unit: s.foods === 1 ? 'Essens-Eintrag' : 'Essens-Einträge',
      lines: [`an ${pl(s.foodDays, 'Tag', 'Tagen')}`, ...(weights ? [weights] : [])],
    }
  return { n: s.weights, unit: s.weights === 1 ? 'Gewichtswert' : 'Gewichtswerte', lines: [] }
}

export function rangeText(s: ImportSummary): string {
  return monthRange(s.first, s.last)
}

// ---------------------------------------------------------------------------
// App-Kacheln
// ---------------------------------------------------------------------------

export type SourceTile = 'strong' | 'hevy' | 'fitnotes' | 'mfp' | 'cronometer' | 'scale' | 'csv'

export interface SourceInfo {
  id: SourceTile
  label: string
  /** Was drinsteckt (eine Zeile) */
  kinds: string
  /** So exportierst du (kurz) */
  howto: string
  nutrition?: boolean
}

export const SOURCES: SourceInfo[] = [
  {
    id: 'strong',
    label: 'Strong',
    kinds: 'Training',
    howto: 'Profil → Zahnrad → „Daten exportieren“ → CSV speichern.',
  },
  {
    id: 'hevy',
    label: 'Hevy',
    kinds: 'Training',
    howto: 'Profil → Einstellungen → „Daten exportieren & importieren“ → „Trainings exportieren“.',
  },
  {
    id: 'fitnotes',
    label: 'FitNotes',
    kinds: 'Training',
    howto: 'Menü → Einstellungen → „Spreadsheet Export“ → „Export Workout Data“.',
  },
  {
    id: 'mfp',
    label: 'MyFitnessPal',
    kinds: 'Ernährung, Gewicht',
    howto: 'Auf der Website: Einstellungen → „Daten exportieren“. Die ZIP aus der E-Mail kannst du direkt wählen.',
    nutrition: true,
  },
  {
    id: 'cronometer',
    label: 'Cronometer',
    kinds: 'Ernährung, Gewicht',
    howto: 'Auf der Website: Einstellungen → Konto → „Export Data“ → „Food & Recipe Entries“ (servings.csv).',
    nutrition: true,
  },
  {
    id: 'scale',
    label: 'Waage',
    kinds: 'Withings, Renpho …',
    howto: 'In der Waagen-App den Gewichtsverlauf als CSV exportieren. Datum und Gewicht reichen.',
  },
  {
    id: 'csv',
    label: 'Andere CSV',
    kinds: 'Spalten zuordnen',
    howto:
      'Jede Tabelle mit Datum, Übung, Wdh. und Gewicht – oder Datum und Körpergewicht. Aus Excel als CSV speichern.',
  },
]

export const SOURCE_LABEL: Record<SourceId, string> = {
  strong: 'Strong',
  hevy: 'Hevy',
  fitnotes: 'FitNotes',
  mfp: 'MyFitnessPal',
  cronometer: 'Cronometer',
  weight: 'Waage',
  generic: 'CSV-Datei',
}

/** „Strong“, „MyFitnessPal + Waage“ */
export function sourcesLabel(ids: readonly SourceId[]): string {
  return ids.length ? ids.map((s) => SOURCE_LABEL[s]).join(' + ') : 'Datei'
}

// ---------------------------------------------------------------------------
// Pakete & Fortschritt
// ---------------------------------------------------------------------------

export function chunk<T>(list: readonly T[], size: number): T[][] {
  const out: T[][] = []
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size))
  return out
}

/** Trainings so in Pakete teilen, dass keins mehr als `maxSets` Sätze (bzw. `maxWorkouts` Trainings) hat. */
export function workoutBatches<T extends { sets: readonly unknown[] }>(
  list: readonly T[],
  maxSets = 600,
  maxWorkouts = 40,
): T[][] {
  const out: T[][] = []
  let cur: T[] = []
  let n = 0
  for (const w of list) {
    if (cur.length && (n + w.sets.length > maxSets || cur.length >= maxWorkouts)) {
      out.push(cur)
      cur = []
      n = 0
    }
    cur.push(w)
    n += w.sets.length
  }
  if (cur.length) out.push(cur)
  return out
}

// ---------------------------------------------------------------------------
// Letzter Import (auf dem Gerät) – zum Rückgängigmachen
// ---------------------------------------------------------------------------

export interface LastImport {
  at: string
  label: string
  workouts: string[]
  activities: string[]
  foods: string[]
  weights: string[]
  exercises: string[]
}

const LAST_KEY = 'import_last'

export function emptyLast(label: string, at = new Date().toISOString()): LastImport {
  return { at, label, workouts: [], activities: [], foods: [], weights: [], exercises: [] }
}

export function lastImportCount(l: LastImport): number {
  return l.workouts.length + l.activities.length + l.foods.length + l.weights.length
}

export function readLastImport(): LastImport | null {
  try {
    const v = JSON.parse(localStorage.getItem(LAST_KEY) || 'null') as LastImport | null
    if (!v || typeof v !== 'object' || !Array.isArray(v.workouts)) return null
    return { ...emptyLast(v.label ?? '', v.at), ...v }
  } catch {
    return null
  }
}

export function saveLastImport(l: LastImport | null): void {
  try {
    if (!l || lastImportCount(l) + l.exercises.length === 0) localStorage.removeItem(LAST_KEY)
    else localStorage.setItem(LAST_KEY, JSON.stringify(l))
  } catch {
    /* ignore */
  }
}

/** „143 Trainings, 12 Gewichtswerte“ – was ein Import angelegt hat. */
export function lastImportText(l: LastImport): string {
  const parts: string[] = []
  if (l.workouts.length) parts.push(`${de(l.workouts.length)} ${l.workouts.length === 1 ? 'Training' : 'Trainings'}`)
  if (l.activities.length)
    parts.push(`${de(l.activities.length)} ${l.activities.length === 1 ? 'Ausdauer-Einheit' : 'Ausdauer-Einheiten'}`)
  if (l.foods.length) parts.push(`${de(l.foods.length)} ${l.foods.length === 1 ? 'Essens-Eintrag' : 'Essens-Einträge'}`)
  if (l.weights.length)
    parts.push(`${de(l.weights.length)} ${l.weights.length === 1 ? 'Gewichtswert' : 'Gewichtswerte'}`)
  return parts.join(', ')
}
