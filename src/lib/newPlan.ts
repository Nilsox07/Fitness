// „Neuer Plan“ auf einer Seite: Wie oft? → Aufteilung antippen → fertig. Trainingstage samt Übungen entstehen
// beim Anlegen in einem Rutsch (usePlanBuilder). Reine Logik – getestet in newPlan.test.ts.

import { normalize } from './exerciseLibrary'
import { STARTER_TEMPLATES, type StarterTemplate } from './starterSets'
import { defaultPerDay } from './programs'
import type { Schedule } from './schedule'

type StarterExercises = StarterTemplate['plans'][number]['exercises']

/** Trainingstag im Entwurf – angelegt wird erst mit dem ganzen Plan. */
export interface DraftDay {
  key: string
  name: string
  from:
    | { kind: 'own'; id: string }
    | { kind: 'template'; exercises: StarterExercises }
    /** Liste eigener Übungen (aus einem Training, KI-Vorschlag); leer = selbst füllen */
    | { kind: 'list'; ids: string[] }
}

export type SplitId = 'fullbody' | 'upperlower' | 'ppl' | 'mixed'

export interface SplitOption {
  id: SplitId
  /** wird auch der Name des Plans */
  title: string
  hint: string
  days: string[]
}

const DAYS = new Map(STARTER_TEMPLATES.flatMap((t) => t.plans).map((p) => [p.name, p.exercises]))

const SPLITS: Record<SplitId, SplitOption> = {
  fullbody: {
    id: 'fullbody',
    title: 'Ganzkörper',
    hint: 'Jedes Mal alles – ideal zum Einstieg',
    days: ['Ganzkörper A', 'Ganzkörper B'],
  },
  upperlower: {
    id: 'upperlower',
    title: 'Oberkörper & Unterkörper',
    hint: 'Zwei Schwerpunkte im Wechsel',
    days: ['Oberkörper', 'Unterkörper'],
  },
  ppl: {
    id: 'ppl',
    title: 'Push Pull Beine',
    hint: 'Drücken, Ziehen und Beine getrennt',
    days: ['Push', 'Pull', 'Beine'],
  },
  mixed: {
    id: 'mixed',
    title: 'Fünfer-Split',
    hint: 'Ober/Unter und Push Pull Beine kombiniert',
    days: ['Oberkörper', 'Unterkörper', 'Push', 'Pull', 'Beine'],
  },
}

const FOR_WEEK: Record<number, SplitId[]> = {
  1: ['fullbody'],
  2: ['fullbody', 'upperlower'],
  3: ['fullbody', 'ppl', 'upperlower'],
  4: ['upperlower', 'ppl', 'fullbody'],
  5: ['mixed', 'ppl', 'upperlower'],
  6: ['ppl', 'upperlower', 'mixed'],
  7: ['ppl', 'upperlower', 'mixed'],
}

export const clampWeek = (n: number) => Math.max(1, Math.min(7, Math.round(n) || 3))

/** Passende Aufteilungen zur Wochenzahl, die beste zuerst. Bei 1× genügt ein Ganzkörper-Tag. */
export function splitsFor(perWeek: number): SplitOption[] {
  const n = clampWeek(perWeek)
  return FOR_WEEK[n].map((id) => (n === 1 ? { ...SPLITS[id], days: SPLITS[id].days.slice(0, 1) } : SPLITS[id]))
}

export const templateExercises = (name: string): StarterExercises => DAYS.get(name) ?? []

interface OwnDay {
  id: string
  name: string
  exercise_ids: readonly string[]
}

/** Trainingstage einer Aufteilung; gleichnamige eigene (mit Übungen) werden wiederverwendet statt verdoppelt. */
export function splitDays(split: SplitOption, own: readonly OwnDay[]): DraftDay[] {
  return split.days.map((name) => {
    const mine = own.find((p) => p.exercise_ids.length > 0 && normalize(p.name) === normalize(name))
    return mine
      ? { key: `own-${mine.id}`, name: mine.name, from: { kind: 'own', id: mine.id } }
      : { key: `tpl-${name}`, name, from: { kind: 'template', exercises: templateExercises(name) } }
  })
}

/** Wochenablauf einer Aufteilung, z. B. 4× Ober/Unter → O U O U (für die kleine Vorschau). */
export function weekPattern(days: readonly string[], perWeek: number): string[] {
  if (!days.length) return []
  return Array.from({ length: Math.max(days.length, clampWeek(perWeek)) }, (_, i) => days[i % days.length])
}

/** Flexibler Start-Rhythmus: Wochenzahl auf die Tage verteilt; bei mehr Tagen als Trainings einfach im Wechsel. */
export function startSchedule(dayIds: readonly string[], perWeek: number): Schedule {
  const n = clampWeek(perWeek)
  return dayIds.length > n
    ? { type: 'flexible', perWeek: n }
    : { type: 'flexible', perWeek: n, perDay: defaultPerDay(dayIds, n) }
}

/** KI-Vorschlag als Entwurf: nur eigene Übungen, jede je Tag einmal. */
export function suggestionDays(
  list: readonly { name: string; exercises: readonly string[] }[],
  mine: readonly { id: string; name: string }[],
): DraftDay[] {
  const byName = new Map(mine.map((e) => [e.name.trim().toLowerCase(), e.id]))
  return list.map((s, i) => ({
    key: `ai-${i}`,
    name: s.name,
    from: {
      kind: 'list',
      ids: [...new Set(s.exercises.map((n) => byName.get(n.trim().toLowerCase())).filter((x): x is string => !!x))],
    },
  }))
}
