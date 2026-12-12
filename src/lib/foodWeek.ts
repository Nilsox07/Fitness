// Reine Logik für die Ernährungs-Auswertung (Woche / Monat / Jahr): Tageswerte, Gewohnheiten je Tag,
// Mahlzeiten-Anteile, häufigste Lebensmittel, Vitamine im Schnitt, Bilanz und Buddys kurzes Fazit.
// Getestet in foodWeek.test.ts.
import { MEALS, type Meal } from '../types'
import type { BuddyMood } from './buddyMood'
import { shiftDate } from './day'
import { lowest, microDay, MICRO_INFO, type MicroDay, type MicroRow, type Micros } from './micros'
import { fmtInt } from './nutritionHome'
import type { Period } from './periods'

export interface StatEntry {
  date: string
  name?: string | null
  kcal: number
  protein: number
  carbs: number
  fat: number
  fiber?: number | null
  sugar?: number | null
  sat_fat?: number | null
  salt?: number | null
  meal?: Meal | null
  micros?: Micros | null
}

export const NUTRIENT_KEYS = ['kcal', 'protein', 'carbs', 'fat', 'fiber', 'sugar', 'sat_fat', 'salt'] as const
export type NutrientKey = (typeof NUTRIENT_KEYS)[number]
export type DayNutrients = Record<NutrientKey, number> & { count: number }

/** Tageswerte aller Nährwerte (inkl. Ballaststoffe, Zucker, Salz) und Anzahl Einträge je Kalendertag. */
export function dayNutrients(entries: readonly StatEntry[] | null | undefined): Map<string, DayNutrients> {
  const m = new Map<string, DayNutrients>()
  for (const e of entries ?? []) {
    const d = m.get(e.date) ?? {
      kcal: 0,
      protein: 0,
      carbs: 0,
      fat: 0,
      fiber: 0,
      sugar: 0,
      sat_fat: 0,
      salt: 0,
      count: 0,
    }
    for (const k of NUTRIENT_KEYS) d[k] += Number(e[k]) || 0
    d.count++
    m.set(e.date, d)
  }
  return m
}

/** Ø je Tag über `dates` (Tage ohne Werte zählen als 0); null ohne Tage. */
export function averageNutrients(
  days: ReadonlyMap<string, DayNutrients>,
  dates: readonly string[],
): Record<NutrientKey, number> | null {
  if (!dates.length) return null
  const out = { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, sugar: 0, sat_fat: 0, salt: 0 }
  for (const d of dates) {
    const v = days.get(d)
    if (v) for (const k of NUTRIENT_KEYS) out[k] += v[k]
  }
  for (const k of NUTRIENT_KEYS) out[k] = out[k] / dates.length
  return out
}

// ---------------------------------------------------------------------------------------------
// Gewohnheiten (erfasst, Eiweiß, Trinken) als Felder je Tag bzw. je Monat

export interface HabitCell {
  /** Tag (YYYY-MM-DD), im Jahr der Monat (YYYY-MM) */
  key: string
  /** 0–1 = Anteil geschafft; null = zählt nicht (Zukunft oder vor dem ersten Eintrag) */
  value: number | null
  /** enthält heute (läuft noch) */
  today: boolean
}

export interface Habit {
  /** geschaffte Tage */
  hits: number
  /** gezählte Tage: abgeschlossene Tage, heute erst wenn schon geschafft */
  days: number
  cells: HabitCell[]
}

/**
 * Eine Gewohnheit über den Zeitraum: Woche/Monat ein Feld je Tag, Jahr ein Feld je Monat (Anteil der Tage).
 * Heute zählt erst mit, wenn es schon geschafft ist. Tage vor `since` (erster Eintrag überhaupt) zählen nicht.
 */
export function habit(opts: {
  period: Period
  start: string
  end: string
  today: string
  since?: string | null
  hit: (date: string) => boolean
}): Habit {
  const { period, start, end, today, since, hit } = opts
  let hits = 0
  let days = 0
  const dayCells: (HabitCell & { counted: boolean; ok: boolean })[] = []
  for (let d = start; d <= end; d = shiftDate(d, 1)) {
    const active = d <= today && (!since || d >= since)
    const ok = active && hit(d)
    const counted = active && (d < today || ok)
    if (counted) {
      days++
      if (ok) hits++
    }
    dayCells.push({ key: d, value: active ? (ok ? 1 : 0) : null, today: d === today, counted, ok })
  }
  if (period !== 'year') return { hits, days, cells: dayCells.map(({ key, value, today }) => ({ key, value, today })) }

  const months = new Map<string, typeof dayCells>()
  for (const c of dayCells) {
    const k = c.key.slice(0, 7)
    const list = months.get(k)
    if (list) list.push(c)
    else months.set(k, [c])
  }
  const cells = [...months.entries()].map(([key, list]) => {
    const active = list.some((c) => c.value !== null)
    const counted = list.filter((c) => c.counted)
    const ok = counted.filter((c) => c.ok).length
    return {
      key,
      value: !active ? null : counted.length ? ok / counted.length : 0,
      today: list.some((c) => c.today),
    }
  })
  return { hits, days, cells }
}

const WD = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa']
const weekday = (date: string) => {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(y, m - 1, d).getDay()
}

/** Beschriftung unter den Feldern: Wochentage, im Monat 1./8./15./22./29., im Jahr Monatsbuchstaben. */
export function habitAxis(period: Period, cells: readonly HabitCell[]): string[] {
  if (period === 'year') return cells.map((c) => 'JFMAMJJASOND'[Number(c.key.slice(5, 7)) - 1] ?? '')
  if (period === 'week') return cells.map((c) => WD[weekday(c.key)])
  return cells.map((c) => {
    const d = Number(c.key.slice(8, 10))
    return d % 7 === 1 ? String(d) : ''
  })
}

/** Aufeinanderfolgende geschaffte Tage bis heute (heute noch offen → ab gestern). */
export function streak(hit: (date: string) => boolean, today: string, since?: string | null): number {
  let d = hit(today) ? today : shiftDate(today, -1)
  let s = 0
  while ((!since || d >= since) && hit(d) && s < 3660) {
    s++
    d = shiftDate(d, -1)
  }
  return s
}

// ---------------------------------------------------------------------------------------------
// Mahlzeiten

export const MEAL_NAME: Record<Meal, string> = {
  breakfast: 'Frühstück',
  lunch: 'Mittagessen',
  dinner: 'Abendessen',
  snack: 'Snacks',
}

export interface MealShare {
  meal: Meal
  label: string
  /** Ø kcal je Tag */
  kcal: number
  /** Anteil in % (Summe 100) */
  pct: number
}

/** Ganzzahlige Prozente mit Summe 100 (Verfahren des größten Rests). */
export function percentages(values: readonly number[]): number[] {
  const clean = values.map((v) => (Number.isFinite(v) && v > 0 ? v : 0))
  const total = clean.reduce((s, v) => s + v, 0)
  if (!(total > 0)) return clean.map(() => 0)
  const raw = clean.map((v) => (v / total) * 100)
  const out = raw.map(Math.floor)
  let rest = 100 - out.reduce((s, v) => s + v, 0)
  const order = raw.map((r, i) => [r - Math.floor(r), i] as const).sort((a, b) => b[0] - a[0])
  for (const [, i] of order) {
    if (rest <= 0) break
    out[i]++
    rest--
  }
  return out
}

/** Anteil der Kalorien je Mahlzeit über `dates` (ohne Mahlzeit = Snack); null ohne Kalorien. */
export function mealSplit(
  entries: readonly Pick<StatEntry, 'date' | 'kcal' | 'meal'>[],
  dates: readonly string[],
): MealShare[] | null {
  const set = new Set(dates)
  const sum: Record<Meal, number> = { breakfast: 0, lunch: 0, dinner: 0, snack: 0 }
  for (const e of entries) {
    if (!set.has(e.date)) continue
    const meal: Meal = e.meal && MEALS.includes(e.meal) ? e.meal : 'snack'
    sum[meal] += Math.max(0, Number(e.kcal) || 0)
  }
  const pct = percentages(MEALS.map((m) => sum[m]))
  if (!set.size || pct.every((p) => p === 0)) return null
  return MEALS.map((meal, i) => ({ meal, label: MEAL_NAME[meal], kcal: Math.round(sum[meal] / set.size), pct: pct[i] }))
}

/** Kurzer Hinweis zur Verteilung: größte Abweichung vom Plan (ab 10 Prozentpunkten), sonst null. */
export function mealHint(rows: readonly MealShare[] | null, plan: Record<Meal, number>): string | null {
  if (!rows) return null
  const worst = [...rows]
    .map((r) => ({ ...r, diff: r.pct - (Number(plan[r.meal]) || 0) }))
    .sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff))[0]
  if (!worst || Math.abs(worst.diff) < 10) return null
  return `${worst.label}: ${worst.pct} % statt ${Number(plan[worst.meal]) || 0} % geplant`
}

// ---------------------------------------------------------------------------------------------
// Häufigste Lebensmittel

export interface TopFood {
  name: string
  count: number
  kcal: number
  /** Anteil an allen kcal der Einträge, 0–1 */
  share: number
}

/** Am häufigsten eingetragen (gleicher Name, Groß-/Kleinschreibung egal); bei Gleichstand mehr kcal zuerst. */
export function topFoods(entries: readonly Pick<StatEntry, 'name' | 'kcal'>[], n = 5): TopFood[] {
  const groups = new Map<string, { names: Map<string, number>; count: number; kcal: number }>()
  let total = 0
  for (const e of entries) {
    const kcal = Math.max(0, Number(e.kcal) || 0)
    total += kcal
    const name = (e.name ?? '').trim().replace(/\s+/g, ' ')
    if (!name) continue
    const key = name.toLocaleLowerCase('de-DE')
    const g = groups.get(key) ?? { names: new Map<string, number>(), count: 0, kcal: 0 }
    g.count++
    g.kcal += kcal
    g.names.set(name, (g.names.get(name) ?? 0) + 1)
    groups.set(key, g)
  }
  return [...groups.values()]
    .map((g) => ({
      // häufigste Schreibweise
      name: [...g.names.entries()].sort((a, b) => b[1] - a[1])[0][0],
      count: g.count,
      kcal: Math.round(g.kcal),
      share: total > 0 ? g.kcal / total : 0,
    }))
    .sort((a, b) => b.count - a.count || b.kcal - a.kcal || a.name.localeCompare(b.name, 'de'))
    .slice(0, n)
}

// ---------------------------------------------------------------------------------------------
// Vitamine & Mineralstoffe im Schnitt

export interface MicroAverage extends MicroDay {
  /** Tage mit Vitamin-Daten */
  days: number
}

/**
 * Ø Vitamine je Tag über die Tage mit Daten. `coverage` = Anteil der kcal aller Tage, die Vitamin-Daten
 * haben (niedrig → Werte eher zu klein). null ohne einen Eintrag mit Daten.
 */
export function microAverage(
  entries: readonly Pick<StatEntry, 'date' | 'kcal' | 'micros'>[],
  dates: readonly string[],
  sex: 'm' | 'f' | null,
): MicroAverage | null {
  const set = new Set(dates)
  const byDay = new Map<string, { kcal: number; micros?: Micros | null }[]>()
  let total = 0
  let withData = 0
  for (const e of entries) {
    if (!set.has(e.date)) continue
    const kcal = Math.max(0, Number(e.kcal) || 0)
    total += kcal
    if (e.micros && Object.keys(e.micros).length) withData += kcal
    const list = byDay.get(e.date)
    if (list) list.push({ kcal, micros: e.micros })
    else byDay.set(e.date, [{ kcal, micros: e.micros }])
  }
  const days = [...byDay.values()].map((list) => microDay(list, sex)).filter((d): d is MicroDay => d !== null)
  if (!days.length) return null
  const rows: MicroRow[] = days[0].rows.map((r, i) => {
    const amount = days.reduce((s, d) => s + d.rows[i].amount, 0) / days.length
    return { ...r, amount: Math.round(amount * 10) / 10, share: r.target > 0 ? amount / r.target : 0 }
  })
  return { rows, coverage: total > 0 ? Math.min(1, withData / total) : 1, days: days.length }
}

/** Knappe Werte für den Hinweis – nur, wenn genug Einträge Vitamin-Daten haben (sonst wäre alles „knapp“). */
export function lowMicros(m: MicroDay | null, n = 2): MicroRow[] {
  if (!m || m.coverage < 0.5) return []
  return lowest(m, n)
}

/** Gute Quellen für die knappen Werte: je Wert die ersten zwei, ohne Doppelte, höchstens `max`. */
export function microSources(low: readonly Pick<MicroRow, 'key'>[], max = 4): string[] {
  const out: string[] = []
  for (const r of low)
    for (const s of MICRO_INFO[r.key].sources.split(', ').slice(0, 2)) if (!out.includes(s)) out.push(s)
  return out.slice(0, max)
}

// ---------------------------------------------------------------------------------------------
// Kalorien: Bilanz und Wochenende

/** Summe aus gegessen minus Ziel über Tage mit Ziel; null, wenn kein Tag ein Ziel hat. */
export function kcalBalance(days: readonly { kcal: number; target: number }[]): number | null {
  const withTarget = days.filter((d) => d.target > 0)
  if (!withTarget.length) return null
  return Math.round(withTarget.reduce((s, d) => s + d.kcal - d.target, 0))
}

/** Ø kcal am Wochenende (Sa/So) minus Ø unter der Woche; null bei zu wenig Tagen. */
export function weekendGap(days: readonly { date: string; kcal: number }[]): number | null {
  const we: number[] = []
  const wd: number[] = []
  for (const d of days) {
    const dow = weekday(d.date)
    ;(dow === 0 || dow === 6 ? we : wd).push(d.kcal)
  }
  if (we.length < 1 || wd.length < 2) return null
  const avg = (a: number[]) => a.reduce((s, v) => s + v, 0) / a.length
  return Math.round(avg(we) - avg(wd))
}

/** Ein Satz zum Wochenende – nur bei deutlichem Unterschied (ab 150 kcal). */
export function weekendLine(gap: number | null): string | null {
  if (gap === null || Math.abs(gap) < 150) return null
  return `Am Wochenende Ø ${fmtInt(Math.abs(gap))} kcal ${gap > 0 ? 'mehr' : 'weniger'} als werktags`
}

// ---------------------------------------------------------------------------------------------
// Zeitraum und Fazit

const MON = ['Jan.', 'Feb.', 'März', 'Apr.', 'Mai', 'Juni', 'Juli', 'Aug.', 'Sep.', 'Okt.', 'Nov.', 'Dez.']

/** „7.–13. Dez.“ bzw. „29. Dez. – 4. Jan.“ */
export function weekRangeLabel(start: string, end: string): string {
  const [, m1, d1] = start.split('-').map(Number)
  const [, m2, d2] = end.split('-').map(Number)
  return m1 === m2 ? `${d1}.–${d2}. ${MON[m2 - 1]}` : `${d1}. ${MON[m1 - 1]} – ${d2}. ${MON[m2 - 1]}`
}

export interface TakeawayInput {
  period: Period
  /** abgeschlossene Tage mit Einträgen */
  n: number
  /** davon im Ziel (±10 %) */
  inTarget: number
  avgKcal: number | null
  avgTarget: number
  logged: Pick<Habit, 'hits' | 'days'>
  /** null = kein Eiweißziel */
  protein: Pick<Habit, 'hits' | 'days'> | null
  meals: readonly MealShare[] | null
  /** Namen knapper Vitamine */
  lowMicros: readonly string[]
}

export interface Takeaway {
  line: string
  mood: BuddyMood
  /** passende Seite beim Antippen */
  to?: string
}

const STRONG: Record<Period, string> = { week: 'Starke Woche', month: 'Starker Monat', year: 'Starkes Jahr' }

/**
 * Buddys Fazit in einem Satz: das Wichtigste zuerst (Lücken, zu viel, Eiweiß, zu wenig, Vitamine, Lob).
 * Ohne abgeschlossenen Tag nichts – das sagt die Hauptkarte schon.
 */
export function foodTakeaway(t: TakeawayInput): Takeaway | null {
  if (t.logged.hits === 0 || t.n === 0) return null

  const missing = t.logged.days - t.logged.hits
  if (missing >= 2 && missing / t.logged.days >= 0.25)
    return {
      line: `${missing} Tage fehlen noch – trag sie nach, dann stimmt dein Schnitt.`,
      mood: 'focus',
      to: '/nutrition',
    }

  const diff = t.avgKcal !== null && t.avgTarget > 0 ? t.avgKcal - t.avgTarget : null
  if (diff !== null && diff > t.avgTarget * 0.1) {
    const snack = t.meals?.find((m) => m.meal === 'snack')
    return {
      line: `Im Schnitt ${fmtInt(diff)} kcal über Ziel${snack && snack.pct >= 25 ? ' – Snacks sind dein größter Hebel.' : '.'}`,
      mood: 'focus',
    }
  }

  const p = t.protein
  if (p && p.days >= 3 && p.hits / p.days < 0.5)
    return {
      line: `Eiweiß klappt an ${p.hits} von ${p.days} Tagen – ein Skyr oder Shake hilft.`,
      mood: 'hungry',
      to: '/nutrition?add=search',
    }

  if (diff !== null && diff < -t.avgTarget * 0.1)
    return { line: `Im Schnitt ${fmtInt(-diff)} kcal unter Ziel – gönn dir ruhig etwas mehr.`, mood: 'hungry' }

  if (t.lowMicros.length)
    return {
      line: `Läuft gut! Nur ${t.lowMicros.join(' und ')} ${t.lowMicros.length > 1 ? 'sind' : 'ist'} noch knapp.`,
      mood: 'happy',
    }

  if (t.n < 3) return { line: 'Guter Start – bleib dran, dann wird dein Schnitt aussagekräftig.', mood: 'cheer' }

  const kcalGood = t.avgTarget > 0 ? t.inTarget / t.n >= 0.6 : true
  const proteinGood = !p || (p.days > 0 && p.hits / p.days >= 0.7)
  if (!kcalGood) return { line: `Im Schnitt passt es – ${t.inTarget} von ${t.n} Tagen lagen im Ziel.`, mood: 'cheer' }
  if (!proteinGood && p) return { line: `Kalorien sitzen – Eiweiß an ${p.hits} von ${p.days} Tagen.`, mood: 'cheer' }
  if (t.avgTarget <= 0) return { line: `${STRONG[t.period]}: ${t.n} Tage sauber erfasst – weiter so!`, mood: 'proud' }
  return { line: `${STRONG[t.period]}: Kalorien${p ? ' und Eiweiß' : ''} sitzen – weiter so!`, mood: 'proud' }
}
