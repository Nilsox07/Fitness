// Rückblick auf einen Monat oder ein Jahr (Story zum Durchtippen, siehe components/recap).
// Reine Rechenlogik – getestet in recap.test.ts. Bewusst ohne Körpergewicht: Die Seiten sind zum Teilen da.

import { onlyPerformed, onlyWorking, totalVolume } from './analytics'
import { localDate, shiftDate } from './day'
import { byDay } from './nutritionXp'
import { monthCard, monthDays, mondayOf, volumeParts, type ShareCard, type ShareDayState } from './shareCard'
import type { FoodEntry, SetWithDate } from '../types'

/** „2026-12“ = Monat, „2026“ = Jahr */
export type RecapKey = string

export interface RecapGain {
  name: string
  /** Bestgewicht vorher (bzw. beim ersten Training im Zeitraum) und jetzt */
  from: number
  to: number
}

export interface Recap {
  key: RecapKey
  kind: 'month' | 'year'
  /** „Dezember“ bzw. „2026“ */
  title: string
  year: string
  /** Zeitraum läuft noch */
  running: boolean
  sessions: number
  /** Trainings im Vormonat (nur bei abgeschlossenen Monaten mit Daten davor) */
  prev: { label: string; sessions: number } | null
  volume: number
  sets: number
  /** je Monat eine Zeile (Monats-Rückblick: genau eine) */
  days: ShareDayState[][]
  /** Trainings je Wochentag Mo–So */
  weekdays: number[]
  /** meiste Wochen in Folge mit mindestens einem Training */
  streak: number
  /** Übungen mit den meisten Arbeitssätzen */
  top: { name: string; sets: number }[]
  /** Übungen mit mehr Gewicht als zuvor, größter Zuwachs zuerst */
  gains: RecapGain[]
  /** nur mit Ernährungs-Bereich */
  food: { days: number; proteinDays: number | null; favorite: string | null } | null
  /** nur mit Uhr */
  cardio: { km: number; hours: number; count: number } | null
}

export interface RecapInput {
  sets: SetWithDate[]
  exerciseName: (id: string) => string | undefined
  /** null = Ernährung ausgeblendet */
  food: FoodEntry[] | null
  proteinTarget: number
  /** Einheiten der Uhr im Zeitraum, null = keine Uhr */
  activities?: { duration_s: number; distance_m: number | null }[] | null
  today?: string
}

export const WEEKDAYS = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag']

const pad = (n: number) => String(n).padStart(2, '0')
const monthName = (key: string) => new Date(`${key}-15T12:00:00`).toLocaleDateString('de-DE', { month: 'long' })

export const isYear = (key: RecapKey) => /^\d{4}$/.test(key)
export const isRecapKey = (key: string) => /^\d{4}(-(0[1-9]|1[0-2]))?$/.test(key)

export function shiftMonth(key: string, n: number): string {
  const [y, m] = key.split('-').map(Number)
  const d = new Date(y, m - 1 + n, 15)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`
}

/** Erster und letzter Tag des Zeitraums. */
export function recapRange(key: RecapKey): { start: string; end: string } {
  if (isYear(key)) return { start: `${key}-01-01`, end: `${key}-12-31` }
  const [y, m] = key.split('-').map(Number)
  return { start: `${key}-01`, end: `${key}-${pad(new Date(y, m, 0).getDate())}` }
}

/** „Dezember 2026“ bzw. „2026“. */
export const recapLabel = (key: RecapKey) => (isYear(key) ? key : `${monthName(key)} ${key.slice(0, 4)}`)

/** Längste Folge von Wochen mit Training. */
function longestStreak(dates: string[]): number {
  let best = 0
  let run = 0
  let last = ''
  for (const w of [...new Set(dates.map(mondayOf))].sort()) {
    run = last && shiftDate(last, 7) === w ? run + 1 : 1
    best = Math.max(best, run)
    last = w
  }
  return best
}

const topWeight = (s: SetWithDate) => Math.max(s.weight, s.weight_right ?? 0)

function gainsIn(sets: SetWithDate[], start: string, end: string, name: RecapInput['exerciseName']): RecapGain[] {
  const byEx = new Map<string, SetWithDate[]>()
  for (const s of onlyWorking(sets)) {
    if (s.date > end || topWeight(s) <= 0) continue
    byEx.set(s.exercise_id, [...(byEx.get(s.exercise_id) ?? []), s])
  }
  const out: RecapGain[] = []
  for (const [id, list] of byEx) {
    const label = name(id)
    const cur = list.filter((s) => s.date >= start)
    if (!label || !cur.length) continue
    const before = list.filter((s) => s.date < start)
    // neu im Zeitraum: ab dem ersten Training vergleichen (das erste Mal selbst ist noch keine Steigerung)
    const first = cur.reduce((d, s) => (s.date < d ? s.date : d), cur[0].date)
    const base = before.length ? before : cur.filter((s) => s.date === first)
    const from = Math.max(...base.map(topWeight))
    const to = Math.max(...cur.map(topWeight))
    if (to > from + 0.01) out.push({ name: label, from, to })
  }
  return out.sort((a, b) => b.to - b.from - (a.to - a.from) || a.name.localeCompare(b.name))
}

function favoriteFood(food: FoodEntry[]): string | null {
  const n = new Map<string, { label: string; days: Set<string> }>()
  for (const e of food) {
    const k = e.name.trim().toLowerCase()
    if (!k) continue
    const r = n.get(k) ?? { label: e.name.trim(), days: new Set<string>() }
    r.days.add(e.date)
    n.set(k, r)
  }
  const top = [...n.values()].sort((a, b) => b.days.size - a.days.size)[0]
  return top && top.days.size >= 3 ? top.label : null
}

export function buildRecap(key: RecapKey, d: RecapInput): Recap {
  const today = d.today ?? localDate()
  const { start, end } = recapRange(key)
  const inside = (date: string) => date >= start && date <= end
  const performed = onlyPerformed(d.sets)
  const sets = performed.filter((s) => inside(s.date))
  const working = onlyWorking(sets)
  const dates = [...new Set(sets.map((s) => s.date))].sort()

  const counts = new Map<string, number>()
  for (const s of working) counts.set(s.exercise_id, (counts.get(s.exercise_id) ?? 0) + 1)
  const top = [...counts]
    .map(([id, n]) => ({ name: d.exerciseName(id) ?? '', sets: n }))
    .filter((e) => e.name)
    .sort((a, b) => b.sets - a.sets || a.name.localeCompare(b.name))
    .slice(0, 3)

  const weekdays = [0, 0, 0, 0, 0, 0, 0]
  for (const date of dates) weekdays[(new Date(`${date}T12:00:00`).getDay() + 6) % 7]++

  const months = isYear(key) ? Array.from({ length: 12 }, (_, i) => `${key}-${pad(i + 1)}`) : [key]
  const running = end >= today
  let prev: Recap['prev'] = null
  if (!isYear(key) && !running) {
    const p = shiftMonth(key, -1)
    const n = new Set(performed.filter((s) => s.date.startsWith(p)).map((s) => s.date)).size
    if (n) prev = { label: monthName(p), sessions: n }
  }

  let food: Recap['food'] = null
  const eaten = (d.food ?? []).filter((e) => inside(e.date))
  if (eaten.length) {
    const days = [...byDay(eaten).values()]
    food = {
      days: days.length,
      proteinDays: d.proteinTarget > 0 ? days.filter((v) => v.protein >= d.proteinTarget).length : null,
      favorite: favoriteFood(eaten),
    }
  }

  const moves = (d.activities ?? []).filter((a) => (a.distance_m ?? 0) > 0)
  const km = moves.reduce((s, a) => s + a.distance_m!, 0) / 1000
  const cardio =
    km >= 1
      ? {
          km: km < 100 ? Math.round(km * 10) / 10 : Math.round(km),
          hours: Math.round(moves.reduce((s, a) => s + a.duration_s, 0) / 3600),
          count: moves.length,
        }
      : null

  return {
    key,
    kind: isYear(key) ? 'year' : 'month',
    title: isYear(key) ? key : monthName(key),
    year: key.slice(0, 4),
    running,
    sessions: dates.length,
    prev,
    volume: Math.round(totalVolume(working)),
    sets: working.length,
    days: months.map((m) => monthDays(m, dates, today)),
    weekdays,
    streak: longestStreak(dates),
    top,
    gains: gainsIn(performed, start, end, d.exerciseName),
    food,
    cardio,
  }
}

// ---------------------------------------------------------------- Seiten

export type RecapSlide =
  | 'intro'
  | 'sessions'
  | 'bestMonth'
  | 'volume'
  | 'exercises'
  | 'gains'
  | 'weekday'
  | 'food'
  | 'cardio'
  | 'summary'

/** Nur Seiten, für die es etwas Schönes zu zeigen gibt. */
export function recapSlides(r: Recap): RecapSlide[] {
  const s: RecapSlide[] = ['intro']
  if (r.sessions > 0) s.push('sessions')
  if (r.volume >= 250) s.push('volume')
  if (r.kind === 'year' && r.days.filter((m) => m.includes('done')).length >= 2) s.push('bestMonth')
  if (r.top.length >= 2) s.push('exercises')
  if (r.gains.length) s.push('gains')
  // nur, wenn ein Tag wirklich vorne liegt (feste Pläne haben oft Gleichstand)
  const max = Math.max(...r.weekdays)
  if (r.sessions >= 4 && r.weekdays.filter((n) => n === max).length === 1) s.push('weekday')
  if (r.food && r.food.days >= 3) s.push('food')
  if (r.cardio) s.push('cardio')
  s.push('summary')
  return s
}

export type RecapTone = 'accent' | 'dark' | 'light'

/** Grund je Seite: Akzent, Schwarz und Grau im Wechsel; das Plakat am Ende ist nie wie die Seite davor. */
export function slideTones(slides: RecapSlide[]): RecapTone[] {
  const cycle: RecapTone[] = ['accent', 'dark', 'light']
  return slides.map((s, i) => (s === 'summary' ? (cycle[(i - 1) % 3] === 'dark' ? 'accent' : 'dark') : cycle[i % 3]))
}

const THINGS: { kg: number; one: string; many: string }[] = [
  { kg: 130_000, one: 'ein Blauwal', many: 'Blauwale' },
  { kg: 12_000, one: 'ein Stadtbus', many: 'Stadtbusse' },
  { kg: 5_000, one: 'ein Elefant', many: 'Elefanten' },
  { kg: 1_000, one: 'ein Kleinwagen', many: 'Kleinwagen' },
  { kg: 250, one: 'ein Klavier', many: 'Klaviere' },
]

/** Bewegtes Gewicht greifbar: „Mehr als 3 Elefanten“ (abgerundet, damit es stimmt). */
export function weightCompare(kg: number): string | null {
  const t = THINGS.find((x) => kg >= x.kg)
  if (!t) return null
  const n = Math.floor(kg / t.kg)
  return `Mehr als ${n === 1 ? t.one : `${n.toLocaleString('de-DE')} ${t.many}`}`
}

/** Monat mit den meisten Trainings (bei Gleichstand der frühere). */
export function bestMonth(r: Recap): { index: number; name: string; sessions: number; all: number[] } {
  const all = r.days.map((m) => m.filter((d) => d === 'done').length)
  const index = all.indexOf(Math.max(...all))
  return { index, name: monthName(`${r.year}-${pad(index + 1)}`), sessions: all[index], all }
}

export function sessionsNote(r: Recap): string {
  if (r.kind === 'year') return r.streak >= 2 ? `${r.streak} Wochen am Stück dabei` : 'Der Anfang ist gemacht'
  if (r.prev) {
    const d = r.sessions - r.prev.sessions
    if (d > 0) return `${d} mehr als im ${r.prev.label}`
    if (d === 0) return `Genauso viele wie im ${r.prev.label}`
  }
  return r.streak >= 2 ? `${r.streak} Wochen am Stück dabei` : 'Jedes einzelne zählt'
}

const de = (n: number) => n.toLocaleString('de-DE', { maximumFractionDigits: 1 })

/** Inhalt einer Seite als Text (Vorlesen, Teilen). */
export function slideText(r: Recap, s: RecapSlide): string {
  const v = volumeParts(r.volume)
  const best = r.weekdays.indexOf(Math.max(...r.weekdays))
  switch (s) {
    case 'intro':
      return r.kind === 'year' ? `Mein Jahr ${r.year}` : `Mein ${r.title} ${r.year}`
    case 'sessions':
      return `${r.sessions} ${r.sessions === 1 ? 'Training' : 'Trainings'}. ${sessionsNote(r)}`
    case 'volume':
      return `${v.value} ${v.unit} bewegt. ${weightCompare(r.volume) ?? ''}`.trim()
    case 'bestMonth':
      return `Stärkster Monat: ${bestMonth(r).name} mit ${bestMonth(r).sessions} Trainings`
    case 'exercises':
      return `Meine Top-Übungen: ${r.top.map((t) => `${t.name} (${t.sets} Sätze)`).join(', ')}`
    case 'gains':
      return `${r.gains[0].name}: von ${de(r.gains[0].from)} auf ${de(r.gains[0].to)} kg`
    case 'weekday':
      return `${WEEKDAYS[best]} ist mein Tag`
    case 'food':
      return `${r.food?.days} Tage Essen eingetragen`
    case 'cardio':
      return `${de(r.cardio?.km ?? 0)} km unterwegs`
    case 'summary':
      return `${recapLabel(r.key)}: ${r.sessions} Trainings, ${v.value} ${v.unit} bewegt`
  }
}

/** Alles auf einen Blick (Plakat am Ende). */
export function summaryStats(r: Recap): { label: string; value: string }[] {
  const v = volumeParts(r.volume)
  const out = [
    { label: 'bewegt', value: `${v.value} ${v.unit}` },
    { label: r.sets === 1 ? 'Satz' : 'Sätze', value: r.sets.toLocaleString('de-DE') },
    { label: 'Wochen am Stück', value: `${r.streak}` },
    { label: r.gains.length === 1 ? 'Übung gesteigert' : 'Übungen gesteigert', value: `${r.gains.length}` },
  ]
  if (r.food) out.push({ label: r.food.days === 1 ? 'Tag getrackt' : 'Tage getrackt', value: `${r.food.days}` })
  if (r.cardio) out.push({ label: 'unterwegs', value: `${de(r.cardio.km)} km` })
  // immer volle Zweierreihen
  return out.slice(0, out.length - (out.length % 2))
}

/** Karte fürs Teilen-Sheet (Quadrat, hell, durchsichtig). */
export function recapCard(r: Recap): ShareCard {
  if (r.kind === 'month')
    return monthCard(
      {
        monthName: recapLabel(r.key),
        sessions: r.sessions,
        volume: r.volume,
        prs: r.gains.length,
        weekStreak: r.streak,
        topExercise: r.top[0]?.name ?? null,
        loggedDays: r.food?.days ?? 0,
        proteinDays: r.food?.proteinDays ?? 0,
        weightChange: null,
        days: r.days[0],
      },
      !!r.food,
    )
  return {
    kicker: 'Mein Jahr',
    title: r.year,
    subtitle: null,
    big: { label: r.sessions === 1 ? 'Training' : 'Trainings', value: r.sessions.toLocaleString('de-DE') },
    shape: { kind: 'bars', values: bestMonth(r).all, labels: 'JFMAMJJASOND'.split('') },
    shapeNote: null,
    stats: summaryStats(r).slice(0, 3),
    notes: r.top[0] ? [{ label: 'Lieblingsübung', value: r.top[0].name }] : [],
    buddy: true,
  }
}

// ---------------------------------------------------------------- Wann & welche

/** Rückblick ohne genaue Angabe: in den ersten Tagen der abgeschlossene Zeitraum, sonst der laufende. */
export function defaultRecapKey(kind: 'month' | 'year', today = localDate()): RecapKey {
  const day = Number(today.slice(8))
  if (kind === 'month') return day <= 7 ? shiftMonth(today.slice(0, 7), -1) : today.slice(0, 7)
  return today.slice(5, 7) === '01' ? `${Number(today.slice(0, 4)) - 1}` : today.slice(0, 4)
}

/** Trainingstage je Zeitraum (Monate und Jahre). */
function sessionCount(dates: Iterable<string>): Map<RecapKey, number> {
  const n = new Map<RecapKey, number>()
  for (const d of new Set(dates)) for (const k of [d.slice(0, 7), d.slice(0, 4)]) n.set(k, (n.get(k) ?? 0) + 1)
  return n
}

/**
 * Welcher fertige Rückblick wartet gerade? Jahr vom 27.12. bis 10.1., Monat in den ersten 7 Tagen danach –
 * nur ungesehen und mit genug Trainings.
 */
export function dueRecap(dates: Iterable<string>, seen: readonly string[], today = localDate()): RecapKey | null {
  const md = today.slice(5)
  const y = Number(today.slice(0, 4))
  const due: RecapKey[] = []
  if (md >= '12-27') due.push(`${y}`)
  if (md <= '01-10') due.push(`${y - 1}`)
  if (Number(today.slice(8)) <= 7) due.push(shiftMonth(today.slice(0, 7), -1))
  const n = sessionCount(dates)
  return due.find((k) => !seen.includes(k) && (n.get(k) ?? 0) >= (isYear(k) ? 5 : 2)) ?? null
}

/** Auswahl auf der Erfolge-Seite: Jahre und Monate mit Trainings, Neuestes zuerst. */
export function recapList(dates: Iterable<string>, months = 12): { key: RecapKey; sessions: number }[] {
  const all = [...sessionCount(dates)].map(([key, sessions]) => ({ key, sessions }))
  const desc = (a: { key: string }, b: { key: string }) => b.key.localeCompare(a.key)
  const years = all.filter((r) => isYear(r.key)).sort(desc)
  const ms = all
    .filter((r) => !isYear(r.key))
    .sort(desc)
    .slice(0, months)
  return [...years.slice(0, 1), ...ms, ...years.slice(1)]
}
