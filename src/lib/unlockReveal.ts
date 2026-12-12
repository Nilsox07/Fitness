// Was wurde neu freigeschaltet? (Level-Belohnungen, Farben, Figuren, Erfolgs-Belohnungen)
// Reine Logik; die Enthüllung zeigt components/buddy/UnlockReveal.

import { ACCENTS, SKINS } from './cosmetics'
import { UNLOCKS, type UnlockKind } from './unlocks'

export interface RevealItem {
  kind: UnlockKind
  id: string
  label: string
  /** z. B. „Level 15“ oder Name des Erfolgs */
  reason: string
}

export const KIND_NAME: Record<UnlockKind, string> = {
  accessory: 'Accessoire',
  skin: 'Figur',
  frame: 'Rahmen',
  background: 'Hintergrund',
  title: 'Titel',
  accent: 'Farbe',
  theme: 'Theme',
  variant: 'Farb-Variante',
}

/** Alles, was genau mit diesem Level dazukommt (Level 1 = Startausstattung, nichts zu feiern). */
export function unlocksAtLevel(level: number): RevealItem[] {
  if (level <= 1) return []
  const reason = `Level ${level}`
  const out: RevealItem[] = []
  for (const a of ACCENTS) if (a.minLevel === level) out.push({ kind: 'accent', id: a.id, label: a.label, reason })
  for (const s of SKINS) if (s.minLevel === level) out.push({ kind: 'skin', id: s.id, label: s.label, reason })
  for (const u of UNLOCKS)
    if (u.level === level && !out.some((o) => o.kind === u.kind && o.id === u.id))
      out.push({ kind: u.kind, id: u.id, label: u.label, reason })
  return out
}

/** Belohnungen für frisch erreichte Erfolge. */
export function unlocksForAchievements(ids: readonly string[], names: Record<string, string> = {}): RevealItem[] {
  return UNLOCKS.filter((u) => u.achievement && ids.includes(u.achievement)).map((u) => ({
    kind: u.kind,
    id: u.id,
    label: u.label,
    reason: names[u.achievement!] ?? 'Erfolg',
  }))
}

export const revealKey = (i: Pick<RevealItem, 'kind' | 'id'>) => `${i.kind}:${i.id}`

/**
 * Nur Ungesehenes zeigen. `seen` = null heißt: noch nie etwas gemerkt (erster Start) →
 * alles still als gesehen übernehmen, damit Altes nicht nachträglich gefeiert wird.
 */
export function pickUnseen(
  items: readonly RevealItem[],
  seen: readonly string[] | null,
): { show: RevealItem[]; seen: string[] } {
  if (seen == null) return { show: [], seen: items.map(revealKey) }
  const known = new Set(seen)
  const show = items.filter((i) => !known.has(revealKey(i)))
  return { show, seen: [...seen, ...show.map(revealKey)].slice(-200) }
}
