// Übungen tauschen: passende Vorschläge, ungeliebte Übungen und der Abgleich mit dem Plan nach dem Training.
// Reine Logik – getestet in swap.test.ts.

import { normalize, type LibraryExercise } from './exerciseLibrary'
import { variantGroupFor, variantOptions } from './exerciseVariants'

/** „Mag ich nicht“ wird über den Namen gemerkt – gilt so für eigene Übungen und Vorlagen. */
export const isDisliked = (dislikes: readonly string[], name: string) => dislikes.includes(normalize(name))

export function toggleDislike(dislikes: readonly string[], name: string): string[] {
  const n = normalize(name)
  return dislikes.includes(n) ? dislikes.filter((x) => x !== n) : [...dislikes, n]
}

interface Own {
  id: string
  name: string
  muscle_group: string
}

/**
 * Eigene Übungen als Ersatz: gleiche Bewegung zuerst, dann gleicher Muskel; darin zuletzt gemachte vorn.
 * `libOf` = Bibliotheks-ID einer eigenen Übung, `lastDone` = letztes Datum.
 */
export function ownSwaps<T extends Own>(opts: {
  target: { name: string; muscle: string; lib: string | null }
  mine: readonly T[]
  libOf: (id: string) => string | null
  lastDone: (id: string) => string | null
  exclude: ReadonlySet<string>
  dislikes: readonly string[]
}): T[] {
  const { target, libOf, lastDone, exclude, dislikes } = opts
  const family = variantGroupFor(target.lib)?.id ?? null
  const same = (e: T) => !!family && variantGroupFor(libOf(e.id))?.id === family
  return opts.mine
    .filter(
      (e) =>
        !exclude.has(e.id) &&
        !isDisliked(dislikes, e.name) &&
        normalize(e.name) !== normalize(target.name) &&
        (e.muscle_group === target.muscle || same(e)),
    )
    .sort(
      (a, b) =>
        Number(same(b)) - Number(same(a)) ||
        (lastDone(b.id) ?? '').localeCompare(lastDone(a.id) ?? '') ||
        a.name.localeCompare(b.name, 'de'),
    )
}

/** Neue Übungen aus der Bibliothek: Varianten derselben Bewegung (leichtere zuerst), dann gängige für den Muskel. */
export function librarySwaps(opts: {
  target: { name: string; muscle: string; lib: string | null }
  list: readonly LibraryExercise[]
  /** gängige Übungen (Vorlagen) */
  common: readonly string[]
  owned: ReadonlySet<string>
  dislikes: readonly string[]
  limit?: number
}): LibraryExercise[] {
  const byId = new Map(opts.list.map((e) => [e.id, e]))
  const ids = [
    ...(variantOptions(opts.target.lib)?.options ?? []).map((v) => v.id),
    ...opts.common.filter((id) => byId.get(id)?.muscle === opts.target.muscle),
  ]
  return [...new Set(ids)]
    .filter((id) => id !== opts.target.lib && !opts.owned.has(id))
    .map((id) => byId.get(id))
    .filter((e): e is LibraryExercise => !!e && !isDisliked(opts.dislikes, e.name_de))
    .slice(0, opts.limit ?? 5)
}

export type Swap = [from: string, to: string]

export interface PlanChanges {
  /** getauscht: alte → neue Übung (Ketten a→b→c sind zusammengefasst) */
  swapped: Swap[]
  /** zusätzlich gemacht */
  added: string[]
  /** Übungen des Plans, wenn man alles übernimmt */
  next: string[]
}

/**
 * Was wurde im Training anders gemacht als im Plan? Nur wirklich Gemachtes zählt; ausgelassene Übungen bleiben im
 * Plan (vielleicht fehlte nur die Zeit). null = nichts zu fragen.
 */
export function planChanges(
  planIds: readonly string[],
  swaps: readonly Swap[],
  doneIds: readonly string[],
): PlanChanges | null {
  const done = new Set(doneIds)
  const swapped: Swap[] = []
  for (const id of planIds) {
    if (done.has(id)) continue
    let to = id
    const seen = new Set([id])
    for (const [a, b] of swaps) if (a === to && !seen.has(b)) seen.add((to = b))
    if (to !== id && done.has(to) && !planIds.includes(to) && !swapped.some((s) => s[1] === to)) swapped.push([id, to])
  }
  const to = new Map(swapped)
  const taken = new Set([...planIds, ...to.values()])
  const added = [...new Set(doneIds)].filter((id) => !taken.has(id))
  if (!swapped.length && !added.length) return null
  return { swapped, added, next: [...planIds.map((id) => to.get(id) ?? id), ...added] }
}
