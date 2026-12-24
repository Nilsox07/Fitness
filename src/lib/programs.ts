// Trainingspläne: ein Plan = Name + ausgewählte Trainingstage + Rhythmus. Genau einer ist aktiv,
// die anderen sind pausiert und bleiben erhalten. Ein Trainingstag (DB-Tabelle `plans`) darf in
// mehreren Plänen vorkommen. Gespeichert in `profiles.prefs.programs` (ohne SQL-Migration);
// `prefs.schedule` spiegelt weiter den Rhythmus des aktiven Plans (ältere App-Versionen, Server).
// Reine Logik (ohne UI/DB), getestet in programs.test.ts.

import { shiftDate } from './day'
import {
  WEEKDAY_SHORT,
  definesDays,
  describeSchedule,
  isConfigured,
  normalizeSchedule,
  perDayTotal,
  sanitizeSchedule,
  todayPlan,
  upcoming,
  weekdayIndex,
  weeklyGoal,
  type HistoryEntry,
  type Schedule,
} from './schedule'

export interface Program {
  id: string
  name: string
  /** Trainingstage (Plan-IDs) in Reihenfolge */
  dayIds: string[]
  /** Rhythmus des Plans; null = nicht festgelegt */
  schedule: Schedule | null
}

/** Feste ID des automatisch abgeleiteten Plans – auf allen Geräten gleich, damit nichts doppelt entsteht. */
export const LEGACY_PROGRAM_ID = 'main'
export const LEGACY_PROGRAM_NAME = 'Mein Plan'
export const MAX_PROGRAMS = 20
const MAX_DAYS = 30

const uniq = (ids: readonly string[]) => [...new Set(ids)]
const okId = (x: unknown): x is string => typeof x === 'string' && x.length > 0 && x.length < 64

/** Plan-IDs, auf die ein Rhythmus verweist. */
export function scheduleDayIds(s: Schedule | null | undefined): string[] {
  if (!s) return []
  if (s.type === 'weekdays') return uniq(s.days.filter((d): d is string => !!d))
  if (s.type === 'rotation') return uniq(s.steps.filter((d): d is string => !!d))
  return Object.keys(s.perDay ?? {})
}

/** Gespeicherte Pläne lesen; kein Array → null (= noch nie gespeichert, wird abgeleitet). */
export function normalizePrograms(v: unknown): Program[] | null {
  if (!Array.isArray(v)) return null
  const out: Program[] = []
  const seen = new Set<string>()
  for (const x of v) {
    if (!x || typeof x !== 'object') continue
    const p = x as Record<string, unknown>
    if (!okId(p.id) || seen.has(p.id)) continue
    seen.add(p.id)
    const schedule = normalizeSchedule(p.schedule)
    const days = Array.isArray(p.dayIds) ? p.dayIds.filter(okId) : []
    out.push({
      id: p.id,
      name: typeof p.name === 'string' && p.name.trim() ? p.name.trim().slice(0, 60) : 'Plan',
      dayIds: uniq([...days, ...scheduleDayIds(schedule)]).slice(0, MAX_DAYS),
      schedule,
    })
    if (out.length >= MAX_PROGRAMS) break
  }
  return out
}

/** Gelöschte Trainingstage fallen heraus (Tage und Rhythmus, wie bei `sanitizeSchedule`). */
export function sanitizeProgram(p: Program, planIds: ReadonlySet<string>): Program {
  const schedule = sanitizeSchedule(p.schedule, planIds)
  return { ...p, dayIds: uniq([...p.dayIds, ...scheduleDayIds(schedule)]).filter((id) => planIds.has(id)), schedule }
}

/** Rhythmus nur mit den Trainingstagen des Plans (abgewählte Tage fallen raus). */
export function restrictSchedule(s: Schedule | null, dayIds: readonly string[]): Schedule | null {
  return sanitizeSchedule(s, new Set(dayIds))
}

export interface ProgramPrefs {
  programs: Program[] | null
  activeProgramId: string | null
  schedule: Schedule | null
}

export interface ProgramState {
  programs: Program[]
  /** Der aktive Plan (genau einer, solange es Pläne gibt) */
  active: Program | null
  /** Noch nie gespeichert: „Mein Plan“ wird aus allen Trainingstagen + bisherigem Rhythmus abgeleitet */
  derived: boolean
}

/**
 * Pläne + aktiver Plan. Übergang für Bestandsnutzer: Solange nie Pläne gespeichert wurden, entsteht
 * zur Laufzeit „Mein Plan“ aus allen Trainingstagen und dem bisherigen Rhythmus – nichts wird dafür
 * geschrieben (keine Speicher-Schleifen, nichts doppelt auf zwei Geräten); erst beim ersten Speichern
 * wird er mit fester ID übernommen. `plans` fehlt solange die Trainingstage noch laden.
 */
export function resolvePrograms(prefs: ProgramPrefs, plans?: readonly { id: string }[] | null): ProgramState {
  const ids = plans ? new Set(plans.map((p) => p.id)) : null
  if (!prefs.programs) {
    if (plans && plans.length === 0 && !isConfigured(prefs.schedule))
      return { programs: [], active: null, derived: true }
    const schedule = ids ? sanitizeSchedule(prefs.schedule, ids) : prefs.schedule
    const legacy: Program = {
      id: LEGACY_PROGRAM_ID,
      name: LEGACY_PROGRAM_NAME,
      dayIds: plans ? plans.map((p) => p.id) : scheduleDayIds(schedule),
      schedule,
    }
    return { programs: [legacy], active: legacy, derived: true }
  }
  const programs = ids ? prefs.programs.map((p) => sanitizeProgram(p, ids)) : prefs.programs
  const active = programs.find((p) => p.id === prefs.activeProgramId) ?? programs[0] ?? null
  return { programs, active, derived: false }
}

/** Pläne zum Speichern: der abgeleitete „Mein Plan“ wird übernommen (ohne Tage: weggelassen). */
export function materialize(st: ProgramState): Program[] {
  return st.derived ? st.programs.filter((p) => p.dayIds.length > 0) : st.programs
}

/** Einstellungs-Patch: Pläne, aktiver Plan (Fallback: der erste) und gespiegelter Rhythmus. */
export function programsPatch(
  list: Program[],
  activeId: string | null,
): { programs: Program[]; activeProgramId: string | null; schedule: Schedule | null } {
  const active = list.find((p) => p.id === activeId) ?? list[0] ?? null
  return { programs: list, activeProgramId: active?.id ?? null, schedule: active?.schedule ?? null }
}

/** Neu anlegen oder ersetzen (gleiche ID). */
export function upsertProgram(list: readonly Program[], p: Program): Program[] {
  return list.some((x) => x.id === p.id) ? list.map((x) => (x.id === p.id ? p : x)) : [...list, p]
}

/** Freier Wochentag mit dem größten Abstand zu den Trainings davor und danach; null = Woche ist voll. */
export function freeWeekday(days: readonly (string | null)[]): number | null {
  const busy = days.flatMap((d, i) => (d ? [i] : []))
  let best: number | null = null
  let bestGap = -1
  for (let i = 0; i < 7; i++) {
    if (days[i]) continue
    const gaps = busy.map((b) => Math.min((i - b + 7) % 7, (b - i + 7) % 7)).sort((a, b) => a - b)
    // Abstand zum nächsten Training, bei Gleichstand zum übernächsten
    const gap = (gaps[0] ?? 7) * 10 + (gaps[1] ?? 7)
    if (gap > bestGap) {
      best = i
      bestGap = gap
    }
  }
  return best
}

/**
 * Trainingstag zu einem Plan hinzufügen – er ist sofort in der Woche mit dabei: flexibel läuft er einfach mit
 * (mit Häufigkeiten: 1×), bei festen Tagen kommt er auf einen freien Tag, in der Reihenfolge ans Ende (vor die Ruhe).
 */
export function addDayToProgram(p: Program, dayId: string): Program {
  if (p.dayIds.includes(dayId)) return p
  const next = { ...p, dayIds: [...p.dayIds, dayId] }
  const s = p.schedule
  if (s?.type === 'flexible' && s.perDay) {
    const perDay = { ...s.perDay, [dayId]: 1 }
    return { ...next, schedule: { type: 'flexible', perWeek: Math.min(7, perDayTotal(perDay)), perDay } }
  }
  if (s?.type === 'weekdays' && isConfigured(s)) {
    const free = freeWeekday(s.days)
    return free === null ? next : setWeekday(next, free, dayId)
  }
  if (s?.type === 'rotation' && isConfigured(s) && s.steps.length < 14) {
    let at = s.steps.length
    while (at > 0 && !s.steps[at - 1]) at--
    const anchor = s.anchor && s.anchor.stepIndex >= at ? { ...s.anchor, stepIndex: s.anchor.stepIndex + 1 } : s.anchor
    return { ...next, schedule: { ...s, steps: [...s.steps.slice(0, at), dayId, ...s.steps.slice(at)], anchor } }
  }
  return next
}

/** Trainingstag aus einem Plan nehmen (samt Rhythmus) – der Trainingstag selbst bleibt. */
export function removeDayFromProgram(p: Program, dayId: string): Program {
  const dayIds = p.dayIds.filter((id) => id !== dayId)
  return { ...p, dayIds, schedule: restrictSchedule(p.schedule, dayIds) }
}

/** Wochenzahl gleichmäßig auf die Trainingstage verteilen (jeder mind. 1×), z. B. 3 auf 2 Tage → 2 + 1. */
export function defaultPerDay(dayIds: readonly string[], perWeek: number): Record<string, number> {
  const n = dayIds.length
  if (n === 0) return {}
  const total = Math.max(n, Math.min(7, Math.round(perWeek) || n))
  const base = Math.floor(total / n)
  const extra = total % n
  return Object.fromEntries(dayIds.map((id, i) => [id, Math.min(7, base + (i < extra ? 1 : 0))]))
}

/** Häufigkeiten passend zur Auswahl: abgewählte Tage fallen raus, neue kommen mit 1× dazu (Reihenfolge = Auswahl). */
export function syncPerDay(perDay: Record<string, number>, dayIds: readonly string[]): Record<string, number> {
  return Object.fromEntries(dayIds.map((id) => [id, Math.max(1, Math.min(7, Math.round(perDay[id] ?? 1)))]))
}

/** Sinnvoll verteilte Wochentage (0 = Mo) für n Trainings – wie in der Einführung. */
const SPREAD: Record<number, number[]> = {
  1: [2],
  2: [0, 3],
  3: [0, 2, 4],
  4: [0, 1, 3, 4],
  5: [0, 1, 2, 4, 5],
  6: [0, 1, 2, 3, 4, 5],
  7: [0, 1, 2, 3, 4, 5, 6],
}

/**
 * Vorschlag für feste Wochentage beim Wechsel von „flexibel“: so viele Tage wie das Wochenziel, gut verteilt,
 * die Trainingstage abwechselnd nach ihrer Häufigkeit (Oberkörper 2× + Unterkörper 1× → Mo OK · Mi UK · Fr OK).
 */
export function prefillWeekdays(
  dayIds: readonly string[],
  perDay: Record<string, number>,
  goal: number,
): (string | null)[] {
  const out: (string | null)[] = Array(7).fill(null)
  if (dayIds.length === 0) return out
  const left = new Map(dayIds.map((id) => [id, Math.max(1, perDay[id] ?? 1)]))
  const order: string[] = []
  while (order.length < 7 && [...left.values()].some((n) => n > 0))
    for (const id of dayIds) {
      if ((left.get(id) ?? 0) <= 0) continue
      order.push(id)
      left.set(id, left.get(id)! - 1)
    }
  const n = Math.max(1, Math.min(7, Math.round(goal) || order.length))
  SPREAD[n].forEach((d, i) => (out[d] = order[i % order.length]))
  return out
}

/** Auf feste Wochentage umstellen – gut verteilt vorbelegt. */
export function toWeekdays(p: Program): Program {
  const goal = isConfigured(p.schedule) ? weeklyGoal(p.schedule) : p.dayIds.length
  const per = p.schedule?.type === 'flexible' ? p.schedule.perDay : undefined
  return {
    ...p,
    schedule: { type: 'weekdays', days: prefillWeekdays(p.dayIds, per ?? defaultPerDay(p.dayIds, goal), goal) },
  }
}

/** Auf flexibel: nur die Wochenzahl zählt – jedes Training, jede Reihenfolge. */
export function toFlexible(p: Program): Program {
  return setWeekTotal(p, isConfigured(p.schedule) ? weeklyGoal(p.schedule) : p.dayIds.length)
}

/** Trainings pro Woche ohne Vorgabe je Trainingstag. */
export function setWeekTotal(p: Program, n: number): Program {
  return { ...p, schedule: { type: 'flexible', perWeek: Math.max(1, Math.min(7, Math.round(n) || 1)) } }
}

/** Wochenzahl auf die Trainingstage verteilen (jeder bekommt sein eigenes Soll) – freiwillig. */
export function toPerDay(p: Program): Program {
  const goal = isConfigured(p.schedule) ? weeklyGoal(p.schedule) : p.dayIds.length
  const perDay = defaultPerDay(p.dayIds, goal)
  return { ...p, schedule: { type: 'flexible', perWeek: Math.max(1, Math.min(7, perDayTotal(perDay))), perDay } }
}

/** Einen Wochentag belegen (null = Ruhetag). */
export function setWeekday(p: Program, i: number, dayId: string | null): Program {
  const days = p.schedule?.type === 'weekdays' ? p.schedule.days : Array<string | null>(7).fill(null)
  return { ...p, schedule: { type: 'weekdays', days: days.map((d, k) => (k === i ? dayId : d)) } }
}

/** Häufigkeit eines Trainingstags im flexiblen Plan (1–7, zusammen höchstens 7). */
export function setDayFrequency(p: Program, dayId: string, n: number): Program {
  const cur = p.schedule?.type === 'flexible' ? p.schedule : null
  const perDay = cur?.perDay
    ? syncPerDay(cur.perDay, p.dayIds)
    : defaultPerDay(p.dayIds, cur?.perWeek ?? p.dayIds.length)
  const rest = perDayTotal(perDay) - (perDay[dayId] ?? 0)
  const next = { ...perDay, [dayId]: Math.max(1, Math.min(7 - rest, n)) }
  return { ...p, schedule: { type: 'flexible', perWeek: Math.min(7, perDayTotal(next)), perDay: next } }
}

/** Trainingstage im Wechsel auf angetippte Wochentage verteilen (true = Training). */
export function spreadOnWeekdays(on: readonly boolean[], dayIds: readonly string[]): (string | null)[] {
  let k = 0
  return Array.from({ length: 7 }, (_, i) => (on[i] && dayIds.length ? dayIds[k++ % dayIds.length] : null))
}

/** Name ohne Doppelung, z. B. „Ganzkörper 3× (2)“. */
export function uniqueProgramName(name: string, taken: readonly string[]): string {
  const base = name.trim() || 'Plan'
  const lower = new Set(taken.map((t) => t.trim().toLowerCase()))
  if (!lower.has(base.toLowerCase())) return base
  for (let i = 2; i < 100; i++) if (!lower.has(`${base} (${i})`.toLowerCase())) return `${base} (${i})`
  return base
}

export function newProgramId(): string {
  return `pl_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`
}

/** Neuen Plan anlegen und aktivieren – der bisherige (auch der abgeleitete) bleibt pausiert erhalten. */
export function addAndActivate(prefs: ProgramPrefs, plansBefore: readonly { id: string }[], p: Program) {
  const base = materialize(resolvePrograms(prefs, plansBefore))
  return programsPatch(
    [
      ...base,
      {
        ...p,
        name: uniqueProgramName(
          p.name,
          base.map((x) => x.name),
        ),
      },
    ],
    p.id,
  )
}

// ---------------------------------------------------------------------------
// Was ist dran?
// ---------------------------------------------------------------------------

interface DayLike {
  id: string
  exercise_ids: readonly string[]
}

/** Wie oft lief jeder Trainingstag in der Woche (Mo–So) von `day` – nur Trainings vor `day` (oder bis einschließlich). */
export function doneThisWeek(history: readonly HistoryEntry[], day: string, inclusive = false): Map<string, number> {
  const start = shiftDate(day, -weekdayIndex(day))
  const out = new Map<string, number>()
  for (const h of history)
    if (h.planId && h.date >= start && (inclusive ? h.date <= day : h.date < day))
      out.set(h.planId, (out.get(h.planId) ?? 0) + 1)
  return out
}

/**
 * Vorschlag aus den Trainingstagen des aktiven Plans (`days`, in Reihenfolge):
 * - flexibel mit Häufigkeiten: größtes offenes Wochen-Soll zuerst, bei Gleichstand der, der am längsten
 *   nicht dran war (nie trainiert zuerst), dann die Reihenfolge;
 * - sonst der, der am längsten nicht dran war.
 * Tage ohne Übungen nur, wenn es nichts anderes gibt.
 */
export function suggestDay<T extends DayLike>(opts: {
  days: readonly T[]
  schedule: Schedule | null
  history: readonly HistoryEntry[]
  lastDone: ReadonlyMap<string, string | null>
  day: string
}): T | null {
  const { days, schedule, lastDone } = opts
  const filled = days.filter((d) => d.exercise_ids.length > 0)
  if (filled.length === 0) return days[0] ?? null
  const per = schedule?.type === 'flexible' ? schedule.perDay : undefined
  const done = per ? doneThisWeek(opts.history, opts.day) : null
  const open = (id: string) => (per ? (per[id] ?? 0) - (done!.get(id) ?? 0) : 0)
  const last = (id: string) => lastDone.get(id) ?? ''
  let best = filled[0]
  for (const d of filled.slice(1)) {
    const a = open(d.id)
    const b = open(best.id)
    if (a > b || (a === b && last(d.id) < last(best.id))) best = d
  }
  return best
}

export interface DayPick {
  /** Trainingstag für den Tag (Rhythmus oder Vorschlag); null = keiner */
  planId: string | null
  /** Kommt aus festen Wochentagen / der Reihenfolge */
  fromRhythm: boolean
  /** Laut Rhythmus Ruhetag (planId ist dann der Vorschlag für „trotzdem trainieren“) */
  rest: boolean
}

/** Was steht am Tag `day` an? Nur Trainingstage aus `days` (= aktiver Plan) werden vorgeschlagen. */
export function pickDay<T extends DayLike>(opts: {
  days: readonly T[]
  schedule: Schedule | null
  history: readonly HistoryEntry[]
  lastDone: ReadonlyMap<string, string | null>
  day: string
}): DayPick {
  const t = todayPlan(opts.schedule, [...opts.history], opts.day)
  if (t.kind === 'train' && opts.days.some((d) => d.id === t.planId))
    return { planId: t.planId, fromRhythm: true, rest: false }
  return { planId: suggestDay(opts)?.id ?? null, fromRhythm: false, rest: t.kind === 'rest' }
}

/** Nächstes Training ab heute (heute schon trainiert → ab morgen): Trainingstag + Abstand in Tagen. */
export function nextTraining<T extends DayLike>(opts: {
  days: readonly T[]
  schedule: Schedule | null
  history: readonly HistoryEntry[]
  lastDone: ReadonlyMap<string, string | null>
  today: string
  trainedToday: boolean
}): { planId: string; offset: number } | null {
  const start = opts.trainedToday ? 1 : 0
  if (definesDays(opts.schedule)) {
    const list = upcoming(opts.schedule, [...opts.history], opts.today, 8)
    for (let k = start; k < list.length; k++) {
      const p = list[k].plan
      if (p.kind === 'train') return { planId: p.planId, offset: k }
    }
    return null
  }
  const s = suggestDay({ ...opts, day: shiftDate(opts.today, start) })
  return s ? { planId: s.id, offset: start } : null
}

// ---------------------------------------------------------------------------
// Texte
// ---------------------------------------------------------------------------

/** Rhythmus in einer Zeile, z. B. „Flexibel · 3× pro Woche“. */
export function describeProgram(p: Program | null | undefined): string {
  if (!p || !isConfigured(p.schedule)) return 'Ohne festen Rhythmus'
  return describeSchedule(p.schedule)
}

/** Wann ein Trainingstag im Plan dran ist, z. B. „2× pro Woche“, „Mo · Do“, „Schritt 1“; null = nicht im Rhythmus. */
export function dayRhythmLabel(s: Schedule | null | undefined, dayId: string): string | null {
  if (!s) return null
  if (s.type === 'flexible') {
    const n = s.perDay?.[dayId]
    return n ? `${n}× pro Woche` : null
  }
  if (s.type === 'weekdays') {
    const names = s.days.map((d, i) => (d === dayId ? WEEKDAY_SHORT[i] : null)).filter(Boolean)
    return names.length ? names.join(' · ') : null
  }
  const steps = s.steps.map((d, i) => (d === dayId ? i + 1 : null)).filter((x): x is number => x != null)
  return steps.length ? `Schritt ${steps.join(', ')}` : null
}
