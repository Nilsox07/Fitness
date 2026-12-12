// Zusatzwerte für die Startbildschirm-Widgets (Android): Säulen der Woche, letzte Tage, Gewichtsverlauf.
// Alles optional – fehlt etwas, blendet das Widget die Form aus.

import { shiftDate } from './day'

/** Woche Mo–So für die Säulen im Widget: 2 = trainiert, 1 = noch geplant, 0 = nichts. */
export function weekDaysSnap(week: { date: string; trained: boolean; planned: boolean }[], today: string): number[] {
  return week.map((d) => (d.trained ? 2 : d.planned && d.date >= today ? 1 : 0))
}

/** Werte der letzten 7 Tage bis `day` (ältester zuerst); fehlende Tage zählen 0. Ohne Werte → undefined. */
export function lastSevenDays<T extends { date: string }>(
  rows: T[] | undefined,
  day: string,
  pick: (r: T) => number | null | undefined,
): number[] | undefined {
  const by = new Map((rows ?? []).map((r) => [r.date, Number(pick(r) ?? 0)]))
  const out = Array.from({ length: 7 }, (_, i) => {
    const v = by.get(shiftDate(day, i - 6)) ?? 0
    return Number.isFinite(v) && v > 0 ? Math.round(v) : 0
  })
  return out.some((v) => v > 0) ? out : undefined
}

/** Gewichte der letzten 30 Tage bis `day` (ältestes zuerst, nach Datum sortiert erwartet). */
export function weightTrendSnap(
  weights: { date: string; weight_kg: number | string }[] | undefined,
  day: string,
): number[] | undefined {
  const from = shiftDate(day, -30)
  const out = (weights ?? [])
    .filter((w) => w.date >= from && w.date <= day)
    .map((w) => Number(w.weight_kg))
    .filter((n) => Number.isFinite(n) && n > 0)
    .slice(-30)
  return out.length >= 2 ? out : undefined
}
