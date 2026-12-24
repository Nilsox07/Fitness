// Ablauf der Einführung: Schritte, Körperdaten und Zwischenstand (Weitermachen nach dem Schließen).
// Der Plan selbst entsteht in onboarding.ts. Reine Logik – getestet in onboardingFlow.test.ts.

import type { Sex } from '../types'
import {
  CARDIO_KINDS,
  DAILY,
  DEFAULT_ANSWERS,
  EQUIPMENT,
  FOCUSES,
  GOALS,
  MINUTES,
  PLACES,
  type OnboardingAnswers,
} from './onboarding'

export type IntroStep = 'hello' | 'goal' | 'body' | 'where' | 'week' | 'fine' | 'modules' | 'daily' | 'plan' | 'done'

/**
 * Bildschirme der Einführung (höchstens 8). Beim neuen Plan (Profil → „Plan neu erstellen“) nur die
 * Plan-Fragen; „Alltag“ dann nur, wenn ein Kalorienziel neu berechnet wird.
 */
export function stepOrder(planOnly: boolean, withDaily = false): IntroStep[] {
  if (planOnly) return ['goal', 'where', 'week', 'fine', ...(withDaily ? (['daily'] as const) : []), 'plan']
  return ['hello', 'goal', 'body', 'where', 'week', 'fine', 'modules', 'plan']
}

/** Erlaubte Bereiche der Körperdaten. */
export const BODY_LIMITS = {
  age: [14, 99],
  height: [120, 230],
  weight: [35, 250],
} as const satisfies Record<string, readonly [number, number]>

/** Zahl aus einem Eingabefeld (Komma oder Punkt); null = leer, keine Zahl oder außerhalb der Grenzen. */
export function parseNum(text: string, [lo, hi]: readonly [number, number]): number | null {
  const t = text.trim().replace(',', '.')
  if (!/^\d+(\.\d+)?$/.test(t)) return null
  const n = Number(t)
  return n >= lo && n <= hi ? n : null
}

/** Eingaben im Körper-Schritt (Text, damit Kommas und leere Felder gehen). */
export interface BodyText {
  age: string
  height: string
  weight: string
  /** Zielgewicht – optional */
  target: string
}

export const EMPTY_BODY: BodyText = { age: '', height: '', weight: '', target: '' }

export interface BodyValues {
  sex: Sex
  age: number
  height: number
  weight: number
  /** null = kein Zielgewicht */
  target: number | null
}

/**
 * Körperdaten prüfen: Alter, Größe und Gewicht sind Pflicht, das Zielgewicht ist optional (leer = keins,
 * ungültig = Fehler). Alter und Größe ganzzahlig, Gewichte auf 0,1 kg.
 */
export function parseBody(sex: Sex, t: BodyText): BodyValues | null {
  const age = parseNum(t.age, BODY_LIMITS.age)
  const height = parseNum(t.height, BODY_LIMITS.height)
  const weight = parseNum(t.weight, BODY_LIMITS.weight)
  if (age === null || height === null || weight === null) return null
  let target: number | null = null
  if (t.target.trim()) {
    target = parseNum(t.target, BODY_LIMITS.weight)
    if (target === null) return null
  }
  const kg = (n: number) => Math.round(n * 10) / 10
  return {
    sex,
    age: Math.round(age),
    height: Math.round(height),
    weight: kg(weight),
    target: target === null ? null : kg(target),
  }
}

/** Welches Feld ist (noch) falsch? Nur für Felder mit Eingabe – leere Pflichtfelder zählen nicht als Fehler. */
export function bodyFieldError(t: BodyText): Partial<Record<keyof BodyText, string>> {
  const out: Partial<Record<keyof BodyText, string>> = {}
  if (t.age.trim() && parseNum(t.age, BODY_LIMITS.age) === null) out.age = '14–99'
  if (t.height.trim() && parseNum(t.height, BODY_LIMITS.height) === null) out.height = '120–230'
  if (t.weight.trim() && parseNum(t.weight, BODY_LIMITS.weight) === null) out.weight = '35–250'
  if (t.target.trim() && parseNum(t.target, BODY_LIMITS.weight) === null) out.target = '35–250'
  return out
}

// ---------------------------------------------------------------------------
// Zwischenstand: wer die App mittendrin schließt, macht beim nächsten Start dort weiter
// ---------------------------------------------------------------------------

export interface IntroDraft {
  uid: string
  step: IntroStep
  answers: OnboardingAnswers
  /** null = noch nicht gewählt */
  sex: Sex | null
  body: BodyText
  limitsNote: string
  modules: { nutrition: boolean; watch: boolean; social: boolean; cycle: boolean }
}

const isStr = (v: unknown): v is string => typeof v === 'string'
const oneOf = <T extends string>(v: unknown, ids: readonly T[], fallback: T): T =>
  ids.includes(v as T) ? (v as T) : fallback
const subset = <T extends string>(v: unknown, ids: readonly T[]): T[] =>
  Array.isArray(v) ? [...new Set(v.filter((x): x is T => ids.includes(x as T)))] : []

/** Gespeicherte Antworten prüfen – fehlende oder kaputte Felder bekommen den Standard. */
export function normalizeAnswers(raw: unknown): OnboardingAnswers {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const d = DEFAULT_ANSWERS
  const places = subset(
    r.places,
    PLACES.map((p) => p.id),
  )
  const equipment = subset(
    r.equipment,
    EQUIPMENT.map((e) => e.id),
  )
  const gymDays = Array.isArray(r.gymDays)
    ? [...new Set(r.gymDays.filter((x): x is number => Number.isInteger(x) && x >= 0 && x <= 6))].sort((a, b) => a - b)
    : d.gymDays
  const cardio =
    r.cardio === null || r.cardio === undefined
      ? d.cardio
      : oneOf(
          r.cardio,
          CARDIO_KINDS.map((c) => c.id),
          'run',
        )
  const perWeek = Number(r.cardioPerWeek)
  return {
    goal: oneOf(
      r.goal,
      GOALS.map((g) => g.id),
      d.goal,
    ),
    experience: oneOf(r.experience, ['new', 'some', 'pro'] as const, d.experience),
    places: places.length ? places : d.places,
    equipment: equipment.length ? equipment : d.equipment,
    gymDays,
    flexDays: r.flexDays === true,
    minutes: MINUTES.includes(r.minutes as never) ? (r.minutes as OnboardingAnswers['minutes']) : d.minutes,
    focus: oneOf(
      r.focus,
      FOCUSES.map((f) => f.id),
      d.focus,
    ),
    limits: r.limits === true,
    daily: oneOf(
      r.daily,
      DAILY.map((x) => x.id),
      d.daily,
    ),
    cardio,
    cardioPerWeek: cardio && Number.isFinite(perWeek) ? Math.min(6, Math.max(1, Math.round(perWeek))) : cardio ? 2 : 0,
  }
}

/** Zwischenstand lesen: nur für denselben Nutzer und mit gültigem Schritt (sonst null = von vorn). */
export function normalizeDraft(raw: unknown, uid: string): IntroDraft | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  if (r.uid !== uid) return null
  const steps = stepOrder(false)
  const step = steps.includes(r.step as IntroStep) ? (r.step as IntroStep) : null
  if (!step) return null
  const b = (r.body && typeof r.body === 'object' ? r.body : {}) as Record<string, unknown>
  const body: BodyText = {
    age: isStr(b.age) ? b.age.slice(0, 5) : '',
    height: isStr(b.height) ? b.height.slice(0, 5) : '',
    weight: isStr(b.weight) ? b.weight.slice(0, 6) : '',
    target: isStr(b.target) ? b.target.slice(0, 6) : '',
  }
  const sex: Sex | null = r.sex === 'f' || r.sex === 'm' ? r.sex : null
  const m = (r.modules && typeof r.modules === 'object' ? r.modules : {}) as Record<string, unknown>
  // Hinter dem Körper-Schritt, aber Körperdaten unvollständig → zurück zum Körper-Schritt
  const bodyAt = steps.indexOf('body')
  const safeStep = steps.indexOf(step) > bodyAt && !(sex && parseBody(sex, body)) ? 'body' : step
  return {
    uid,
    step: safeStep,
    answers: normalizeAnswers(r.answers),
    sex,
    body,
    limitsNote: isStr(r.limitsNote) ? r.limitsNote.slice(0, 200) : '',
    modules: {
      nutrition: m.nutrition !== false,
      watch: m.watch === true,
      social: m.social !== false,
      cycle: m.cycle === true,
    },
  }
}
