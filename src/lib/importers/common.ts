// Gemeinsame Helfer der Import-Parser: Zellen lesen, Satz-Typen erkennen, Trainings gruppieren.
// Reine Logik – getestet über die Parser-Tests.

import { detectDecimal, parseNum, type CsvTable, type DecimalMark } from './csv'
import { detectDateOrder, parseDateTime, type DateOrder, type DateTime } from './dates'
import type { SetType } from '../../types'
import type { ImportSet, ImportWorkout } from './types'

/** Lesezugriff auf eine Tabelle mit fest bestimmtem Dezimalzeichen und Datums-Reihenfolge. */
export interface Reader {
  str: (row: string[], col: number) => string
  num: (row: string[], col: number) => number | null
  date: (row: string[], col: number) => DateTime | null
}

export function makeReader(t: CsvTable, numCols: number[], dateCols: number[]): Reader {
  const sample = (cols: number[]) =>
    cols
      .filter((c) => c >= 0)
      .flatMap((c) => t.rows.slice(0, 400).map((r) => r[c] ?? ''))
      .filter(Boolean)
  // Semikolon-Dateien kommen meist aus deutschem Excel → im Zweifel Dezimalkomma
  const mark: DecimalMark = detectDecimal(sample(numCols), t.delimiter === ';' ? ',' : '.')
  const order: DateOrder = detectDateOrder(sample(dateCols))
  return {
    str: (row, col) => (col >= 0 ? (row[col] ?? '').trim() : ''),
    num: (row, col) => (col >= 0 ? parseNum(row[col], mark) : null),
    date: (row, col) => (col >= 0 ? parseDateTime(row[col], order) : null),
  }
}

/** Satz-Art aus Textwerten verschiedener Apps (Strong „W“/„D“/„F“, Hevy „warmup“/„dropset“/„failure“, deutsch). */
export function setKind(raw: string): { type: SetType; failure: boolean } | null {
  const v = raw.trim().toLowerCase()
  if (!v) return { type: 'working', failure: false }
  if (/^(w|wu|warm ?up|warmup|warm-up|aufwärm\w*|aufwaerm\w*|warm)$/.test(v)) return { type: 'warmup', failure: false }
  if (/^(d|drop|dropset|drop set|drop-set|dropsatz)$/.test(v)) return { type: 'drop', failure: false }
  if (/^(f|failure|fail|versagen|bis versagen)$/.test(v)) return { type: 'working', failure: true }
  if (/rest|pause/.test(v)) return null
  return { type: 'working', failure: false }
}

/** Wert positiv und plausibel? Sonst null. */
export function pos(n: number | null, max = Infinity): number | null {
  return n != null && Number.isFinite(n) && n > 0 && n <= max ? n : null
}

/** Ein Satz ist nur brauchbar, wenn er Wdh., Zeit oder Strecke hat. */
export function hasData(s: ImportSet): boolean {
  return (s.reps ?? 0) > 0 || (s.seconds ?? 0) > 0 || (s.meters ?? 0) > 0
}

/** Trainings nach Schlüssel sammeln, Reihenfolge der Datei behalten, aufsteigend nach Datum sortieren. */
export class WorkoutGroups {
  private map = new Map<string, ImportWorkout>()

  get(key: string, init: () => Omit<ImportWorkout, 'sets'>): ImportWorkout {
    let w = this.map.get(key)
    if (!w) {
      w = { ...init(), sets: [] }
      this.map.set(key, w)
    }
    return w
  }

  list(): ImportWorkout[] {
    return [...this.map.values()]
      .filter((w) => w.sets.length > 0)
      .sort((a, b) => a.date.localeCompare(b.date) || (a.time ?? '').localeCompare(b.time ?? ''))
  }
}

/** Kurz und ohne Steuerzeichen (Namen/Notizen aus fremden Dateien). */
export function clean(s: string, max = 200): string | null {
  const t = s
    .replace(/[\u0000-\u001f\u007f]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  return t ? t.slice(0, max) : null
}

/** Notizen dürfen Zeilenumbrüche behalten. */
export function cleanNote(s: string, max = 1000): string | null {
  const t = s
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0009\u000b-\u001f\u007f]+/g, ' ')
    .trim()
  return t ? t.slice(0, max) : null
}
