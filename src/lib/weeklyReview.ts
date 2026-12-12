// Automatisches Gesamt-Wochenfazit: einmal pro Kalenderwoche (ab Montag) erzeugt,
// als Popup beim Öffnen gezeigt und im Profil einsehbar.
// Reine Logik (Kennzahlen, Uhr-Werte, Vergleich zur Vorwoche) – getestet in weeklyReview.test.ts.

import { estimate1RM, onlyWorking, sessionDates, totalVolume } from './analytics'
import { cardioSummary, hoursText } from './health'
import { shiftDate } from './day'
import type { HealthActivity, HealthDaily, HealthSleep, SetWithDate } from '../types'

const KEY = 'weekly_review'
const SEEN_KEY = 'weekly_review_seen'

/** Version der Kennzahlen: 2 = mit Tagen, Vorwoche und Uhr-Werten. */
export const REVIEW_VERSION = 2

/** Schritt-Ziel pro Tag (wie auf der Vitalwerte-Seite). */
export const STEP_GOAL = 10000

/** Strukturiertes Fazit von der KI (statt Fließtext mit Markdown). */
export interface ReviewData {
  /** Kurze Überschrift, z. B. „Starke Woche – 4 von 4 Trainings!" */
  headline: string
  /** 1–2 Sätze Gesamteindruck */
  summary: string
  training: string
  /** null = Ernährung ausgeblendet */
  nutrition: string | null
  /** 1–2 Sätze zu Schlaf & Erholung (nur mit Uhr; fehlt in alten Fazits) */
  recovery?: string | null
  wins: string[]
  focus: string[]
}

/**
 * Werte der Uhr für die Woche. Nicht jede Uhr liefert alles – jeder Wert ist optional,
 * Fehlendes wird ausgeblendet. Reihen (`…ByDay`) gehen Mo–So, null = keine Messung.
 */
export interface ReviewWatch {
  /** Ø Schritte pro Tag */
  steps?: number | null
  stepsPrev?: number | null
  /** Tage mit mind. STEP_GOAL Schritten */
  stepDays?: number | null
  stepsByDay?: (number | null)[] | null
  /** Ø Schlaf pro Nacht in Minuten */
  sleepMin?: number | null
  sleepPrevMin?: number | null
  /** Nächte mit Messung */
  nights?: number | null
  sleepByDay?: (number | null)[] | null
  sleepGoalMin?: number | null
  /** Nächte mit mind. 90 % des Schlafziels */
  nightsOnGoal?: number | null
  bestNight?: { date: string; min: number } | null
  /** Ø Ruhepuls (bpm) */
  restingHr?: number | null
  restingHrPrev?: number | null
  restingHrByDay?: (number | null)[] | null
  /** Ø HRV (ms) */
  hrv?: number | null
  hrvPrev?: number | null
  /** Ø aktive kcal pro Tag */
  activeKcal?: number | null
  /** Ausdauer-Einheiten (Läufe, Rad, Spaziergänge …) */
  cardioCount?: number | null
  cardioMin?: number | null
  cardioKm?: number | null
  cardioPrevMin?: number | null
}

/** Von der App selbst berechnete Kennzahlen der Woche (keine KI). */
export interface ReviewStats {
  sessions: number
  sessionGoal: number
  volumeKg: number
  prs: number
  daysLogged: number | null
  avgKcal: number | null
  kcalTarget: number | null
  avgProtein: number | null
  proteinTarget: number | null
  /** erste vs. letzte Messung innerhalb der Woche */
  weightDelta: number | null
  // --- ab Version 2 (alte Fazits haben diese Felder nicht) ---
  v?: number
  /** Mo–So: trainiert? */
  days?: boolean[] | null
  /** Vorwoche (null = damals noch keine Daten) */
  prevSessions?: number | null
  prevVolumeKg?: number | null
  /** meisttrainierte Muskelgruppen */
  topMuscles?: string[]
  /** Tage mit erreichtem Eiweißziel */
  proteinDays?: number | null
  /** Tage im Kalorienziel (±10 %) */
  kcalDays?: number | null
  /** kcal je Tag Mo–So (null = nichts eingetragen) */
  kcalByDay?: (number | null)[] | null
  /** Ø Gewicht dieser Woche und der Vorwoche */
  weightAvg?: number | null
  weightPrevAvg?: number | null
  weightByDay?: (number | null)[] | null
  /** Wochen in Folge mit Training */
  streakWeeks?: number | null
  /** null = keine Uhr oder keine Werte */
  watch?: ReviewWatch | null
}

export interface StoredReview {
  weekId: string
  /** Altes Format (Fließtext) – bleibt lesbar */
  text: string
  createdAt: string
  data?: ReviewData
  stats?: ReviewStats
  /** true = festes Fazit ohne KI (kostenlose Version) */
  free?: boolean
  /** ausgewertete Woche, z. B. „30. Nov.–6. Dez.“ (fehlt bei alten Fazits) */
  weekLabel?: string
  /** Montag der ausgewerteten Woche (YYYY-MM-DD) */
  weekStart?: string
}

/** Markdown-Reste (Sternchen, Rauten, Unterstriche) aus altem Fließtext entfernen. */
export function cleanReviewText(text: string): string {
  return text
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/__(.+?)__/g, '$1')
    .replace(/^#{1,6}\s*/gm, '')
    .replace(/^\s*[*-]\s+/gm, '• ')
    .replace(/(^|\s)\*(\S[^*]*?)\*(?=\s|[.,!?]|$)/g, '$1$2')
    .replace(/\*/g, '')
    .trim()
}

/** ISO-Wochen-ID wie "2026-W38". */
export function isoWeekId(d = new Date()): string {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()))
  const day = t.getUTCDay() || 7 // Mo=1 … So=7
  t.setUTCDate(t.getUTCDate() + 4 - day) // Donnerstag der Woche
  const yearStart = new Date(Date.UTC(t.getUTCFullYear(), 0, 1))
  const week = Math.ceil(((t.getTime() - yearStart.getTime()) / 86400000 + 1) / 7)
  return `${t.getUTCFullYear()}-W${String(week).padStart(2, '0')}`
}

/** Lokales Datum als YYYY-MM-DD. */
function ymd(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** Montag–Sonntag der VORIGEN Kalenderwoche (das wird montags ausgewertet). */
export function lastWeekRange(now = new Date()): { start: string; end: string; label: string } {
  const day = now.getDay() || 7 // Mo=1 … So=7
  const thisMonday = new Date(now)
  thisMonday.setDate(now.getDate() - (day - 1))
  const lastMonday = new Date(thisMonday)
  lastMonday.setDate(thisMonday.getDate() - 7)
  const lastSunday = new Date(thisMonday)
  lastSunday.setDate(thisMonday.getDate() - 1)
  const fmt = (d: Date) => d.toLocaleDateString('de-DE', { day: 'numeric', month: 'short' })
  return { start: ymd(lastMonday), end: ymd(lastSunday), label: `${fmt(lastMonday)}–${fmt(lastSunday)}` }
}

/** „KW 49“ für einen Tag der Woche (YYYY-MM-DD). */
export function weekNumberLabel(date: string): string {
  const [y, m, d] = date.split('-').map(Number)
  return isoWeekId(new Date(y, m - 1, d)).replace(/^\d{4}-W0?/, 'KW ')
}

export function getStoredReview(): StoredReview | null {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? normalizeReview(JSON.parse(raw)) : null
  } catch {
    return null
  }
}

export function storeReview(r: StoredReview) {
  try {
    localStorage.setItem(KEY, JSON.stringify(r))
  } catch {
    /* ignore */
  }
}

export function getSeenWeekId(): string | null {
  try {
    return localStorage.getItem(SEEN_KEY)
  } catch {
    return null
  }
}

export function markSeen(weekId: string) {
  try {
    localStorage.setItem(SEEN_KEY, weekId)
  } catch {
    /* ignore */
  }
}

/**
 * Anzahl Übungen mit neuem Rekord (bester geschätzter 1RM) in [start, end]
 * gegenüber der gesamten Historie davor. Nur durchgeführte Arbeitssätze
 * (Wdh > 0); Übungen ohne Vorgeschichte zählen nicht als Rekord.
 */
export function weekPrCount(sets: SetWithDate[], start: string, end: string): number {
  const byEx = new Map<string, { before: number; cur: number }>()
  for (const s of onlyWorking(sets)) {
    if (s.date > end) continue
    const e1 = Math.max(
      s.reps > 0 ? estimate1RM(s.weight, s.reps) : 0,
      (s.reps_right ?? 0) > 0 ? estimate1RM(s.weight_right ?? 0, s.reps_right ?? 0) : 0,
    )
    if (e1 <= 0) continue
    const rec = byEx.get(s.exercise_id) ?? { before: 0, cur: 0 }
    if (s.date >= start) rec.cur = Math.max(rec.cur, e1)
    else rec.before = Math.max(rec.before, e1)
    byEx.set(s.exercise_id, rec)
  }
  let n = 0
  for (const r of byEx.values()) if (r.before > 0 && r.cur > r.before + 0.01) n++
  return n
}

/** Gewichtsverlauf innerhalb der Woche: erste vs. letzte Messung (null bei < 2). */
export function weekBodyweight(
  weights: { date: string; weight_kg: number | string }[],
  start: string,
  end: string,
): { start: number; current: number } | null {
  const inRange = weights.filter((w) => w.date >= start && w.date <= end).sort((a, b) => a.date.localeCompare(b.date))
  if (inRange.length < 2) return null
  return { start: Number(inRange[0].weight_kg), current: Number(inRange[inRange.length - 1].weight_kg) }
}

// ---------------------------------------------------------------------------
// Kennzahlen der Woche
// ---------------------------------------------------------------------------

/** Die 7 Tage einer Woche ab Montag `start`. */
export function weekDays(start: string): string[] {
  return Array.from({ length: 7 }, (_, i) => shiftDate(start, i))
}

/** Nur echte, positive Zahlen – 0 oder fehlend heißt „nicht gemessen“. */
function pos(v: number | string | null | undefined): number | null {
  const n = typeof v === 'string' ? Number(v) : v
  return n != null && Number.isFinite(n) && n > 0 ? n : null
}

function mean(values: readonly (number | null)[]): number | null {
  const v = values.filter((x): x is number => x != null)
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null
}

/** Reihe nur mit mind. 2 Werten (sonst lohnt keine Säule und keine Linie). */
function series(values: (number | null)[]): (number | null)[] | null {
  return values.filter((v) => v != null).length >= 2 ? values : null
}

const roundTo = (v: number | null, step = 1): number | null => (v == null ? null : Math.round(v / step) * step)
const round1 = (v: number | null): number | null => (v == null ? null : Math.round(v * 10) / 10)

export interface WatchInput {
  daily: readonly HealthDaily[]
  sleep: readonly HealthSleep[]
  activities: readonly HealthActivity[]
  /** Montag der ausgewerteten Woche */
  start: string
  /** Schlafziel in Minuten (Einstellungen) */
  sleepGoalMin?: number | null
}

/**
 * Uhr-Werte einer Woche samt Vorwoche. Nur was die Uhr wirklich geliefert hat, landet im Ergebnis;
 * ganz ohne Werte → null.
 */
export function watchWeek(i: WatchInput): ReviewWatch | null {
  const days = weekDays(i.start)
  const prev = weekDays(shiftDate(i.start, -7))
  const dailyBy = new Map(i.daily.map((d) => [d.date, d]))
  const sleepBy = new Map(i.sleep.map((n) => [n.date, n]))
  const steps = (d: string) => pos(dailyBy.get(d)?.steps)
  const asleep = (d: string) => pos(sleepBy.get(d)?.asleep_min)
  const rhr = (d: string) => pos(dailyBy.get(d)?.resting_hr)
  const hrv = (d: string) => pos(dailyBy.get(d)?.hrv_ms) ?? pos(sleepBy.get(d)?.hrv_avg)
  const active = (d: string) => pos(dailyBy.get(d)?.active_kcal)

  const w: ReviewWatch = {}

  const stepsWeek = days.map(steps)
  const stepsAvg = mean(stepsWeek)
  if (stepsAvg != null) {
    w.steps = roundTo(stepsAvg, 10)
    w.stepsPrev = roundTo(mean(prev.map(steps)), 10)
    w.stepDays = stepsWeek.filter((v) => v != null && v >= STEP_GOAL).length
    w.stepsByDay = series(stepsWeek)
  }

  const sleepWeek = days.map(asleep)
  const sleepAvg = mean(sleepWeek)
  if (sleepAvg != null) {
    w.sleepMin = Math.round(sleepAvg)
    w.sleepPrevMin = roundTo(mean(prev.map(asleep)))
    w.nights = sleepWeek.filter((v) => v != null).length
    w.sleepByDay = series(sleepWeek)
    const goal = i.sleepGoalMin && i.sleepGoalMin > 0 ? i.sleepGoalMin : null
    if (goal) {
      w.sleepGoalMin = goal
      w.nightsOnGoal = sleepWeek.filter((v) => v != null && v >= goal * 0.9).length
    }
    if (w.nights >= 2) {
      let k = sleepWeek.findIndex((v) => v != null)
      for (let j = k + 1; j < 7; j++) if ((sleepWeek[j] ?? 0) > (sleepWeek[k] ?? 0)) k = j
      w.bestNight = { date: days[k], min: sleepWeek[k]! }
    }
  }

  const rhrWeek = days.map(rhr)
  const rhrAvg = mean(rhrWeek)
  if (rhrAvg != null) {
    w.restingHr = Math.round(rhrAvg)
    w.restingHrPrev = roundTo(mean(prev.map(rhr)))
    w.restingHrByDay = series(rhrWeek)
  }

  const hrvAvg = mean(days.map(hrv))
  if (hrvAvg != null) {
    w.hrv = Math.round(hrvAvg)
    w.hrvPrev = roundTo(mean(prev.map(hrv)))
  }

  const activeAvg = mean(days.map(active))
  if (activeAvg != null) w.activeKcal = roundTo(activeAvg, 10)

  const cardio = cardioSummary(i.activities, days[0], days[6])
  if (cardio.count > 0) {
    w.cardioCount = cardio.count
    w.cardioMin = Math.round(cardio.duration_s / 60)
    w.cardioKm = cardio.distance_m > 0 ? round1(cardio.distance_m / 1000) : null
    const before = cardioSummary(i.activities, prev[0], prev[6])
    w.cardioPrevMin = before.count > 0 ? Math.round(before.duration_s / 60) : null
  }

  return Object.values(w).some((v) => v != null) ? w : null
}

export interface StatsInput {
  /** Montag–Sonntag der ausgewerteten Woche */
  start: string
  end: string
  /** alle Sätze (für Rekorde und die Vorwoche) */
  sets: SetWithDate[]
  /** Muskelgruppe einer Übung */
  muscleOf?: (exerciseId: string) => string | undefined
  sessionGoal: number
  /** null = Ernährung ausgeblendet */
  food: readonly { date: string; kcal: number; protein: number }[] | null
  kcalTarget?: number | null
  proteinTarget?: number | null
  weights: { date: string; weight_kg: number | string }[]
  /** null = keine Uhr (Modul aus) */
  watch: Omit<WatchInput, 'start'> | null
  streakWeeks?: number | null
}

/** Alle Kennzahlen der Woche aus den eigenen Daten – ohne KI. */
export function reviewStats(i: StatsInput): ReviewStats {
  const days = weekDays(i.start)
  const prevStart = shiftDate(i.start, -7)
  const prevEnd = shiftDate(i.start, -1)
  const weekSets = i.sets.filter((s) => s.date >= i.start && s.date <= i.end)
  const prevSets = i.sets.filter((s) => s.date >= prevStart && s.date <= prevEnd)
  // Vorwoche nur vergleichen, wenn die App damals schon benutzt wurde
  const hadHistory = i.sets.some((s) => s.date <= prevEnd)
  const trained = new Set(sessionDates(weekSets))

  const muscleCount = new Map<string, number>()
  if (i.muscleOf)
    for (const s of weekSets) {
      const mg = i.muscleOf(s.exercise_id)
      if (mg) muscleCount.set(mg, (muscleCount.get(mg) ?? 0) + 1)
    }
  const topMuscles = [...muscleCount.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([m]) => m)

  // Ernährung (nur wenn der Bereich an ist)
  const withFood = i.food != null
  const kcalTarget = withFood && i.kcalTarget ? i.kcalTarget : null
  const proteinTarget = withFood && i.proteinTarget ? i.proteinTarget : null
  const foodByDay = new Map<string, { kcal: number; protein: number }>()
  for (const e of i.food ?? []) {
    if (e.date < i.start || e.date > i.end) continue
    const d = foodByDay.get(e.date) ?? { kcal: 0, protein: 0 }
    d.kcal += Number(e.kcal) || 0
    d.protein += Number(e.protein) || 0
    foodByDay.set(e.date, d)
  }
  const foodDays = [...foodByDay.values()]
  const daysLogged = foodDays.length
  const avgOf = (k: 'kcal' | 'protein') =>
    daysLogged ? Math.round(foodDays.reduce((s, d) => s + d[k], 0) / daysLogged) : null

  // Gewicht: Ø der Woche vs. Ø der Vorwoche, dazu erste vs. letzte Messung
  const weightOn = new Map<string, number>()
  for (const w of i.weights) {
    const kg = pos(w.weight_kg)
    if (kg != null) weightOn.set(w.date, kg)
  }
  const bw = weekBodyweight(i.weights, i.start, i.end)
  const weekWeights = days.map((d) => weightOn.get(d) ?? null)

  return {
    v: REVIEW_VERSION,
    sessions: trained.size,
    sessionGoal: i.sessionGoal,
    volumeKg: Math.round(totalVolume(weekSets)),
    prs: weekPrCount(i.sets, i.start, i.end),
    days: days.map((d) => trained.has(d)),
    prevSessions: hadHistory ? sessionDates(prevSets).length : null,
    prevVolumeKg: hadHistory ? Math.round(totalVolume(prevSets)) : null,
    topMuscles,
    daysLogged: withFood ? daysLogged : null,
    avgKcal: withFood ? avgOf('kcal') : null,
    kcalTarget,
    avgProtein: withFood ? avgOf('protein') : null,
    proteinTarget,
    proteinDays: proteinTarget && daysLogged ? foodDays.filter((d) => d.protein >= proteinTarget * 0.95).length : null,
    kcalDays:
      kcalTarget && daysLogged
        ? foodDays.filter((d) => Math.abs(d.kcal - kcalTarget) <= kcalTarget * 0.1).length
        : null,
    kcalByDay: withFood && daysLogged ? days.map((d) => roundTo(foodByDay.get(d)?.kcal ?? null)) : null,
    weightDelta: bw ? Math.round((bw.current - bw.start) * 10) / 10 : null,
    weightAvg: round1(mean(weekWeights)),
    weightPrevAvg: round1(mean(weekDays(prevStart).map((d) => weightOn.get(d) ?? null))),
    weightByDay: series(weekWeights),
    streakWeeks: i.streakWeeks ?? null,
    watch: i.watch ? watchWeek({ ...i.watch, start: i.start }) : null,
  }
}

// ---------------------------------------------------------------------------
// Vergleich zur Vorwoche
// ---------------------------------------------------------------------------

export type DeltaTone = 'good' | 'warn' | 'neutral'

export interface Delta {
  diff: number
  tone: DeltaTone
}

/**
 * Veränderung zur Vorwoche. `better`: welche Richtung gut ist (`none` = nur Info);
 * `min`: kleinere Schwankungen gelten als neutral; `warn: false` = schlechte Richtung nur neutral.
 * null, wenn ein Wert fehlt.
 */
export function delta(
  cur: number | null | undefined,
  prev: number | null | undefined,
  opts: { better?: 'up' | 'down' | 'none'; min?: number; warn?: boolean } = {},
): Delta | null {
  if (cur == null || prev == null || !Number.isFinite(cur) || !Number.isFinite(prev)) return null
  const { better = 'up', min = 0, warn = true } = opts
  const diff = Math.round((cur - prev) * 10) / 10
  if (diff === 0 || better === 'none' || Math.abs(diff) < min) return { diff, tone: 'neutral' }
  const good = better === 'up' ? diff > 0 : diff < 0
  return { diff, tone: good ? 'good' : warn ? 'warn' : 'neutral' }
}

/** Veränderung in Prozent (gerundet); null ohne Vergleichswert. */
export function pctChange(cur: number | null | undefined, prev: number | null | undefined): number | null {
  if (cur == null || prev == null || prev <= 0) return null
  return Math.round(((cur - prev) / prev) * 100)
}

/** Vorzeichen mit echtem Minus: „+2“, „−0,4“. */
export function signed(n: number, digits = 1): string {
  const abs = Math.abs(n).toLocaleString('de-DE', { maximumFractionDigits: digits })
  return `${n > 0 ? '+' : n < 0 ? '−' : '±'}${abs}`
}

/** Schlaf-Unterschied: „+18 min“, „−1:05 h“. */
export function minutesDiffText(min: number): string {
  const abs = Math.abs(Math.round(min))
  const sign = min > 0 ? '+' : min < 0 ? '−' : '±'
  return `${sign}${abs >= 60 ? hoursText(abs) : `${abs} min`}`
}

/** Gewichtsänderung: Ø zur Vorwoche, sonst erste vs. letzte Messung der Woche. */
export function weightChange(
  s: Pick<ReviewStats, 'weightAvg' | 'weightPrevAvg' | 'weightDelta'>,
): { kg: number; vsPrev: boolean } | null {
  if (s.weightAvg != null && s.weightPrevAvg != null)
    return { kg: Math.round((s.weightAvg - s.weightPrevAvg) * 10) / 10, vsPrev: true }
  if (s.weightDelta != null) return { kg: s.weightDelta, vsPrev: false }
  return null
}

/** Kompakte Uhr-Werte für die KI – nur was da ist, mit lesbaren Einheiten. */
export function watchForAi(w: ReviewWatch | null | undefined): Record<string, unknown> | null {
  if (!w) return null
  const o: Record<string, unknown> = {}
  if (w.sleepMin != null) {
    o.sleepAvg = hoursText(w.sleepMin)
    if (w.sleepPrevMin != null) o.sleepAvgPrevWeek = hoursText(w.sleepPrevMin)
    if (w.sleepGoalMin != null) o.sleepGoal = hoursText(w.sleepGoalMin)
    if (w.nightsOnGoal != null && w.nights) o.nightsOnGoal = `${w.nightsOnGoal}/${w.nights}`
  }
  if (w.restingHr != null) {
    o.restingHr = w.restingHr
    if (w.restingHrPrev != null) o.restingHrPrevWeek = w.restingHrPrev
  }
  if (w.hrv != null) {
    o.hrvMs = w.hrv
    if (w.hrvPrev != null) o.hrvMsPrevWeek = w.hrvPrev
  }
  if (w.steps != null) {
    o.stepsPerDay = w.steps
    if (w.stepsPrev != null) o.stepsPerDayPrevWeek = w.stepsPrev
  }
  if (w.cardioCount) {
    o.cardio = {
      sessions: w.cardioCount,
      minutes: w.cardioMin ?? undefined,
      km: w.cardioKm ?? undefined,
      minutesPrevWeek: w.cardioPrevMin ?? undefined,
    }
  }
  return Object.keys(o).length ? o : null
}

// ---------------------------------------------------------------------------
// Alte/kaputte Fazits robust lesen
// ---------------------------------------------------------------------------

const str = (v: unknown): string => (typeof v === 'string' ? v : '')
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const strList = (v: unknown, max = 4): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && x.trim() !== '').slice(0, max) : []
const numList = (v: unknown): (number | null)[] | null =>
  Array.isArray(v) && v.length === 7 && v.some((x) => num(x) != null) ? v.map(num) : null
const boolList = (v: unknown): boolean[] | null =>
  Array.isArray(v) && v.length === 7 ? v.map((x) => x === true) : null

function normalizeWatch(raw: unknown): ReviewWatch | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  const best = r.bestNight as Record<string, unknown> | null | undefined
  const w: ReviewWatch = {
    steps: num(r.steps),
    stepsPrev: num(r.stepsPrev),
    stepDays: num(r.stepDays),
    stepsByDay: numList(r.stepsByDay),
    sleepMin: num(r.sleepMin),
    sleepPrevMin: num(r.sleepPrevMin),
    nights: num(r.nights),
    sleepByDay: numList(r.sleepByDay),
    sleepGoalMin: num(r.sleepGoalMin),
    nightsOnGoal: num(r.nightsOnGoal),
    bestNight:
      best && typeof best === 'object' && typeof best.date === 'string' && num(best.min) != null
        ? { date: best.date, min: num(best.min)! }
        : null,
    restingHr: num(r.restingHr),
    restingHrPrev: num(r.restingHrPrev),
    restingHrByDay: numList(r.restingHrByDay),
    hrv: num(r.hrv),
    hrvPrev: num(r.hrvPrev),
    activeKcal: num(r.activeKcal),
    cardioCount: num(r.cardioCount),
    cardioMin: num(r.cardioMin),
    cardioKm: num(r.cardioKm),
    cardioPrevMin: num(r.cardioPrevMin),
  }
  return Object.values(w).some((v) => v != null) ? w : null
}

/** Kennzahlen aus dem Speicher: fehlende oder kaputte Felder werden zu null/leer. */
export function normalizeStats(raw: unknown): ReviewStats | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const s = raw as Record<string, unknown>
  return {
    v: num(s.v) ?? 1,
    sessions: num(s.sessions) ?? 0,
    sessionGoal: num(s.sessionGoal) ?? 0,
    volumeKg: num(s.volumeKg) ?? 0,
    prs: num(s.prs) ?? 0,
    daysLogged: num(s.daysLogged),
    avgKcal: num(s.avgKcal),
    kcalTarget: num(s.kcalTarget),
    avgProtein: num(s.avgProtein),
    proteinTarget: num(s.proteinTarget),
    weightDelta: num(s.weightDelta),
    days: boolList(s.days),
    prevSessions: num(s.prevSessions),
    prevVolumeKg: num(s.prevVolumeKg),
    topMuscles: strList(s.topMuscles, 3),
    proteinDays: num(s.proteinDays),
    kcalDays: num(s.kcalDays),
    kcalByDay: numList(s.kcalByDay),
    weightAvg: num(s.weightAvg),
    weightPrevAvg: num(s.weightPrevAvg),
    weightByDay: numList(s.weightByDay),
    streakWeeks: num(s.streakWeeks),
    watch: normalizeWatch(s.watch),
  }
}

/** Gespeichertes Fazit lesen – auch alte Formate (nur Fließtext, ohne neue Felder) bleiben lesbar. */
export function normalizeReview(raw: unknown): StoredReview | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  const weekId = str(r.weekId)
  if (!weekId) return null
  const out: StoredReview = { weekId, text: str(r.text), createdAt: str(r.createdAt) }
  if (r.free === true) out.free = true
  if (typeof r.weekLabel === 'string' && r.weekLabel) out.weekLabel = r.weekLabel
  if (typeof r.weekStart === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r.weekStart)) out.weekStart = r.weekStart
  const d = r.data
  if (d && typeof d === 'object') {
    const x = d as Record<string, unknown>
    out.data = {
      headline: str(x.headline) || 'Deine Woche',
      summary: str(x.summary),
      training: str(x.training),
      nutrition: str(x.nutrition) || null,
      recovery: str(x.recovery) || null,
      wins: strList(x.wins),
      focus: strList(x.focus),
    }
  }
  const stats = normalizeStats(r.stats)
  if (stats) out.stats = stats
  return out
}
