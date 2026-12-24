// „Neuer Plan“ Schritt für Schritt: Start → wie oft → Aufteilung → Trainings → wann → prüfen. Trainings samt Übungen
// entstehen beim Anlegen in einem Rutsch (usePlanBuilder). Reine Logik – getestet in newPlan.test.ts.

import { normalize } from './exerciseLibrary'
import { STARTER_TEMPLATES, type StarterTemplate } from './starterSets'
import type { Schedule } from './schedule'

type StarterExercises = StarterTemplate['plans'][number]['exercises']

/** Übung im Entwurf: eine eigene (ID) oder eine aus der Vorlage, die erst beim Anlegen entsteht. */
export type DraftItem = { id: string } | { ex: StarterExercises[number] }

/** Trainingstag im Entwurf – angelegt wird erst mit dem ganzen Plan. */
export interface DraftDay {
  key: string
  name: string
  from:
    | { kind: 'own'; id: string }
    | { kind: 'template'; exercises: StarterExercises }
    /** Liste eigener Übungen (aus einem Training, KI-Vorschlag); leer = selbst füllen */
    | { kind: 'list'; ids: string[] }
    /** selbst zusammengestellt bzw. eine geänderte Vorlage – in dieser Reihenfolge */
    | { kind: 'items'; items: DraftItem[] }
}

export type PlanStep = 'start' | 'often' | 'split' | 'trainings' | 'when' | 'check'

/** Fragen beim Anlegen; die Aufteilung gibt es nur beim fertigen Plan. */
export function planSteps(ready: boolean): PlanStep[] {
  return ['start', 'often', ...(ready ? (['split'] as const) : []), 'trainings', 'when', 'check']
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

/** Trainingstage einer Aufteilung; gleichnamige eigene (mit Übungen) werden wiederverwendet statt verdoppelt. `liked` ersetzt „Mag ich nicht“-Übungen. */
export function splitDays(
  split: SplitOption,
  own: readonly OwnDay[],
  liked: (l: StarterExercises) => StarterExercises = (l) => l,
): DraftDay[] {
  return split.days.map((name) => {
    const mine = own.find((p) => p.exercise_ids.length > 0 && normalize(p.name) === normalize(name))
    return mine
      ? { key: `own-${mine.id}`, name: mine.name, from: { kind: 'own', id: mine.id } }
      : { key: `tpl-${name}`, name, from: { kind: 'template', exercises: liked(templateExercises(name)) } }
  })
}

export const itemKey = (i: DraftItem) => ('id' in i ? i.id : `lib-${i.ex.lib}`)

/**
 * Übungen eines Entwurfs-Tags zum Bearbeiten. Vorlagen-Übungen, die es schon als eigene gibt, werden gleich als
 * eigene geführt – sonst ließen sie sich in der Auswahl ein zweites Mal hinzufügen.
 */
export function dayItems(
  d: DraftDay,
  own: readonly OwnDay[],
  mine: readonly { id: string; name: string }[],
): DraftItem[] {
  const f = d.from
  const raw: DraftItem[] =
    f.kind === 'items'
      ? f.items
      : f.kind === 'template'
        ? f.exercises.map((ex) => ({ ex }))
        : (f.kind === 'list' ? f.ids : (own.find((p) => p.id === f.id)?.exercise_ids ?? [])).map((id) => ({ id }))
  const byName = new Map(mine.map((e) => [normalize(e.name), e.id]))
  const seen = new Set<string>()
  return raw
    .map((i) => {
      const id = 'ex' in i ? byName.get(normalize(i.ex.name)) : undefined
      return id ? { id } : i
    })
    .filter((i) => !seen.has(itemKey(i)) && !!seen.add(itemKey(i)))
}

/** Vorlagen-Übungen eines Tags (brauchen beim Anlegen die Bibliothek). */
export function templateItems(d: DraftDay): StarterExercises {
  if (d.from.kind === 'template') return d.from.exercises
  return d.from.kind === 'items' ? d.from.items.flatMap((i) => ('ex' in i ? [i.ex] : [])) : []
}

/** Eintrag verschieben. */
export function moveItem<T>(list: readonly T[], from: number, to: number): T[] {
  const next = [...list]
  const [x] = next.splice(from, 1)
  if (x !== undefined) next.splice(Math.max(0, Math.min(next.length, to)), 0, x)
  return next
}

/** Nächster freier Name: „Training 1“, „Training 2“ … */
export function nextDayName(taken: readonly string[]): string {
  const used = new Set(taken.map(normalize))
  let n = taken.length + 1
  while (used.has(normalize(`Training ${n}`))) n++
  return `Training ${n}`
}

/** Wochenablauf einer Aufteilung, z. B. 4× Ober/Unter → O U O U (für die kleine Vorschau). */
export function weekPattern(days: readonly string[], perWeek: number): string[] {
  if (!days.length) return []
  return Array.from({ length: Math.max(days.length, clampWeek(perWeek)) }, (_, i) => days[i % days.length])
}

/** Start ohne feste Tage: nur die Wochenzahl – die Trainings wechseln sich ab, jede Reihenfolge zählt. */
export function startSchedule(perWeek: number): Schedule {
  return { type: 'flexible', perWeek: clampWeek(perWeek) }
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
