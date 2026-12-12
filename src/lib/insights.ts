// Erkenntnisse: kurze Aussagen aus Daten, die schon da sind (Uhr, Training, Gewicht, Essen).
// Jede Erkenntnis erscheint nur, wenn die Daten dafür reichen – sonst fehlt sie einfach.
// Texte: einfache Sätze mit Zahl und Zeitraum („Diese Woche 6:10 h Schlaf pro Nacht – 50 Min weniger als sonst“),
// darunter eine kurze Zeile, was das heißt oder was du tun kannst. „Sonst“ = dein Schnitt der letzten 4 Wochen.
// Reine Logik, getestet in insights.test.ts.

import { activityLoad, baseline, readiness, type Readiness } from './health'
import { shiftDate, actDay } from './day'
import type { HealthActivity, HealthDaily, HealthSleep } from '../types'

export type InsightGroup = 'sleep' | 'training' | 'daily' | 'body' | 'energy'

/** good = echte Bewertung „gut“ (grün), hint = Hinweis (gold), neutral = nur Information */
export type InsightTone = 'good' | 'hint' | 'neutral'

/** Richtung der Veränderung gegenüber sonst (Pfeil hoch/runter/gleich) */
export type InsightTrend = 'up' | 'down' | 'flat'

export type InsightIcon =
  | 'load'
  | 'heart'
  | 'hrv'
  | 'vo2'
  | 'age'
  | 'sleep'
  | 'clock'
  | 'calendar'
  | 'steps'
  | 'zap'
  | 'flame'
  | 'link'
  | 'mind'

/** Ein Wert im Vergleich „du gegen sonst“ (Zahl für die Balkenlänge, Text zum Anzeigen) */
export interface InsightPoint {
  label: string
  value: number
  text: string
}

export interface Insight {
  id: string
  group: InsightGroup
  /** Symbol, wenn es keine Richtung gibt */
  icon: InsightIcon
  /** Überschrift: einfache Aussage mit Zahl und Zeitraum */
  title: string
  /** eine kurze Zeile: was das heißt oder was du tun kannst */
  sub: string
  /** Erklärung hinter dem (i): wie gerechnet, welche Daten */
  info: string
  tone: InsightTone
  /** höher = wichtiger (Reihenfolge, die wichtigste kommt in die Hauptkarte) */
  priority: number
  /** Pfeil hoch/runter/gleich – fehlt bei Zustands-Erkenntnissen (z. B. Fitnessalter) */
  trend?: InsightTrend
  /** zwei Werte als Balken: a = du (jetzt), b = Vergleich (sonst, Ziel …) */
  compare?: { a: InsightPoint; b: InsightPoint }
}

export const INSIGHT_GROUPS: { key: InsightGroup; label: string }[] = [
  { key: 'sleep', label: 'Schlaf' },
  { key: 'training', label: 'Training' },
  { key: 'daily', label: 'Alltag' },
  { key: 'body', label: 'Körper' },
  { key: 'energy', label: 'Ernährung' },
]

export const groupLabel = (g: InsightGroup) => INSIGHT_GROUPS.find((x) => x.key === g)?.label ?? ''

/** Ein Satz für die leere Seite: ab wann es Erkenntnisse gibt. */
export function insightsEmptyText(hasWatch: boolean, nutrition = true): string {
  if (hasWatch) return 'Erste Erkenntnisse gibt es nach etwa 1 Woche mit deiner Uhr.'
  return nutrition
    ? 'Erste Erkenntnisse gibt es nach 2 Wochen mit Essen und Gewicht oder 3 Wochen Training.'
    : 'Erste Erkenntnisse gibt es nach 3 Wochen Training.'
}

// ---------- Hilfen ----------

const DAY_MS = 86400000
const dayNum = (date: string) => {
  const [y, m, d] = date.split('-').map(Number)
  return Math.round(Date.UTC(y, m - 1, d) / DAY_MS)
}
const daysBetween = (a: string, b: string) => dayNum(b) - dayNum(a)
const mean = (v: readonly number[]) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : NaN)
const de = (v: number, d = 0) => v.toLocaleString('de-DE', { maximumFractionDigits: d, minimumFractionDigits: 0 })
/** Wochentag 0 = Sonntag (unabhängig von der Zeitzone) */
const weekday = (date: string) => new Date(dayNum(date) * DAY_MS).getUTCDay()
const WEEKDAY = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag']
const actDate = (a: Pick<HealthActivity, 'started_at'>) => actDay(a.started_at)
const inWindow = (date: string, from: string, to: string) => date >= from && date <= to
const roundTo = (v: number, step: number) => Math.round(v / step) * step
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

/** Dauer wie „6:10 h“ (erst auf ganze Minuten runden – nie „0:60 h“). */
export function clockText(min: number): string {
  const m = Math.round(min)
  return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')} h`
}

/** Unterschied in Minuten: „50 Min“, „1 h“, „1:10 h“ (ohne Vorzeichen). */
export function minText(min: number): string {
  const m = Math.round(Math.abs(min))
  if (m < 60) return `${m} Min`
  return m % 60 === 0 ? `${m / 60} h` : clockText(m)
}

/** Uhrzeit aus Minuten seit 18 Uhr, auf `step` Minuten gerundet: „22:50“, „0:15“. */
function clockOfDay(minSince18: number, step = 5): string {
  const abs = (((roundTo(minSince18, step) + 18 * 60) % 1440) + 1440) % 1440
  return `${Math.floor(abs / 60)}:${String(abs % 60).padStart(2, '0')}`
}

// ---------- Belastung (diese Woche gegen sonst) ----------

/** Belastungspunkte je Arbeitssatz Krafttraining: 20 Sätze ≈ 50 ≈ 50 min lockerer Lauf (activityLoad). */
export const STRENGTH_LOAD_PER_SET = 2.5

/** Belastung je Tag aus Ausdauer-Einheiten (Dauer × Puls) und Kraft-Arbeitssätzen. */
export function dailyLoad(
  activities: readonly Pick<HealthActivity, 'started_at' | 'duration_s' | 'avg_hr'>[],
  strengthSetDates: readonly string[],
  maxHr = 190,
): Map<string, number> {
  const out = new Map<string, number>()
  for (const a of activities) out.set(actDate(a), (out.get(actDate(a)) ?? 0) + activityLoad(a, maxHr))
  for (const d of strengthSetDates) out.set(d, (out.get(d) ?? 0) + STRENGTH_LOAD_PER_SET)
  return out
}

export interface LoadRatio {
  /** Ø Belastung pro Tag, letzte 7 Tage */
  acute: number
  /** Ø Belastung pro Tag, letzte 28 Tage */
  chronic: number
  ratio: number
  status: 'high' | 'rising' | 'ok' | 'low'
}

/**
 * Akut-zu-chronisch-Verhältnis: Ø der letzten 7 Tage geteilt durch Ø der letzten 28 Tage.
 * Braucht mind. 21 Tage Verlauf und 4 Trainingstage in 28 Tagen.
 * > 1,5 zu schneller Anstieg (Verletzungsrisiko), 0,8–1,3 gutes Maß, < 0,8 Form baut ab.
 */
export function loadRatio(load: ReadonlyMap<string, number>, today: string): LoadRatio | null {
  const dates = [...load.keys()].filter((d) => d <= today && load.get(d)! > 0)
  if (!dates.length) return null
  const first = dates.reduce((a, b) => (a < b ? a : b))
  if (daysBetween(first, today) < 21) return null
  const from28 = shiftDate(today, -27)
  const from7 = shiftDate(today, -6)
  const in28 = dates.filter((d) => d >= from28)
  if (in28.length < 4) return null
  const sum = (from: string) => dates.filter((d) => d >= from).reduce((s, d) => s + load.get(d)!, 0)
  const acute = sum(from7) / 7
  const chronic = sum(from28) / 28
  if (chronic <= 0) return null
  const ratio = Math.round((acute / chronic) * 100) / 100
  const status = ratio > 1.5 ? 'high' : ratio > 1.3 ? 'rising' : ratio >= 0.8 ? 'ok' : 'low'
  return { acute, chronic, ratio, status }
}

function loadInsight(r: LoadRatio): Insight {
  const pct = Math.round((r.acute / r.chronic - 1) * 100)
  const base = {
    id: 'load',
    group: 'training' as const,
    icon: 'load' as const,
    trend: (pct >= 5 ? 'up' : pct <= -5 ? 'down' : 'flat') as InsightTrend,
    info: 'Verglichen wird, wie viel du in den letzten 7 Tagen trainiert hast, mit deinem Schnitt der letzten 4 Wochen. Kraft zählt nach Arbeitssätzen, Ausdauer (mit Uhr) nach Dauer und Puls. Bis etwa 30 % mehr ist ein gutes Maß. Wer viel schneller steigert, riskiert Verletzungen.',
  }
  const more = `Diese Woche ${pct} % mehr trainiert als sonst`
  if (r.acute <= 0)
    return {
      ...base,
      title: '7 Tage ohne Training',
      sub: 'Pause ist okay – nur nicht zu lange.',
      tone: 'hint',
      priority: 60,
    }
  if (r.status === 'high')
    return { ...base, title: more, sub: 'Großer Sprung – plan einen Ruhetag ein.', tone: 'hint', priority: 90 }
  if (r.status === 'rising')
    return { ...base, title: more, sub: 'Steigere dich erst mal nicht weiter.', tone: 'neutral', priority: 50 }
  if (r.status === 'low')
    return {
      ...base,
      title: `Diese Woche ${-pct} % weniger trainiert als sonst`,
      sub: 'Kurz okay – auf Dauer baut die Form ab.',
      tone: 'hint',
      priority: 60,
    }
  if (pct <= -5)
    return {
      ...base,
      title: `Diese Woche ${-pct} % weniger trainiert als sonst`,
      sub: 'Etwas lockerer – das passt.',
      tone: 'neutral',
      priority: 30,
    }
  return {
    ...base,
    title: pct >= 5 ? more : 'Diese Woche so viel trainiert wie im 4-Wochen-Schnitt',
    sub: 'Gutes Maß – so wirst du stetig fitter.',
    tone: 'good',
    priority: 40,
  }
}

// ---------- VO₂max & Fitnessalter ----------

/**
 * Durchschnittliche VO₂max (ml/kg/min) gesunder Erwachsener nach Alter – gerundet nach der
 * HUNT-Fitness-Studie (Norwegen, Grundlage des NTNU-„Fitnessalters“, Nes et al.).
 * Stützpunkte: Alter (Mitte der Altersgruppe 20–29, 30–39 …) → Mittelwert.
 */
export const VO2_NORM: Record<'m' | 'f', [number, number][]> = {
  m: [
    [25, 54],
    [35, 49],
    [45, 47],
    [55, 43],
    [65, 39],
    [75, 35],
  ],
  f: [
    [25, 43],
    [35, 40],
    [45, 38],
    [55, 34],
    [65, 31],
    [75, 28],
  ],
}

/**
 * Fitnessalter: das Alter, in dem deine VO₂max dem Durchschnitt entspricht (lineare Interpolation
 * zwischen den Stützpunkten in VO2_NORM, begrenzt auf 20–80). null ohne Geschlecht/Alter.
 */
export function fitnessAge(vo2: number, sex: string | null | undefined, age: number | null | undefined): number | null {
  const key = sex === 'm' || sex === 'male' ? 'm' : sex === 'f' || sex === 'female' ? 'f' : null
  if (!key || !age || age < 16 || !(vo2 > 0)) return null
  const t = VO2_NORM[key]
  // Werte fallen mit dem Alter → über die Steigung der Nachbarpunkte (auch außerhalb) interpolieren
  let i = 0
  while (i < t.length - 2 && vo2 < t[i + 1][1]) i++
  const [a1, v1] = t[i]
  const [a2, v2] = t[i + 1]
  const ageAt = a1 + ((vo2 - v1) * (a2 - a1)) / (v2 - v1)
  return Math.round(Math.min(80, Math.max(20, ageAt)))
}

export interface Vo2Trend {
  latest: number
  latestDate: string
  /** Veränderung gegenüber ca. 90 Tagen vorher (null ohne Vergleichswert) */
  delta: number | null
  /** Tage zwischen Vergleichswert und letztem Wert (null ohne Vergleichswert) */
  gapDays: number | null
}

/** Letzter VO₂max-Wert (max. 60 Tage alt) und Veränderung zu einem Wert 60–120 Tage davor. */
export function vo2Trend(daily: readonly Pick<HealthDaily, 'date' | 'vo2max'>[], today: string): Vo2Trend | null {
  const pts = daily
    .filter((d) => d.vo2max != null && d.vo2max > 0 && d.date <= today)
    .sort((a, b) => (a.date < b.date ? -1 : 1))
  if (!pts.length) return null
  const last = pts[pts.length - 1]
  if (daysBetween(last.date, today) > 60) return null
  // Vergleichswert: der Wert, der 90 Tagen vorher am nächsten liegt (zwischen 60 und 120 Tagen)
  const cands = pts.filter((p) => {
    const gap = daysBetween(p.date, last.date)
    return gap >= 60 && gap <= 120
  })
  const ref = cands.length
    ? cands.reduce((b, p) =>
        Math.abs(daysBetween(p.date, last.date) - 90) < Math.abs(daysBetween(b.date, last.date) - 90) ? p : b,
      )
    : null
  return {
    latest: last.vo2max!,
    latestDate: last.date,
    delta: ref ? Math.round((last.vo2max! - ref.vo2max!) * 10) / 10 : null,
    gapDays: ref ? daysBetween(ref.date, last.date) : null,
  }
}

const VO2_INFO =
  'VO₂max ist die Menge Sauerstoff, die dein Körper bei voller Belastung nutzen kann – der beste Einzelwert für Ausdauer. Deine Uhr schätzt sie. Sie steigt mit regelmäßigem Ausdauertraining, besonders mit Intervallen.'

/** Fitnessalter (mit Geschlecht und Alter) – sonst nur die Veränderung der Ausdauer, wenn es eine gibt. */
function fitnessInsight(v: Vo2Trend, sex: string | null | undefined, age: number | null | undefined): Insight | null {
  const months = v.gapDays != null ? Math.max(2, Math.round(v.gapDays / 30)) : null
  const fa = fitnessAge(v.latest, sex, age)
  if (fa != null && age) {
    const diff = fa - age
    const refFa = v.delta != null ? fitnessAge(v.latest - v.delta, sex, age) : null
    const change = refFa != null ? fa - refFa : 0
    const tone: InsightTone = diff <= -3 || fa <= 20 ? 'good' : diff >= 3 ? 'hint' : 'neutral'
    return {
      id: 'fitness-age',
      group: 'body',
      icon: 'age',
      title:
        fa <= 20
          ? `Aktuell fit wie mit unter 20 – du bist ${age}`
          : diff === 0
            ? `Aktuell fit wie mit ${fa} – genau dein Alter`
            : `Aktuell fit wie mit ${fa} – du bist ${age}`,
      sub:
        change !== 0 && months
          ? `In ${months} Monaten ${plural(Math.abs(change), 'Jahr', 'Jahre')} ${change < 0 ? 'jünger' : 'älter'} geworden.`
          : tone === 'good'
            ? 'Stark – Ausdauer hält dich jung.'
            : tone === 'hint'
              ? 'Ausdauertraining macht dich jünger.'
              : 'Passt zu deinem Alter.',
      info: `Dein Fitnessalter ist das Alter, in dem deine VO₂max (${de(v.latest, 1)}) dem Durchschnitt entspricht – nach Werten der norwegischen HUNT-Fitness-Studie. ${VO2_INFO} Nur eine grobe Einordnung, keine Diagnose.`,
      tone,
      priority: 35,
      compare: {
        a: { label: 'Fitnessalter', value: fa, text: fa <= 20 ? 'unter 20' : `${fa} Jahre` },
        b: { label: 'Dein Alter', value: age, text: `${age} Jahre` },
      },
    }
  }
  const d = v.delta
  if (d == null || Math.abs(d) < 1 || !months) return null
  const pct = Math.round((Math.abs(d) / (v.latest - d)) * 100)
  return {
    id: 'vo2',
    group: 'body',
    icon: 'vo2',
    trend: d > 0 ? 'up' : 'down',
    title: `Ausdauer in ${months} Monaten ${pct} % ${d > 0 ? 'besser' : 'schlechter'}`,
    sub: d > 0 ? 'Dein Ausdauertraining wirkt.' : 'Mehr Ausdauer, z. B. Intervalle, hilft.',
    info: `Gemessen an deiner VO₂max: jetzt ${de(v.latest, 1)}, vor ${months} Monaten ${de(v.latest - d, 1)}. ${VO2_INFO}`,
    tone: d > 0 ? 'good' : 'hint',
    priority: 50,
  }
}

// ---------- Ruhepuls & HRV: letzte 14 Tage gegen sonst ----------

export interface VitalTrend {
  /** Ø der letzten 14 Tage */
  recent: number
  /** Ø „sonst“: die 4 Wochen davor */
  base: number
  /** recent − base (absolut) */
  diff: number
  /** in % von base */
  pct: number
}

/**
 * Schnitt der letzten 14 Tage gegen den Schnitt der 4 Wochen davor („sonst“).
 * Mind. 7 Werte in den 14 Tagen und 10 Werte in den 4 Wochen davor.
 */
export function vitalTrend(
  daily: readonly HealthDaily[],
  key: 'resting_hr' | 'hrv_ms',
  today: string,
): VitalTrend | null {
  const from14 = shiftDate(today, -13)
  const fromBase = shiftDate(from14, -28)
  const vals = (from: string, to: string) =>
    daily.filter((d) => d[key] != null && inWindow(d.date, from, to)).map((d) => d[key] as number)
  const recent = vals(from14, today)
  const base = vals(fromBase, shiftDate(from14, -1))
  if (recent.length < 7 || base.length < 10) return null
  const r = mean(recent)
  const b = mean(base)
  if (!(b > 0)) return null
  return { recent: r, base: b, diff: r - b, pct: ((r - b) / b) * 100 }
}

const beats = (n: number) => plural(n, 'Schlag', 'Schläge')

/** Ruhepuls: nur wenn er sich spürbar verändert hat (gleichbleibend sagt nichts Neues). */
function rhrInsight(t: VitalTrend): Insight | null {
  const n = Math.round(Math.abs(t.diff))
  if (t.diff > -1.5 && t.diff < 2) return null
  const down = t.diff < 0
  return {
    id: 'rhr',
    group: 'body',
    icon: 'heart',
    trend: down ? 'down' : 'up',
    title: `Ruhepuls seit 2 Wochen ${beats(n)} ${down ? 'niedriger' : 'höher'} als sonst`,
    sub: down ? 'Gutes Zeichen: Dein Herz wird fitter.' : 'Stress oder wenig Schlaf? Gönn dir Ruhe.',
    info: `Dein Ruhepuls der letzten 14 Tage (Ø ${Math.round(t.recent)}) im Vergleich zu deinem Schnitt der 4 Wochen davor (Ø ${Math.round(t.base)}). Sinkt er, wird dein Herz fitter. Steigt er länger, stecken oft Stress, wenig Schlaf, zu viel Training oder ein Infekt dahinter.`,
    tone: down ? 'good' : 'hint',
    priority: down ? 45 : 70,
    compare: {
      a: { label: 'Letzte 2 Wochen', value: Math.round(t.recent), text: beats(Math.round(t.recent)) },
      b: { label: 'Sonst', value: Math.round(t.base), text: beats(Math.round(t.base)) },
    },
  }
}

/** HRV: nur bei spürbarer Veränderung. */
function hrvInsight(t: VitalTrend): Insight | null {
  if (t.pct > -7 && t.pct < 5) return null
  const up = t.pct > 0
  return {
    id: 'hrv',
    group: 'body',
    icon: 'hrv',
    trend: up ? 'up' : 'down',
    title: `HRV seit 2 Wochen ${Math.round(Math.abs(t.pct))} % ${up ? 'höher' : 'niedriger'} als sonst`,
    sub: up ? 'Heißt: Du bist gut erholt.' : 'Dir fehlt Erholung – mehr Schlaf hilft.',
    info: `HRV heißt Herzratenvariabilität: wie stark der Abstand zwischen zwei Herzschlägen schwankt. Höher heißt meist: gut erholt. Verglichen werden die letzten 14 Tage (Ø ${Math.round(t.recent)} ms) mit deinem Schnitt der 4 Wochen davor (Ø ${Math.round(t.base)} ms). Vergleiche dich nur mit dir selbst.`,
    tone: up ? 'good' : 'hint',
    priority: up ? 45 : 70,
    compare: {
      a: { label: 'Letzte 2 Wochen', value: Math.round(t.recent), text: `${Math.round(t.recent)} ms` },
      b: { label: 'Sonst', value: Math.round(t.base), text: `${Math.round(t.base)} ms` },
    },
  }
}

// ---------- Schlaf ----------

/**
 * Schlafschuld der letzten 7 Nächte: Summe aus (Bedarf − Schlaf); zu viel Schlaf gleicht aus.
 * Mind. 5 Nächte mit Daten. Positiv = Schuld in Minuten. (Für den Schlafbedarf von heute Nacht.)
 */
export function sleepDebt(
  sleep: readonly Pick<HealthSleep, 'date' | 'asleep_min'>[],
  today: string,
  needMin = 480,
): { debtMin: number; nights: number; avgMin: number } | null {
  const from = shiftDate(today, -6)
  const nights = sleep.filter((n) => inWindow(n.date, from, today) && n.asleep_min > 0)
  if (nights.length < 5) return null
  const debtMin = Math.round(nights.reduce((s, n) => s + (needMin - n.asleep_min), 0))
  return { debtMin, nights: nights.length, avgMin: Math.round(mean(nights.map((n) => n.asleep_min))) }
}

export interface SleepWeek {
  /** Ø Schlaf pro Nacht diese Woche (letzte 7 Nächte) */
  avgMin: number
  nights: number
  /** Ø pro Nacht sonst: die 4 Wochen davor (null bei weniger als 10 Nächten) */
  usualMin: number | null
}

/** Schlaf diese Woche (mind. 5 der letzten 7 Nächte) und sonst (die 4 Wochen davor). */
export function sleepWeek(sleep: readonly Pick<HealthSleep, 'date' | 'asleep_min'>[], today: string): SleepWeek | null {
  const week = sleep.filter((n) => inWindow(n.date, shiftDate(today, -6), today) && n.asleep_min > 0)
  if (week.length < 5) return null
  const before = sleep.filter((n) => inWindow(n.date, shiftDate(today, -34), shiftDate(today, -7)) && n.asleep_min > 0)
  return {
    avgMin: Math.round(mean(week.map((n) => n.asleep_min))),
    nights: week.length,
    usualMin: before.length >= 10 ? Math.round(mean(before.map((n) => n.asleep_min))) : null,
  }
}

function sleepInsight(w: SleepWeek, need: number): Insight {
  const avg = roundTo(w.avgMin, 5)
  const usual = w.usualMin != null ? roundTo(w.usualMin, 5) : null
  const vsUsual = usual != null ? avg - usual : 0
  const short = need - avg
  const byUsual = usual != null && Math.abs(vsUsual) >= 15
  const title =
    `Diese Woche im Schnitt ${clockText(avg)} geschlafen` +
    (byUsual
      ? ` – ${minText(vsUsual)} ${vsUsual < 0 ? 'weniger' : 'mehr'} als sonst`
      : short >= 15
        ? ` – ${minText(short)} unter deinem Ziel`
        : '')
  const tone: InsightTone = short >= 30 ? 'hint' : short < 15 ? 'good' : 'neutral'
  return {
    id: 'sleep-week',
    group: 'sleep',
    icon: 'sleep',
    trend: byUsual ? (vsUsual < 0 ? 'down' : 'up') : undefined,
    title,
    sub:
      short >= 15
        ? `Geh ${short >= 30 ? 30 : 15} Min früher ins Bett – Ziel ${clockText(need)}.`
        : `Genug für dein Ziel von ${clockText(need)}.`,
    info: `„Diese Woche“ heißt: die letzten 7 Nächte (${w.nights} mit Daten). „Sonst“ ist dein Schnitt der 4 Wochen davor${usual != null ? ` (${clockText(usual)})` : ''}. Dein Ziel von ${clockText(need)} stellst du auf der Schlaf-Seite ein. Fehlender Schlaf lässt sich über ein paar Tage mit etwas früher ins Bett aufholen.`,
    tone,
    priority: short >= 60 ? 85 : short >= 30 ? 65 : vsUsual <= -30 ? 45 : short >= 15 ? 40 : 30,
    compare: byUsual
      ? {
          a: { label: 'Diese Woche', value: avg, text: clockText(avg) },
          b: { label: 'Sonst', value: usual!, text: clockText(usual!) },
        }
      : {
          a: { label: 'Diese Woche', value: avg, text: clockText(avg) },
          b: { label: 'Dein Ziel', value: need, text: clockText(need) },
        },
  }
}

/** Minuten seit 18 Uhr (lokal) – so liegen 23:30 und 0:30 nah beieinander. */
function bedMinutes(startAt: string): number {
  const d = new Date(startAt)
  return ((d.getHours() - 18 + 24) % 24) * 60 + d.getMinutes()
}

/** Schwankung der Einschlafzeit (Standardabweichung, min) über die letzten 14 Nächte; mind. 7 Nächte. */
export function bedtimeSpread(
  sleep: readonly Pick<HealthSleep, 'date' | 'start_at'>[],
  today: string,
): { spreadMin: number; avgBed: string; nights: number; bedMin: number } | null {
  const from = shiftDate(today, -13)
  const bed = sleep.filter((n) => inWindow(n.date, from, today)).map((n) => bedMinutes(n.start_at))
  if (bed.length < 7) return null
  const m = mean(bed)
  const sd = Math.sqrt(mean(bed.map((b) => (b - m) ** 2)))
  return { spreadMin: Math.round(sd), avgBed: clockOfDay(m, 1), nights: bed.length, bedMin: m }
}

function bedtimeInsight(s: { spreadMin: number; bedMin: number; nights: number }): Insight {
  const regular = s.spreadMin <= 30
  const wild = s.spreadMin >= 60
  const at = clockOfDay(s.bedMin, regular ? 5 : 15)
  return {
    id: 'bedtime',
    group: 'sleep',
    icon: 'clock',
    title: regular
      ? `Letzte 14 Nächte meist um ${at} Uhr eingeschlafen`
      : `Letzte 14 Nächte zwischen ${clockOfDay(s.bedMin - s.spreadMin, 15)} und ${clockOfDay(s.bedMin + s.spreadMin, 15)} eingeschlafen`,
    sub: regular ? 'Feste Zeiten – gut für deinen Schlaf.' : `Am besten jeden Abend um ${at} ins Bett.`,
    info: `So gleichmäßig bist du in den letzten 14 Nächten eingeschlafen (${s.nights} mit Daten, meist ± ${s.spreadMin} Min um ${clockOfDay(s.bedMin, 5)} Uhr). Feste Zeiten (± 30 Min) stellen die innere Uhr ein – du schläfst schneller ein und wachst erholter auf.`,
    tone: regular ? 'good' : wild ? 'hint' : 'neutral',
    priority: wild ? 55 : regular ? 25 : 15,
  }
}

/**
 * Längste und kürzeste Nacht nach Wochentag (Nacht „auf“ den Aufwach-Tag), letzte 8 Wochen.
 * Mind. 21 Nächte, je Wochentag mind. 2; nur wenn sich beide um ≥ 30 min unterscheiden.
 */
export function sleepByWeekday(
  sleep: readonly Pick<HealthSleep, 'date' | 'asleep_min'>[],
  today: string,
): { best: { day: string; avgMin: number }; worst: { day: string; avgMin: number } } | null {
  const from = shiftDate(today, -55)
  const nights = sleep.filter((n) => inWindow(n.date, from, today) && n.asleep_min > 0)
  if (nights.length < 21) return null
  const by = new Map<number, number[]>()
  for (const n of nights) by.set(weekday(n.date), [...(by.get(weekday(n.date)) ?? []), n.asleep_min])
  const avgs = [...by.entries()]
    .filter(([, v]) => v.length >= 2)
    .map(([d, v]) => ({ day: WEEKDAY[d], avgMin: Math.round(mean(v)) }))
  if (avgs.length < 4) return null
  const best = avgs.reduce((a, b) => (b.avgMin > a.avgMin ? b : a))
  const worst = avgs.reduce((a, b) => (b.avgMin < a.avgMin ? b : a))
  if (best.avgMin - worst.avgMin < 30) return null
  return { best, worst }
}

function weekdayInsight(wd: NonNullable<ReturnType<typeof sleepByWeekday>>): Insight {
  const worst = roundTo(wd.worst.avgMin, 5)
  const best = roundTo(wd.best.avgMin, 5)
  return {
    id: 'sleep-weekday',
    group: 'sleep',
    icon: 'calendar',
    title: `Letzte 8 Wochen: Nacht auf ${wd.worst.day} nur ${clockText(worst)}`,
    sub: `In der Nacht auf ${wd.best.day} ${minText(best - worst)} mehr.`,
    info: 'Dein Schlaf im Schnitt je Nacht der letzten 8 Wochen, sortiert nach dem Tag, an dem du aufwachst. Holst du am Wochenende viel nach, fehlt dir unter der Woche meist Schlaf.',
    tone: 'neutral',
    priority: 20,
    compare: {
      a: { label: `Nacht auf ${wd.worst.day.slice(0, 2)}`, value: worst, text: clockText(worst) },
      b: { label: `Nacht auf ${wd.best.day.slice(0, 2)}`, value: best, text: clockText(best) },
    },
  }
}

// ---------- Aktivität ----------

/** Puls-Anteil vom Maximalpuls ab „moderat“ bzw. „intensiv“ (WHO/ACSM: 64 % bzw. 77 %). */
export const MODERATE_FROM = 0.64
export const VIGOROUS_FROM = 0.77
/** WHO: 150 min moderat pro Woche (intensive Minuten zählen doppelt) */
export const WHO_MINUTES = 150

/**
 * Intensitätsminuten einer Einheit: moderate + 2 × intensive Minuten.
 * Mit Puls-Verlauf sekundengenau, sonst über den Durchschnittspuls, ohne Puls nach Sportart.
 */
export function intensityMinutes(
  a: Pick<HealthActivity, 'type' | 'duration_s' | 'avg_hr'> & { hr_series?: [number, number][] | null },
  maxHr: number,
): { moderate: number; vigorous: number; total: number } {
  let mod = 0
  let vig = 0
  const s = a.hr_series
  if (s && s.length >= 2) {
    for (let i = 1; i < s.length; i++) {
      const dt = s[i][0] - s[i - 1][0]
      if (!(dt > 0 && dt < 600)) continue
      const p = (s[i][1] + s[i - 1][1]) / 2 / maxHr
      if (p >= VIGOROUS_FROM) vig += dt
      else if (p >= MODERATE_FROM) mod += dt
    }
  } else if (a.avg_hr) {
    const p = a.avg_hr / maxHr
    if (p >= VIGOROUS_FROM) vig = a.duration_s
    else if (p >= MODERATE_FROM) mod = a.duration_s
  } else if (a.type === 'run' || a.type === 'swim' || a.type === 'row') vig = a.duration_s
  else mod = a.duration_s
  const moderate = Math.round(mod / 60)
  const vigorous = Math.round(vig / 60)
  return { moderate, vigorous, total: moderate + 2 * vigorous }
}

/** Intensitätsminuten der letzten 7 Tage (inkl. heute). */
export function weeklyIntensity(
  activities: readonly HealthActivity[],
  today: string,
  maxHr: number,
): { total: number; moderate: number; vigorous: number } {
  const from = shiftDate(today, -6)
  return activities
    .filter((a) => inWindow(actDate(a), from, today))
    .map((a) => intensityMinutes(a, maxHr))
    .reduce(
      (s, m) => ({ total: s.total + m.total, moderate: s.moderate + m.moderate, vigorous: s.vigorous + m.vigorous }),
      { total: 0, moderate: 0, vigorous: 0 },
    )
}

function intensityInsight(total: number): Insight {
  const done = total >= WHO_MINUTES
  return {
    id: 'intensity',
    group: 'training',
    icon: 'zap',
    title: done
      ? `Diese Woche ${total} Min Bewegung – Ziel geschafft`
      : `Diese Woche ${total} von ${WHO_MINUTES} Min Bewegung`,
    sub: done
      ? `Empfohlen sind ${WHO_MINUTES} Min pro Woche.`
      : `Noch ${WHO_MINUTES - total} Min – z. B. flott spazieren.`,
    info: `Die WHO empfiehlt pro Woche mindestens ${WHO_MINUTES} Minuten Bewegung, bei der du schneller atmest. Gezählt werden die Einheiten deiner Uhr aus den letzten 7 Tagen ab ${Math.round(MODERATE_FROM * 100)} % deines Maximalpulses – richtig anstrengende Minuten (ab ${Math.round(VIGOROUS_FROM * 100)} %) zählen doppelt. Krafttraining kommt zusätzlich dazu (2× pro Woche).`,
    tone: done ? 'good' : 'neutral',
    priority: done ? 30 : 35,
    compare: {
      a: { label: 'Diese Woche', value: total, text: `${total} Min` },
      b: { label: 'Empfohlen', value: WHO_MINUTES, text: `${WHO_MINUTES} Min` },
    },
  }
}

/**
 * Schritte: Ø der letzten 7 Tage (bis gestern, heute ist noch nicht fertig) gegen Ø der 4 Wochen davor.
 * Jede Woche braucht mind. 4 Tage mit Schritten, davor mind. 2 solche Wochen.
 */
export function stepsTrend(
  daily: readonly Pick<HealthDaily, 'date' | 'steps'>[],
  today: string,
): { recent: number; before: number; pct: number } | null {
  const end = shiftDate(today, -1)
  const weekAvg = (k: number) => {
    const to = shiftDate(end, -7 * k)
    const from = shiftDate(to, -6)
    const v = daily.filter((d) => d.steps != null && d.steps > 0 && inWindow(d.date, from, to)).map((d) => d.steps!)
    return v.length >= 4 ? mean(v) : null
  }
  const recent = weekAvg(0)
  const prev = [weekAvg(1), weekAvg(2), weekAvg(3), weekAvg(4)].filter((v): v is number => v != null)
  if (recent == null || prev.length < 2) return null
  const before = mean(prev)
  if (!(before > 0)) return null
  return { recent: Math.round(recent), before: Math.round(before), pct: Math.round(((recent - before) / before) * 100) }
}

/** Schritte: nur wenn sie sich um mind. 10 % verändert haben. */
function stepsInsight(st: { recent: number; before: number; pct: number }): Insight | null {
  if (Math.abs(st.pct) < 10) return null
  const r = roundTo(st.recent, 100)
  const b = roundTo(st.before, 100)
  const up = st.pct > 0
  if (r === b) return null
  return {
    id: 'steps',
    group: 'daily',
    icon: 'steps',
    trend: up ? 'up' : 'down',
    title: `Diese Woche ${de(r)} Schritte am Tag – ${de(Math.abs(r - b))} ${up ? 'mehr' : 'weniger'} als sonst`,
    sub: up ? 'Weiter so – jeder Schritt zählt.' : 'Ein Spaziergang am Tag gleicht das aus.',
    info: `Deine Schritte pro Tag in den letzten 7 Tagen (bis gestern) im Vergleich zu deinem Schnitt der 4 Wochen davor (${st.pct > 0 ? '+' : '−'}${Math.abs(st.pct)} %). Alltagsbewegung verbraucht oft mehr Energie als das Training.`,
    tone: up ? 'good' : 'hint',
    priority: up ? 30 : 50,
    compare: {
      a: { label: 'Diese Woche', value: r, text: de(r) },
      b: { label: 'Sonst', value: b, text: de(b) },
    },
  }
}

// ---------- Energie: tatsächlicher Verbrauch ----------

/** kcal pro kg Körpergewicht (Fett- und Wassermix, übliche Faustregel) */
export const KCAL_PER_KG = 7700

export interface AdaptiveTdee {
  /** geschätzter Tagesverbrauch (kcal, auf 10 gerundet) */
  tdee: number
  /** Ø gegessen an erfassten Tagen */
  avgIntake: number
  /** Gewichtsänderung im Zeitraum laut Trendlinie (kg) */
  weightChangeKg: number
  /** Gewichtsänderung pro Woche (kg) */
  perWeekKg: number
  days: number
  loggedDays: number
  weighIns: number
  confidence: 'hoch' | 'mittel'
}

/**
 * Tatsächlicher Verbrauch wie bei MacroFactor: Ø Kalorienzufuhr minus Energie aus der
 * Gewichtsänderung (≈ 7700 kcal/kg) pro Tag.
 *   TDEE ≈ Ø gegessen − (Δ Gewicht × 7700) / Tage
 * Zeitraum: die letzten `days` Tage bis gestern (heute ist noch nicht fertig erfasst).
 * Gewichtsänderung über eine Ausgleichsgerade (robust gegen Tagesschwankungen).
 * Braucht: ≥ 14 Tage zwischen erster und letzter Wiegung, ≥ 4 Wiegungen, ≥ 10 erfasste Tage
 * (Tage unter 800 kcal gelten als unvollständig erfasst) und mind. 60 % erfasste Tage.
 *
 * Für ein späteres automatisches Kalorienziel gedacht (siehe Bericht) – ändert selbst nichts.
 */
export function adaptiveTdee(
  intakeByDay: ReadonlyMap<string, number>,
  weights: readonly { date: string; kg: number }[],
  today: string,
  days = 28,
): AdaptiveTdee | null {
  const to = shiftDate(today, -1)
  const from = shiftDate(today, -days)
  const w = weights
    .filter((p) => p.kg > 0 && Number.isFinite(p.kg) && inWindow(p.date, from, to))
    .sort((a, b) => (a.date < b.date ? -1 : 1))
  if (w.length < 4) return null
  const span = daysBetween(w[0].date, w[w.length - 1].date)
  if (span < 14) return null
  // Zeitraum = von der ersten bis zur letzten Wiegung
  const logged = [...intakeByDay.entries()].filter(
    ([d, kcal]) => inWindow(d, w[0].date, w[w.length - 1].date) && kcal >= 800,
  )
  if (logged.length < 10 || logged.length < (span + 1) * 0.6) return null
  // Ausgleichsgerade kg = a + b × Tag
  const xs = w.map((p) => daysBetween(w[0].date, p.date))
  const ys = w.map((p) => p.kg)
  const mx = mean(xs)
  const my = mean(ys)
  const sxx = xs.reduce((s, x) => s + (x - mx) ** 2, 0)
  if (sxx <= 0) return null
  const slope = xs.reduce((s, x, i) => s + (x - mx) * (ys[i] - my), 0) / sxx
  const avgIntake = mean(logged.map(([, k]) => k))
  const tdee = avgIntake - slope * KCAL_PER_KG
  if (!(tdee >= 1200 && tdee <= 5500)) return null
  return {
    tdee: Math.round(tdee / 10) * 10,
    avgIntake: Math.round(avgIntake),
    weightChangeKg: Math.round(slope * span * 100) / 100,
    perWeekKg: Math.round(slope * 7 * 100) / 100,
    days: span + 1,
    loggedDays: logged.length,
    weighIns: w.length,
    confidence: logged.length >= 21 && w.length >= 10 ? 'hoch' : 'mittel',
  }
}

/**
 * kcal je Tag: App-Tagebuch hat Vorrang; nur an Tagen ohne App-Einträge zählen Werte
 * aus anderen Apps (Health Connect). So wird nie doppelt gezählt.
 */
export function mergeIntake(
  appEntries: readonly { date: string; kcal: number }[],
  healthDays: readonly Pick<HealthDaily, 'date' | 'nutrition_kcal'>[] = [],
): Map<string, number> {
  const out = new Map<string, number>()
  for (const e of appEntries) out.set(e.date, (out.get(e.date) ?? 0) + (e.kcal || 0))
  for (const d of healthDays)
    if (!out.has(d.date) && d.nutrition_kcal != null && d.nutrition_kcal > 0) out.set(d.date, d.nutrition_kcal)
  return out
}

/** Ø Gesamtverbrauch laut Uhr (abgeschlossene Tage der letzten 14 Tage, mind. 7). */
export function watchTdee(daily: readonly Pick<HealthDaily, 'date' | 'total_kcal'>[], today: string): number | null {
  const from = shiftDate(today, -14)
  const to = shiftDate(today, -1)
  const v = daily
    .filter((d) => d.total_kcal != null && d.total_kcal > 800 && inWindow(d.date, from, to))
    .map((d) => d.total_kcal!)
  return v.length >= 7 ? Math.round(mean(v) / 10) * 10 : null
}

function tdeeInsight(t: AdaptiveTdee, watch: number | null): Insight {
  const weeks = Math.max(2, Math.round(t.days / 7))
  const eaten = roundTo(t.avgIntake, 10)
  const gap = eaten - t.tdee
  return {
    id: 'tdee',
    group: 'energy',
    icon: 'flame',
    title: `Letzte ${weeks} Wochen ca. ${de(t.tdee)} kcal am Tag verbraucht`,
    sub:
      Math.abs(gap) < 100
        ? 'Du isst etwa so viel – Gewicht bleibt.'
        : gap < 0
          ? `Du isst ${de(-gap)} kcal weniger – Gewicht sinkt.`
          : `Du isst ${de(gap)} kcal mehr – Gewicht steigt.`,
    info: `Gerechnet aus deinem Essen und deinem Gewicht der letzten ${t.days} Tage (${t.loggedDays} Tage erfasst, ${t.weighIns}× gewogen): Ø gegessen ${de(eaten)} kcal, Gewicht ${t.perWeekKg > 0 ? '+' : t.perWeekKg < 0 ? '−' : '±'}${de(Math.abs(t.perWeekKg), 1)} kg pro Woche. 1 kg entspricht etwa 7700 kcal.${watch ? ` Deine Uhr schätzt ${de(watch)} kcal – Uhren liegen oft daneben.` : ''} Je vollständiger du einträgst, desto genauer.`,
    tone: 'neutral',
    priority: 55,
    compare: {
      a: { label: 'Gegessen', value: eaten, text: `${de(eaten)} kcal` },
      b: { label: 'Verbraucht', value: t.tdee, text: `${de(t.tdee)} kcal` },
    },
  }
}

// ---------- Zusammenhänge ----------

/**
 * Tagesform für vergangene Tage nachrechnen (wie auf „Heute“, ohne Ernährung/Zyklus):
 * Schlaf, Tiefschlaf, HRV, Ruhepuls und Belastung der beiden Vortage.
 */
export function readinessHistory(
  daily: readonly HealthDaily[],
  sleep: readonly HealthSleep[],
  load: ReadonlyMap<string, { cardio: number; sets: number }>,
  dates: readonly string[],
  needMin = 480,
): Map<string, number> {
  const out = new Map<string, number>()
  const sleepBy = new Map(sleep.map((s) => [s.date, s]))
  for (const date of dates) {
    const r = readinessOn(date, daily, sleepBy.get(date) ?? null, load, needMin)
    if (r) out.set(date, r.score)
  }
  return out
}

/** Tagesform eines (vergangenen) Tages nur aus Uhr- und Trainingsdaten – null ohne Uhr-Werte. */
export function readinessOn(
  date: string,
  daily: readonly HealthDaily[],
  night: HealthSleep | null,
  load: ReadonlyMap<string, { cardio: number; sets: number }>,
  needMin = 480,
): Readiness | null {
  const d = daily.find((x) => x.date === date)
  const y = load.get(shiftDate(date, -1))
  const b = load.get(shiftDate(date, -2))
  return readiness({
    sleepMin: night?.asleep_min ?? null,
    sleepNeedMin: needMin,
    deepMin: night?.deep_min ?? null,
    hrv: d?.hrv_ms ?? null,
    hrvBaseline: baseline(daily, 'hrv_ms', date),
    restingHr: d?.resting_hr ?? null,
    restingHrBaseline: baseline(daily, 'resting_hr', date),
    cardioLoad: (y?.cardio ?? 0) + (b?.cardio ?? 0) / 2,
    strengthSets: (y?.sets ?? 0) + (b?.sets ?? 0) / 2,
  })
}

/** Belastung je Tag: Ausdauer-Load (Dauer × Puls) und Anzahl Kraft-Arbeitssätze. */
export function loadByDay(
  acts: readonly HealthActivity[],
  setDates: readonly string[],
  maxHr = 190,
): Map<string, { cardio: number; sets: number }> {
  const out = new Map<string, { cardio: number; sets: number }>()
  for (const a of acts) {
    const e = out.get(actDate(a)) ?? { cardio: 0, sets: 0 }
    e.cardio += activityLoad(a, maxHr)
    out.set(actDate(a), e)
  }
  for (const d of setDates) {
    const e = out.get(d) ?? { cardio: 0, sets: 0 }
    e.sets += 1
    out.set(d, e)
  }
  return out
}

/**
 * Vergleich zweier Gruppen von Tagen: Ø Wert an „Ja“-Tagen gegen Ø an „Nein“-Tagen.
 * Mind. `minPairs` Tage insgesamt und je Gruppe 3.
 */
export function pairedDiff(
  pairs: readonly { flag: boolean | null; value: number }[],
  minPairs = 10,
): { yes: number; no: number; diff: number; n: number } | null {
  const ok = pairs.filter((p) => p.flag != null && Number.isFinite(p.value))
  if (ok.length < minPairs) return null
  const yes = ok.filter((p) => p.flag).map((p) => p.value)
  const no = ok.filter((p) => !p.flag).map((p) => p.value)
  if (yes.length < 3 || no.length < 3) return null
  return { yes: mean(yes), no: mean(no), diff: mean(yes) - mean(no), n: ok.length }
}

// ---------- Alles zusammen ----------

export interface InsightInput {
  today: string
  hasWatch: boolean
  activities?: readonly HealthActivity[]
  daily?: readonly HealthDaily[]
  sleep?: readonly HealthSleep[]
  /** Datum je Kraft-Arbeitssatz (ohne Aufwärmsätze) */
  strengthSetDates?: readonly string[]
  weights?: readonly { date: string; kg: number }[]
  /** Essen aus dem App-Tagebuch (nur mit Ernährungs-Bereich) */
  food?: readonly { date: string; kcal: number }[]
  /** Ernährungs-Bereich an (sonst kein Tipp „Essen eintragen“) */
  nutrition?: boolean
  sex?: string | null
  age?: number | null
  sleepNeedMin?: number
  maxHr?: number
}

/** Kurze Nächte (unter 6 h) gegen normale (ab 7 h); null dazwischen. */
const shortNight = (min: number) => (min < 360 ? true : min >= 420 ? false : null)

/** Alle Erkenntnisse, die die Daten hergeben – wichtigste zuerst. */
export function buildInsights(i: InsightInput): Insight[] {
  const out: Insight[] = []
  const push = (x: Insight | null) => x && out.push(x)
  const today = i.today
  const acts = i.activities ?? []
  const daily = i.daily ?? []
  const sleep = i.sleep ?? []
  const sets = i.strengthSetDates ?? []
  const need = i.sleepNeedMin ?? 480
  const maxHr = i.maxHr ?? 190

  // Training: klappt auch ohne Uhr (nur aus den Kraftsätzen), mit Uhr zusätzlich Ausdauer
  const lr = loadRatio(dailyLoad(i.hasWatch ? acts : [], sets, maxHr), today)
  if (lr) out.push(loadInsight(lr))

  if (i.hasWatch) {
    // Körper
    const vo2 = vo2Trend(daily, today)
    if (vo2) push(fitnessInsight(vo2, i.sex, i.age))
    const rhr = vitalTrend(daily, 'resting_hr', today)
    if (rhr) push(rhrInsight(rhr))
    const hrv = vitalTrend(daily, 'hrv_ms', today)
    if (hrv) push(hrvInsight(hrv))

    // Schlaf
    const week = sleepWeek(sleep, today)
    if (week) out.push(sleepInsight(week, need))
    const spread = bedtimeSpread(sleep, today)
    if (spread) out.push(bedtimeInsight(spread))
    const wd = sleepByWeekday(sleep, today)
    if (wd) out.push(weekdayInsight(wd))

    // Alltag
    const st = stepsTrend(daily, today)
    if (st) push(stepsInsight(st))
    // Achtsamkeit (nur wenn eine App Minuten liefert)
    const mindful = daily
      .filter((d) => inWindow(d.date, shiftDate(today, -6), today))
      .reduce((s, d) => s + (d.mindful_min ?? 0), 0)
    if (mindful > 0) {
      out.push({
        id: 'mindful',
        group: 'daily',
        icon: 'mind',
        title: `Diese Woche ${Math.round(mindful)} Min Achtsamkeit`,
        sub: 'Schon 10 Min am Tag senken Stress.',
        info: 'Meditation und Atemübungen der letzten 7 Tage aus anderen Apps (über Health Connect). Schon 10 Minuten am Tag senken Stress und können Schlaf und Erholung verbessern.',
        tone: 'neutral',
        priority: 5,
      })
    }

    // Training: Bewegung nach WHO
    if (acts.some((a) => inWindow(actDate(a), shiftDate(today, -27), today)))
      out.push(intensityInsight(weeklyIntensity(acts, today, maxHr).total))

    // Zusammenhang: kurze Nächte → Tagesform am Morgen danach
    const loadMap = loadByDay(acts, sets, maxHr)
    const sleep60 = sleep.filter((s) => inWindow(s.date, shiftDate(today, -59), today))
    const scores = readinessHistory(
      daily,
      sleep,
      loadMap,
      sleep60.map((s) => s.date),
      need,
    )
    const pd = pairedDiff(
      sleep60
        .filter((s) => scores.has(s.date))
        .map((s) => ({ flag: shortNight(s.asleep_min), value: scores.get(s.date)! })),
    )
    if (pd && pd.diff <= -5) {
      const yes = Math.round(pd.yes)
      const no = Math.round(pd.no)
      out.push({
        id: 'sleep-readiness',
        group: 'sleep',
        icon: 'link',
        trend: 'down',
        title: `Nach Nächten unter 6 h: Tagesform ${no - yes} Punkte niedriger`,
        sub: 'Mehr Schlaf bringt dir am meisten.',
        info: `Deine Tagesform nach Nächten unter 6 Stunden (Ø ${yes}) im Vergleich zu Nächten ab 7 Stunden (Ø ${no}) – ${pd.n} Tage aus den letzten 2 Monaten. Schlaf ist der größte Hebel für deine Erholung.`,
        tone: 'hint',
        priority: 45,
        compare: {
          a: { label: 'Unter 6 h', value: yes, text: `${yes} Punkte` },
          b: { label: 'Ab 7 h', value: no, text: `${no} Punkte` },
        },
      })
    } else {
      // Sonst: kurze Nächte → HRV am Morgen danach (nicht beides – sagt dasselbe)
      const hrvBy = new Map(daily.filter((d) => d.hrv_ms != null).map((d) => [d.date, d.hrv_ms!]))
      const hp = pairedDiff(
        sleep60
          .filter((s) => hrvBy.has(s.date))
          .map((s) => ({ flag: shortNight(s.asleep_min), value: hrvBy.get(s.date)! })),
      )
      if (hp && hp.no > 0 && (hp.diff / hp.no) * 100 <= -5) {
        const yes = Math.round(hp.yes)
        const no = Math.round(hp.no)
        out.push({
          id: 'sleep-hrv',
          group: 'sleep',
          icon: 'link',
          trend: 'down',
          title: `Nach Nächten unter 6 h: HRV ${Math.round((-hp.diff / hp.no) * 100)} % niedriger`,
          sub: 'Heißt: Dein Körper ist weniger erholt.',
          info: `Deine HRV am Morgen nach Nächten unter 6 Stunden (Ø ${yes} ms) im Vergleich zu Nächten ab 7 Stunden (Ø ${no} ms) – ${hp.n} Tage aus den letzten 2 Monaten. Eine niedrigere HRV zeigt: Der Körper ist weniger erholt.`,
          tone: 'hint',
          priority: 40,
          compare: {
            a: { label: 'Unter 6 h', value: yes, text: `${yes} ms` },
            b: { label: 'Ab 7 h', value: no, text: `${no} ms` },
          },
        })
      }
    }
  }

  // Ernährung: klappt auch ohne Uhr (Gewicht + Essen); Werte aus anderen Apps nur mit Uhr-Bereich
  const intake = mergeIntake(i.food ?? [], i.hasWatch ? daily : [])
  const tdee = adaptiveTdee(intake, i.weights ?? [], today)
  const watch = i.hasWatch ? watchTdee(daily, today) : null
  if (tdee) out.push(tdeeInsight(tdee, watch))
  else if (watch) {
    out.push({
      id: 'tdee-watch',
      group: 'energy',
      icon: 'flame',
      title: `Letzte 14 Tage laut Uhr ca. ${de(watch)} kcal am Tag verbraucht`,
      sub:
        i.nutrition === false ? 'Nur eine Schätzung – oft 10–20 % daneben.' : 'Mit Essen und Gewicht wird’s genauer.',
      info: 'Grundumsatz plus Bewegung, wie deine Uhr ihn schätzt. Uhren liegen oft 10–20 % daneben. Trägst du 2 Wochen lang Essen und Gewicht ein, rechnet die App deinen echten Verbrauch aus.',
      tone: 'neutral',
      priority: 15,
    })
  }

  return out.sort((a, b) => b.priority - a.priority)
}

/** Die wichtigsten Erkenntnisse (Hinweise zuerst, dann Bewertungen). */
export function topInsights(list: readonly Insight[], n = 3): Insight[] {
  return [...list].sort((a, b) => b.priority - a.priority).slice(0, n)
}
