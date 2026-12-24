import { BREAK_MIN_DAYS, sinceText, type Comeback } from './comeback'
import { FATIGUE_NOTICE, fatigueFactor, typicalFatigue } from './fatigue'
import type { Exercise, MuscleGroup, SetType, SetWithDate, WorkoutSet } from '../types'
import { localDate } from './day'
import { parseLadder } from './weights'

type PerformedSet = Pick<WorkoutSet, 'reps'> & Partial<Pick<WorkoutSet, 'reps_right' | 'duration_s'>>

/**
 * Wurde der Satz wirklich gemacht? Vorlagen-Sätze werden mit 0 Wdh angelegt und
 * erst im Gym ausgefüllt — solange keine Seite Wdh hat, zählt der Satz nirgends
 * (keine Session, kein XP, kein Rekord, kein Tipp).
 */
export function isPerformed(s: PerformedSet): boolean {
  return s.reps > 0 || (s.reps_right ?? 0) > 0 || (s.duration_s ?? 0) > 0
}

/** Zeit-Satz ohne Wdh. (Home-Workout) – zählt als Training, aber nicht für Kraft-Werte. */
export const isTimedSet = (s: PerformedSet): boolean => (s.duration_s ?? 0) > 0 && s.reps <= 0

/** Nur tatsächlich ausgeführte Sätze. */
export function onlyPerformed<T extends PerformedSet>(sets: T[]): T[] {
  return sets.filter(isPerformed)
}

/** Eindeutige Trainings-Tage (nur Tage mit mind. einem ausgeführten Satz). */
export function sessionDates(sets: (PerformedSet & { date: string })[]): string[] {
  return [...new Set(onlyPerformed(sets).map((s) => s.date))]
}

/**
 * Nur die schweren Arbeitssätze — Basis für Kraft-Fortschritt, 1RM, PRs und den
 * Steigerungs-Tipp. Aufwärm- und Dropsätze werden hier ausgeblendet, damit sie
 * die Kraftwerte nicht verfälschen (sie zählen weiterhin ins Gesamt-Volumen).
 * Nicht ausgefüllte Sätze (0 Wdh) zählen ebenfalls nicht.
 */
export function onlyWorking<T extends { set_type: SetType } & PerformedSet>(sets: T[]): T[] {
  // Zeit-Sätze (Home-Workout) zählen als Training, aber nicht für Kraft-Werte (1RM, Volumen, Tipps)
  return sets.filter((s) => s.set_type === 'working' && isPerformed(s) && !isTimedSet(s))
}

/** Bestes geschätztes 1RM eines Satzes — bei einseitigen Übungen die stärkere Seite. */
export function setBest1RM(s: VolumeSet): number {
  return Math.max(estimate1RM(s.weight, s.reps), estimate1RM(s.weight_right ?? 0, s.reps_right ?? 0))
}

/**
 * Geschätztes 1-Rep-Max (1RM) nach der Epley-Formel.
 * 1RM = Gewicht × (1 + Wdh / 30). Bei 1 Wdh entspricht es dem Gewicht.
 */
export function estimate1RM(weight: number, reps: number): number {
  if (reps <= 0 || weight <= 0) return 0
  if (reps === 1) return weight
  return weight * (1 + reps / 30)
}

type VolumeSet = Pick<WorkoutSet, 'reps' | 'weight'> & Partial<Pick<WorkoutSet, 'reps_right' | 'weight_right'>>

/** Volumen eines Satzes: Wdh × Gewicht (bei einseitigen Übungen plus rechte Seite). */
export function setVolume(set: VolumeSet): number {
  const right = set.reps_right != null && set.weight_right != null ? set.reps_right * set.weight_right : 0
  return set.reps * set.weight + right
}

/** Gesamtvolumen mehrerer Sätze. */
export function totalVolume(sets: VolumeSet[]): number {
  return sets.reduce((sum, s) => sum + setVolume(s), 0)
}

/** Rundet auf eine Nachkommastelle (für Anzeige/Vergleiche). */
export function round1(n: number): number {
  return Math.round(n * 10) / 10
}

// ---------------------------------------------------------------------------
// Sätze zu Trainings-Sessions gruppieren
// ---------------------------------------------------------------------------

export interface SessionSummary {
  date: string
  /** schwerstes in der Session verwendetes Gewicht */
  topWeight: number
  /** bestes geschätztes 1RM der Session */
  bestEstimated1RM: number
  /** Volumen der Session */
  volume: number
  sets: Pick<WorkoutSet, 'reps' | 'weight' | 'set_number' | 'to_failure'>[]
}

/**
 * Fasst Sätze (einer einzelnen Übung) pro Trainingstag zusammen.
 * Ergebnis aufsteigend nach Datum sortiert.
 */
export function summarizeSessions(sets: SetWithDate[]): SessionSummary[] {
  const byDate = new Map<string, SetWithDate[]>()
  for (const s of onlyPerformed(sets)) {
    const list = byDate.get(s.date) ?? []
    list.push(s)
    byDate.set(s.date, list)
  }

  const sessions: SessionSummary[] = []
  for (const [date, daySets] of byDate) {
    const topWeight = Math.max(...daySets.map((s) => s.weight))
    const bestEstimated1RM = Math.max(...daySets.map(setBest1RM))
    sessions.push({
      date,
      topWeight,
      bestEstimated1RM: round1(bestEstimated1RM),
      volume: totalVolume(daySets),
      sets: daySets
        .map((s) => ({
          reps: s.reps,
          weight: s.weight,
          set_number: s.set_number,
          to_failure: s.to_failure,
        }))
        .sort((a, b) => a.set_number - b.set_number),
    })
  }
  return sessions.sort((a, b) => a.date.localeCompare(b.date))
}

// ---------------------------------------------------------------------------
// Persönliche Rekorde (PRs)
// ---------------------------------------------------------------------------

export interface PersonalRecords {
  maxWeight: number
  maxReps: number
  maxEstimated1RM: number
  maxVolumeSession: number
}

export function personalRecords(allSets: SetWithDate[]): PersonalRecords {
  const sets = onlyWorking(allSets)
  if (sets.length === 0) {
    return { maxWeight: 0, maxReps: 0, maxEstimated1RM: 0, maxVolumeSession: 0 }
  }
  const sessions = summarizeSessions(sets)
  // Einseitige Übungen: jeweils die stärkere Seite zählt (wie bei der Rekord-Feier).
  return {
    maxWeight: Math.max(
      ...sets.map((s) => Math.max(s.reps > 0 ? s.weight : 0, (s.reps_right ?? 0) > 0 ? (s.weight_right ?? 0) : 0)),
    ),
    maxReps: Math.max(...sets.map((s) => Math.max(s.reps, s.reps_right ?? 0))),
    maxEstimated1RM: round1(Math.max(...sets.map(setBest1RM))),
    maxVolumeSession: Math.max(...sessions.map((s) => s.volume)),
  }
}

/**
 * Faire Fortschritts-Kennzahl: Anzahl Übungen, bei denen diesen Monat ein neuer
 * bester geschätzter 1RM aufgestellt wurde (unabhängig vom absoluten Kraftniveau).
 * So zählt Verbesserung — nicht, wer absolut am stärksten ist.
 */
export function monthlyPrCount(sets: SetWithDate[], today = new Date()): number {
  const month = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`
  const byEx = new Map<string, { before: number; cur: number }>()
  for (const s of onlyWorking(sets)) {
    const e1 = setBest1RM(s)
    const rec = byEx.get(s.exercise_id) ?? { before: 0, cur: 0 }
    if (s.date.startsWith(month)) rec.cur = Math.max(rec.cur, e1)
    else rec.before = Math.max(rec.before, e1)
    byEx.set(s.exercise_id, rec)
  }
  let n = 0
  for (const r of byEx.values()) if (r.cur > r.before + 0.01 && r.cur > 0) n++
  return n
}

// ---------------------------------------------------------------------------
// Wochen-Volumen
// ---------------------------------------------------------------------------

/** ISO-Wochenschlüssel "YYYY-Www" für ein Datum (YYYY-MM-DD, lokales Kalenderdatum). */
export function isoWeekKey(dateStr: string): string {
  const d = new Date(dateStr + 'T00:00:00Z')
  const day = d.getUTCDay() || 7
  d.setUTCDate(d.getUTCDate() + 4 - day)
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1))
  const week = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7)
  return `${d.getUTCFullYear()}-W${String(week).padStart(2, '0')}`
}

export interface WeeklyVolume {
  week: string
  volume: number
}

export function weeklyVolume(sets: SetWithDate[]): WeeklyVolume[] {
  const byWeek = new Map<string, number>()
  for (const s of sets) {
    const key = isoWeekKey(s.date)
    byWeek.set(key, (byWeek.get(key) ?? 0) + setVolume(s))
  }
  return [...byWeek.entries()].map(([week, volume]) => ({ week, volume })).sort((a, b) => a.week.localeCompare(b.week))
}

// ---------------------------------------------------------------------------
// Muskel-Zuordnung (Primär + Sekundär)
// ---------------------------------------------------------------------------

/** Sekundärmuskeln zählen anteilig (halb) zu Volumen und Satzzahl. */
export const SECONDARY_FACTOR = 0.5

type ExerciseMuscles = Pick<Exercise, 'id' | 'muscle_group' | 'secondary_muscles'>

/** Muskeln einer Übung mit Gewichtung: primär 1,0, sekundär 0,5. */
function musclesOf(ex: ExerciseMuscles): { muscle: MuscleGroup; weight: number }[] {
  const secondary = (ex.secondary_muscles ?? [])
    .filter((m) => m !== ex.muscle_group)
    .map((m) => ({ muscle: m, weight: SECONDARY_FACTOR }))
  return [{ muscle: ex.muscle_group, weight: 1 }, ...secondary]
}

export interface MuscleMetric {
  muscle: MuscleGroup
  value: number
}

/** Trainingsvolumen (kg) pro Muskel — inkl. anteiliger Sekundärmuskeln. */
export function muscleVolume(sets: SetWithDate[], exercises: ExerciseMuscles[]): MuscleMetric[] {
  const byId = new Map(exercises.map((e) => [e.id, e]))
  const acc = new Map<MuscleGroup, number>()
  for (const s of sets) {
    const ex = byId.get(s.exercise_id)
    if (!ex) continue
    const vol = setVolume(s)
    for (const { muscle, weight } of musclesOf(ex)) {
      acc.set(muscle, (acc.get(muscle) ?? 0) + vol * weight)
    }
  }
  return [...acc.entries()]
    .map(([muscle, value]) => ({ muscle, value: Math.round(value) }))
    .sort((a, b) => b.value - a.value)
}

export type SetLoad = 'low' | 'ok' | 'high'

export interface MuscleSets {
  muscle: MuscleGroup
  sets: number
  status: SetLoad
}

/**
 * Effektive Arbeitssätze pro Muskel in der aktuellen ISO-Woche (primär 1,0,
 * sekundär 0,5). Ampel gegen gängige Richtwerte: <8 zu wenig, >22 sehr viel.
 */
export function weeklyMuscleSets(sets: SetWithDate[], exercises: ExerciseMuscles[], today = new Date()): MuscleSets[] {
  const byId = new Map(exercises.map((e) => [e.id, e]))
  const week = isoWeekKey(localDate(today))
  const acc = new Map<MuscleGroup, number>()
  for (const s of onlyWorking(sets)) {
    if (isoWeekKey(s.date) !== week) continue
    const ex = byId.get(s.exercise_id)
    if (!ex) continue
    for (const { muscle, weight } of musclesOf(ex)) {
      acc.set(muscle, (acc.get(muscle) ?? 0) + weight)
    }
  }
  return [...acc.entries()]
    .map(([muscle, raw]) => {
      const sets = round1(raw)
      const status: SetLoad = sets < 8 ? 'low' : sets > 22 ? 'high' : 'ok'
      return { muscle, sets, status }
    })
    .sort((a, b) => b.sets - a.sets)
}

// ---------------------------------------------------------------------------
// Balance (Drücken/Ziehen, Ober-/Unterkörper) & Regeneration
// ---------------------------------------------------------------------------

export type MovementCategory = 'push' | 'pull' | 'legs' | 'core' | 'other'

export const MUSCLE_CATEGORY: Record<MuscleGroup, MovementCategory> = {
  Brust: 'push',
  Schultern: 'push',
  Trizeps: 'push',
  Rücken: 'pull',
  Bizeps: 'pull',
  Unterarme: 'pull',
  Beine: 'legs',
  Beinbeuger: 'legs',
  Waden: 'legs',
  Gesäß: 'legs',
  Bauch: 'core',
  Ganzkörper: 'other',
  Sonstige: 'other',
}

const UPPER: MovementCategory[] = ['push', 'pull']

export interface BalanceStats {
  push: number
  pull: number
  legs: number
  core: number
  upper: number
  lower: number
}

/** Volumen-Verteilung nach Bewegungsmuster (für Schieflagen-Check). */
export function balanceStats(sets: SetWithDate[], exercises: ExerciseMuscles[]): BalanceStats {
  const out: BalanceStats = { push: 0, pull: 0, legs: 0, core: 0, upper: 0, lower: 0 }
  for (const { muscle, value } of muscleVolume(sets, exercises)) {
    const cat = MUSCLE_CATEGORY[muscle] ?? 'other'
    if (cat !== 'other') out[cat] += value
    if (UPPER.includes(cat)) out.upper += value
    else if (cat === 'legs') out.lower += value
  }
  return out
}

export interface MuscleRecovery {
  muscle: MuscleGroup
  lastDate: string
  daysAgo: number
}

/** Wann wurde jeder Muskel zuletzt (primär oder sekundär) trainiert? */
export function lastTrainedPerMuscle(
  sets: SetWithDate[],
  exercises: ExerciseMuscles[],
  today = new Date(),
): MuscleRecovery[] {
  const byId = new Map(exercises.map((e) => [e.id, e]))
  const last = new Map<MuscleGroup, string>()
  for (const s of onlyPerformed(sets)) {
    const ex = byId.get(s.exercise_id)
    if (!ex) continue
    for (const { muscle } of musclesOf(ex)) {
      const prev = last.get(muscle)
      if (!prev || s.date > prev) last.set(muscle, s.date)
    }
  }
  const todayStr = localDate(today)
  return [...last.entries()]
    .map(([muscle, lastDate]) => {
      const daysAgo = Math.round((Date.parse(todayStr) - Date.parse(lastDate)) / 86400000)
      return { muscle, lastDate, daysAgo }
    })
    .sort((a, b) => b.daysAgo - a.daysAgo)
}

// ---------------------------------------------------------------------------
// Trainingshäufigkeit
// ---------------------------------------------------------------------------

export interface FrequencyStats {
  totalSessions: number
  /** aktuelle Streak in Wochen (aufeinanderfolgende Wochen mit Training) */
  weekStreak: number
  sessionsPerWeek: number
}

/**
 * @param workoutDates eindeutige Trainings-Daten (YYYY-MM-DD)
 * @param today Referenzdatum (für Tests injizierbar)
 */
export function frequencyStats(workoutDates: string[], today = new Date()): FrequencyStats {
  const unique = [...new Set(workoutDates)].sort()
  if (unique.length === 0) {
    return { totalSessions: 0, weekStreak: 0, sessionsPerWeek: 0 }
  }

  const weeks = new Set(unique.map(isoWeekKey))

  // Streak: ab dieser Woche rückwärts zählen
  let streak = 0
  const cursor = new Date(today)
  // Laufende Woche noch ohne Training? Dann zählt die Serie bis letzte Woche weiter (nicht montags 0).
  {
    const key = isoWeekKey(localDate(cursor))
    if (!weeks.has(key)) cursor.setDate(cursor.getDate() - 7)
  }
  // Auf Wochenbeginn-unabhängige Zählung: wir prüfen Wochenschlüssel je 7 Tage zurück
  // (lokales Datum, damit der Wochenwechsel nicht von der UTC-Verschiebung abhängt)
  for (;;) {
    const key = isoWeekKey(localDate(cursor))
    if (weeks.has(key)) {
      streak++
      cursor.setDate(cursor.getDate() - 7)
    } else {
      break
    }
  }

  const first = new Date(unique[0] + 'T00:00:00Z')
  const spanWeeks = Math.max(1, Math.ceil((today.getTime() - first.getTime()) / (7 * 86400000)))

  return {
    totalSessions: unique.length,
    weekStreak: streak,
    sessionsPerWeek: round1(unique.length / spanWeeks),
  }
}

// ---------------------------------------------------------------------------
// Kompakte Trainings-Zusammenfassung (als KI-Kontext)
// ---------------------------------------------------------------------------

type ExerciseNamed = ExerciseMuscles & Pick<Exercise, 'name'>

/**
 * Verdichtet die Trainingsdaten zu einem kompakten Objekt für die KI
 * (Wochenreview, Coach-Chat). Bewusst klein gehalten, um Tokens zu sparen.
 */
export function trainingSummary(sets: SetWithDate[], exercises: ExerciseNamed[], today = new Date()) {
  const freq = frequencyStats(sessionDates(sets), today)
  const weeks = weeklyVolume(sets).slice(-6)
  const perMuscleSets = weeklyMuscleSets(sets, exercises, today)
  const balance = balanceStats(sets, exercises)
  const recovery = lastTrainedPerMuscle(sets, exercises, today).map((r) => ({
    muskel: r.muscle,
    tageHer: r.daysAgo,
  }))

  const byId = new Map(exercises.map((e) => [e.id, e]))
  const byExercise = new Map<string, SetWithDate[]>()
  for (const s of sets) {
    const list = byExercise.get(s.exercise_id) ?? []
    list.push(s)
    byExercise.set(s.exercise_id, list)
  }
  const exerciseStats = [...byExercise.entries()]
    .map(([id, exSets]) => {
      const ex = byId.get(id)
      const sessions = summarizeSessions(onlyWorking(exSets))
      const last = sessions[sessions.length - 1]
      const prs = personalRecords(exSets)
      return {
        uebung: ex?.name ?? 'Übung',
        letztesTopGewicht: last?.topWeight ?? 0,
        bestes1RM: prs.maxEstimated1RM,
        sessions: sessions.length,
      }
    })
    .sort((a, b) => b.bestes1RM - a.bestes1RM)
    .slice(0, 12)

  return {
    haeufigkeit: {
      trainingsGesamt: freq.totalSessions,
      wochenStreak: freq.weekStreak,
      proWoche: freq.sessionsPerWeek,
    },
    wochenVolumenKg: weeks.map((w) => ({ woche: w.week, volumen: Math.round(w.volume) })),
    saetzeProMuskelDieseWoche: perMuscleSets.map((m) => ({
      muskel: m.muscle,
      saetze: m.sets,
      status: m.status,
    })),
    balance,
    regeneration: recovery,
    uebungen: exerciseStats,
  }
}

// ---------------------------------------------------------------------------
// Gewichts-Steigerungs-Tipp (Double Progression)
// ---------------------------------------------------------------------------

export type ProgressionAction = 'start' | 'increase' | 'hold' | 'deload' | 'comeback'

export interface ProgressionSuggestion {
  action: ProgressionAction
  /** empfohlenes Arbeitsgewicht fürs nächste Training */
  suggestedWeight: number
  reason: string
}

/** Mindestdauer eines Plateaus in Tagen (kurze Schwankungen sind normal). */
export const PLATEAU_MIN_DAYS = 28

const daysApart = (a: string, b: string) => (Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86400000

/**
 * Plateau = die letzten 4 Sessions übertreffen die beste Leistung davor nicht
 * (geschätztes 1RM, 1 % Toleranz) über mind. 4 Wochen. Folge: Gewicht HALTEN
 * (kein Zurücksetzen – dafür gibt es keinen Beleg), nur Hinweis.
 */
export function isPlateau(sessions: Pick<SessionSummary, 'date' | 'bestEstimated1RM'>[]): boolean {
  if (sessions.length < 5) return false
  const recent = sessions.slice(-4)
  const before = sessions.slice(-10, -4)
  const best = Math.max(...before.map((s) => s.bestEstimated1RM))
  if (!(best > 0)) return false
  const noProgress = recent.every((s) => s.bestEstimated1RM <= best * 1.01)
  return (
    noProgress && daysApart(sessions[sessions.length - 5].date, sessions[sessions.length - 1].date) >= PLATEAU_MIN_DAYS
  )
}

/**
 * Echter Rücksetzer = die Leistung sinkt zweimal hintereinander (je > 1 %)
 * und insgesamt um mind. 4 %. Nur dann geht das Gewicht runter.
 */
export function isRegression(sessions: Pick<SessionSummary, 'bestEstimated1RM'>[]): boolean {
  if (sessions.length < 3) return false
  const [a, b, c] = sessions.slice(-3).map((s) => s.bestEstimated1RM)
  if (!(a > 0)) return false
  return b < a * 0.99 && c < b * 0.99 && c <= a * 0.96
}

/** Kontext für den Vorschlag: Vorermüdung je Tag (Sätze) und heute. */
export interface ProgressionContext {
  /** Vorermüdung dieser Übung je Datum (harte Sätze für denselben Muskel davor) */
  fatigue?: Map<string, number>
  /** Vorermüdung heute (null = unbekannt / kein Training) */
  todayFatigue?: number | null
  /** Längere Pause mit dieser Übung (siehe comeback.ts); `via` = Name der Übung, die weiterlief */
  comeback?: (Comeback & { via?: string }) | null
}

/**
 * Bewertet die letzte(n) Session(s) einer Übung und gibt eine transparente
 * Empfehlung nach dem Prinzip der "Double Progression":
 *  - Alle Arbeitssätze am oberen Ende des Wdh.-Bereichs → Gewicht erhöhen.
 *  - Innerhalb des Bereichs → Gewicht halten, mehr Wdh. anstreben.
 *  - Unter dem Bereich → Gewicht halten, sauber werden.
 *  - Stagnation über mehrere Sessions beim selben Gewicht → Deload.
 */
export function progressionSuggestion(
  exercise: Pick<Exercise, 'target_rep_min' | 'target_rep_max' | 'increment'> & {
    weight_steps?: string | null
  },
  allSets: SetWithDate[],
  ctx: ProgressionContext = {},
): ProgressionSuggestion {
  const base = afterBreak(progressionCore(exercise, allSets, ctx), exercise.increment, allSets, ctx)
  const adjusted = adjustForToday(base, exercise.increment, allSets, ctx, parseLadder(exercise.weight_steps))
  return germanKg(onLadder(adjusted, parseLadder(exercise.weight_steps), allSets))
}

/**
 * Länger nicht gemacht? Hat der Muskel mitpausiert, geht es leichter wieder los; wurde er mit einer anderen Übung
 * stärker, darf es mehr sein als damals. Beides vom letzten Arbeitsgewicht aus, in ganzen Stufen.
 */
function afterBreak(
  sug: ProgressionSuggestion,
  increment: number,
  allSets: SetWithDate[],
  ctx: ProgressionContext,
): ProgressionSuggestion {
  const c = ctx.comeback
  const last = summarizeSessions(onlyWorking(allSets)).slice(-1)[0]
  if (!c || !last || last.topWeight <= 0) return sug
  const step = increment > 0 ? increment : 2.5
  const topWeight = last.topWeight
  const head = `Letztes Mal vor ${sinceText(c.days)}: ${topWeight} kg.`
  if (c.kind === 'rested') {
    const k = Math.max(1, Math.round((topWeight * (1 - c.factor)) / step))
    // sehr leichte Gewichte: lieber gleich lassen als halbieren
    const weight = k * step > topWeight * 0.4 ? topWeight : round1(topWeight - k * step)
    return {
      action: 'comeback',
      suggestedWeight: weight,
      reason:
        weight < topWeight
          ? `${head} Der Muskel hat auch pausiert – starte mit ~${weight} kg${c.factor <= 0.85 ? ' und lieber einem Satz weniger' : ''}. Meist bist du schnell wieder beim alten Gewicht.`
          : `${head} Der Muskel hat auch pausiert – nimm heute weniger Wdh. und steigere dich wieder.`,
    }
  }
  const k = Math.floor((topWeight * (c.factor - 1)) / step + 0.4)
  const weight = round1(topWeight + k * step)
  if (k < 1 || weight <= sug.suggestedWeight) return sug
  return {
    action: 'increase',
    suggestedWeight: weight,
    reason: `${head} Seitdem bist du${c.via ? ` bei ${c.via}` : ' beim selben Muskel'} stärker geworden – versuch ${weight} kg.`,
  }
}

/** Trainings seit der letzten langen Pause – davor ist kein fairer Vergleich für Plateau und Rücksetzer. */
function sinceBreak<T extends { date: string }>(sessions: T[]): T[] {
  let from = 0
  for (let i = 1; i < sessions.length; i++)
    if (daysApart(sessions[i - 1].date, sessions[i].date) >= BREAK_MIN_DAYS) from = i
  return sessions.slice(from)
}

/**
 * Maschine mit festen Gewichtsstufen: der Vorschlag muss eine echte Stufe sein – sonst steht oben „Versuch
 * 56,5 kg“, eingetragen wird aber wieder die nächstgelegene Stufe (54). Mehr = nächste Stufe über dem
 * letzten Arbeitsgewicht, weniger = Stufe darunter, halten = nächstgelegene Stufe.
 */
function onLadder(sug: ProgressionSuggestion, ladder: number[], allSets: SetWithDate[]): ProgressionSuggestion {
  if (!ladder.length || sug.suggestedWeight <= 0 || sug.action === 'start') return sug
  const sorted = [...ladder].sort((a, b) => a - b)
  const working = onlyWorking(allSets)
  const lastDate = working.reduce((d, x) => (x.date > d ? x.date : d), '')
  const top = Math.max(0, ...working.filter((x) => x.date === lastDate).map((x) => x.weight))
  const want = sug.suggestedWeight
  let w: number
  if (sug.action === 'increase') {
    // kleinste Stufe ≥ Wunsch, mindestens eine Stufe über dem letzten Gewicht
    w =
      sorted.find((v) => v >= want - 0.01 && v > top + 0.01) ??
      sorted.find((v) => v > top + 0.01) ??
      sorted[sorted.length - 1]
  } else if (want < top - 0.01) {
    // weniger (Deload, Vorermüdung): nächstgelegene Stufe unter dem letzten Gewicht (nicht immer abrunden –
    // sonst wird aus −4 % bei groben Stufen gleich −8 %)
    const below = sorted.filter((v) => v < top - 0.01)
    w = below.length ? below.reduce((b, v) => (Math.abs(v - want) < Math.abs(b - want) ? v : b)) : sorted[0]
  } else {
    w = sorted.reduce((b, v) => (Math.abs(v - want) < Math.abs(b - want) ? v : b))
  }
  if (Math.abs(w - want) < 0.01) return sug
  const fmt = (n: number) => `${n} kg`
  const reason =
    sug.reason.split(fmt(want)).join(fmt(w)) + (sug.action === 'increase' ? ' (nächste Stufe an deiner Maschine)' : '')
  return { ...sug, suggestedWeight: w, reason }
}

/** Gewichte im Text mit Komma (56,5 kg statt 56.5 kg). */
function germanKg(sug: ProgressionSuggestion): ProgressionSuggestion {
  return { ...sug, reason: sug.reason.replace(/(\d+)\.(\d+)(?=\s?kg)/g, '$1,$2') }
}

/**
 * Heute mehr/weniger vorbelastet als beim letzten Mal? Dann den Vorschlag anpassen – in beide Richtungen:
 * War der Muskel letztes Mal vorbelastet (z. B. Butterfly nach Schrägbank) und ist heute frischer, startet
 * der Vorschlag beim „ausgeruhten“ Gewicht statt beim gedrückten Wert vom letzten Mal.
 * Steht heute noch nicht fest (Übungsseite „Nächstes Mal“), gilt die übliche Vorbelastung dieser Übung.
 */
function adjustForToday(
  sug: ProgressionSuggestion,
  increment: number,
  allSets: SetWithDate[],
  ctx: ProgressionContext,
  ladder: number[] = [],
): ProgressionSuggestion {
  if (!ctx.fatigue || sug.suggestedWeight <= 0 || sug.action === 'start') return sug
  const working = onlyWorking(allSets)
  const lastDate = working.reduce((d, s) => (s.date > d ? s.date : d), '')
  if (!lastDate) return sug
  const known = ctx.todayFatigue != null
  const lastFatigue = ctx.fatigue.get(lastDate) ?? 0
  const today = known ? ctx.todayFatigue! : typicalFatigue(ctx.fatigue, [...new Set(working.map((s) => s.date))])
  const ratio = fatigueFactor(today) / fatigueFactor(lastFatigue)
  const sets = (n: number) => `${String(n).replace('.', ',')} ${n === 1 ? 'Satz' : 'Sätze'}`
  if (ratio > 1 + FATIGUE_NOTICE && sug.action === 'comeback') return sug
  if (ratio > 1 + FATIGUE_NOTICE && sug.action !== 'deload')
    return freshUp(sug, increment, ladder, working, ratio, sets(lastFatigue), known)
  // Ohne Wissen über heute nur nach oben korrigieren – runter erst, wenn die Vorbelastung feststeht
  if (!known) return sug
  if (ratio < 1 - FATIGUE_NOTICE) {
    const step = increment > 0 ? increment : 2.5
    const want = sug.suggestedWeight * ratio
    // „Letztes Mal … kg.“ bleibt, der Rat dahinter wird ersetzt – sonst stünde da „bleib“ und „weniger“
    const head = /^Letztes Mal .*? kg\./.exec(sug.reason)?.[0]
    const lead = head ? `${head} ` : ''
    // Weniger als eine halbe Stufe: Gewicht lassen, nur Wdh. dürfen heute fallen
    if (sug.suggestedWeight - want < step * 0.6)
      return {
        ...sug,
        reason: `${lead}Bleib bei ${round1(sug.suggestedWeight)} kg – der Muskel ist heute leicht vorbelastet (${sets(today)} davor), etwas weniger Wdh. sind okay und zählen fair.`,
      }
    // in ganzen Stufen vom bisherigen Gewicht aus (nicht vom Raster 0, 7, 14 …), mindestens eine
    const k = Math.max(1, Math.round((sug.suggestedWeight - want) / step))
    const weight = Math.max(step, round1(sug.suggestedWeight - k * step))
    return {
      ...sug,
      suggestedWeight: weight,
      reason: `${lead}Heute ist der Muskel schon vorbelastet (${sets(today)} davor) – starte mit ~${weight} kg statt ${round1(sug.suggestedWeight)} kg. Zählt in der Auswertung fair.`,
    }
  }
  return sug
}

/**
 * Letztes Mal vorbelastet, heute frischer: Gewicht auf das „ausgeruhte“ Niveau heben – in ganzen Stufen
 * (bzw. Maschinenstufen), eher vorsichtig abgerundet, höchstens 4 Stufen über dem letzten Arbeitsgewicht.
 */
function freshUp(
  sug: ProgressionSuggestion,
  increment: number,
  ladder: number[],
  working: SetWithDate[],
  ratio: number,
  lastSets: string,
  known: boolean,
): ProgressionSuggestion {
  const step = increment > 0 ? increment : 2.5
  const lastDate = working.reduce((d, s) => (s.date > d ? s.date : d), '')
  const top = Math.max(0, ...working.filter((s) => s.date === lastDate).map((s) => s.weight))
  const cur = sug.suggestedWeight
  const gain = cur * ratio - cur
  const cap = Math.max(cur, top + 4 * step)
  let weight = cur
  if (ladder.length) {
    // höchste Maschinenstufe über dem Vorschlag, die nicht deutlich über dem Ziel liegt
    const fits = ladder.filter((v) => v > cur + 0.01 && v - cur <= gain * 1.25 && v <= cap + 0.01)
    if (fits.length) weight = Math.max(...fits)
  } else if (gain >= step * 0.6) {
    weight = Math.min(round1(cur + Math.max(1, Math.floor(gain / step + 0.4)) * step), round1(cap))
  }
  const why = `Da war der Muskel schon vorbelastet (${lastSets} davor)`
  // zu wenig für eine Stufe: Gewicht und Rat bleiben, nur der Hinweis kommt dazu
  if (weight <= cur + 0.01)
    return {
      ...sug,
      reason: `${sug.reason} ${why.replace('Da war', 'Letztes Mal war')} – ${known ? 'heute' : 'ohne das'} sind eher mehr Wdh. drin.`,
    }
  const head = /^Letztes Mal .*? kg\./.exec(sug.reason)?.[0]
  const advice = known
    ? `heute bist du frischer: starte mit ~${weight} kg statt ${round1(cur)} kg.`
    : `ohne das sind ~${weight} kg drin statt ${round1(cur)} kg.`
  return {
    ...sug,
    suggestedWeight: weight,
    reason: head ? `${head} ${why} – ${advice}` : `${why.replace('Da war', 'Letztes Mal war')} – ${advice}`,
  }
}

function progressionCore(
  exercise: Pick<Exercise, 'target_rep_min' | 'target_rep_max' | 'increment'>,
  allSets: SetWithDate[],
  ctx: ProgressionContext,
): ProgressionSuggestion {
  // Nur Arbeitssätze bestimmen die Empfehlung
  const sessions = summarizeSessions(onlyWorking(allSets))
  if (sessions.length === 0) {
    return {
      action: 'start',
      suggestedWeight: 0,
      reason: 'Noch keine Daten — tracke dein erstes Training, dann gibt es einen konkreten Tipp.',
    }
  }

  const last = sessions[sessions.length - 1]
  const topWeight = last.topWeight
  const workingSets = last.sets.filter((s) => s.weight === topWeight)
  const minReps = Math.min(...workingSets.map((s) => s.reps))
  const setCount = workingSets.length
  // „3×10“ nur, wenn alle Sätze gleich waren – sonst „10 + 9 Wdh.“ (ehrlicher)
  const repsText = workingSets.every((s) => s.reps === minReps)
    ? `${setCount}×${minReps}`
    : `${workingSets.map((s) => s.reps).join(' + ')} Wdh.`
  // Wurde am Arbeitsgewicht bis zum Versagen gegangen?
  const reachedFailure = workingSets.some((s) => s.to_failure)
  const { target_rep_min, target_rep_max, increment } = exercise

  // Leistung je Session, bereinigt um Vorermüdung (Butterfly nach Schrägbank zählt fair).
  const adjusted = sinceBreak(sessions).map((s) => ({
    ...s,
    bestEstimated1RM: s.bestEstimated1RM / fatigueFactor(ctx.fatigue?.get(s.date) ?? 0),
  }))
  // Rücksetzer (Leistung sinkt 2× in Folge) → Gewicht runter. Plateau → nur halten.
  const regressed = isRegression(adjusted)
  const stalled = !regressed && isPlateau(adjusted)

  if (minReps >= target_rep_max) {
    // Wie viel höher? Aus geschätztem 1RM das Gewicht ableiten, das dich wieder
    // ans obere Wdh.-Ziel bringt. Sätze NICHT bis zum Versagen → ~2 Wdh Reserve
    // einrechnen (du hättest mehr geschafft), das erhöht den Vorschlag.
    const effectiveReps = minReps + (reachedFailure ? 0 : 2)
    const est = estimate1RM(topWeight, effectiveReps)
    const targetWeight = est / (1 + target_rep_max / 30)
    let steps = Math.round((targetWeight - topWeight) / increment)
    steps = Math.min(Math.max(steps, 1), 4) // mind. 1, max 4 Stufen (Ausreißer-Deckel)
    const next = round1(topWeight + steps * increment)
    const reserve = reachedFailure ? '' : ' – und das ohne bis ans Limit zu gehen'
    return {
      action: 'increase',
      suggestedWeight: next,
      reason:
        steps >= 2
          ? `Letztes Mal ${repsText} @ ${topWeight} kg${reserve}, klar über deinem Ziel (${target_rep_max} Wdh.). Überspring ${steps} Stufen und geh direkt auf ${next} kg.`
          : `Letztes Mal ${repsText} @ ${topWeight} kg${reserve} — am oberen Wdh.-Ziel. Versuch ${next} kg.`,
    }
  }

  if (regressed) {
    const deloaded = round1(topWeight * 0.9)
    return {
      action: 'deload',
      suggestedWeight: deloaded,
      reason: `Deine Leistung ist zweimal in Folge gesunken. Geh auf ~${deloaded} kg und arbeite dich wieder hoch – check Schlaf, Eiweiß und Pausen.`,
    }
  }

  if (stalled && minReps >= target_rep_min) {
    return {
      action: 'hold',
      suggestedWeight: topWeight,
      reason: `Seit ${PLATEAU_MIN_DAYS / 7}+ Wochen gleich bei ${topWeight} kg – bleib dran: eine Wdh. oder ein Satz mehr. Schlaf, Eiweiß und Pausen helfen mit.`,
    }
  }

  if (minReps < target_rep_min) {
    if (reachedFailure) {
      return {
        action: 'hold',
        suggestedWeight: topWeight,
        reason: `Nur ${minReps} Wdh. bis zum Versagen bei ${topWeight} kg — das Gewicht ist noch zu schwer. Bleib dran, bis du mind. ${target_rep_min} Wdh. schaffst.`,
      }
    }
    return {
      action: 'hold',
      suggestedWeight: topWeight,
      reason: `Nur ${minReps} Wdh. bei ${topWeight} kg und nicht bis ans Limit. Nächstes Mal voll ausreizen — dann zeigt sich, ob das Gewicht passt.`,
    }
  }

  // Innerhalb des Bereichs: Gewicht halten, Wdh. steigern
  const within = reachedFailure
    ? `Bleib beim Gewicht, die Wdh. kommen mit der Zeit (Ziel ${target_rep_max}).`
    : `Du hattest noch Reserve — hol mehr Wdh. raus (Ziel ${target_rep_max}), dann steigern.`
  return {
    action: 'hold',
    suggestedWeight: topWeight,
    reason: `Letztes Mal ${setCount}×${minReps} @ ${topWeight} kg. ${within}`,
  }
}
