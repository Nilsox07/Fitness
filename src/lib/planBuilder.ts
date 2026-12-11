/**
 * „Neuer Plan“ in einem Schritt: Vorlagen für einzelne Pläne, Plan aus einem
 * vergangenen Training und ein passender Name für eigene Zusammenstellungen.
 */
import { normalize } from './exerciseLibrary'
import { STARTER_TEMPLATES, type StarterTemplate } from './starterSets'
import type { MuscleGroup } from '../types'

export interface PlanPreset {
  id: string
  name: string
  /** kurze Zeile unter dem Namen */
  hint: string
  template: StarterTemplate
}

const HINT: Record<string, string> = {
  Push: 'Brust, Schultern, Trizeps',
  Pull: 'Rücken, Bizeps',
  Beine: 'Kniebeuge, Beinpresse, Waden',
  Oberkörper: 'Drücken und Ziehen',
  Unterkörper: 'Beine, Gesäß, Bauch',
  Ganzkörper: 'Alles in einer Einheit',
}

/** Einzelne Pläne aus den Starter-Vorlagen – je Name nur einmal, „Ganzkörper A“ heißt hier „Ganzkörper“. */
export const PLAN_PRESETS: PlanPreset[] = (() => {
  const out: PlanPreset[] = []
  const seen = new Set<string>()
  for (const t of STARTER_TEMPLATES)
    for (const p of t.plans) {
      const name = p.name.replace(/ [AB]$/, '')
      if (seen.has(name)) continue
      seen.add(name)
      out.push({
        id: normalize(name),
        name,
        hint: HINT[name] ?? `${p.exercises.length} Übungen`,
        template: { ...t, plans: [{ name, exercises: p.exercises }] },
      })
    }
  const order = ['Push', 'Pull', 'Beine', 'Oberkörper', 'Unterkörper', 'Ganzkörper']
  return out.sort((a, b) => order.indexOf(a.name) - order.indexOf(b.name))
})()

/** Übungen eines Trainings in der Reihenfolge, in der sie gemacht wurden (Aufwärmsätze zählen mit). */
export function exerciseOrder(sets: { exercise_id: string; created_at: string }[]): string[] {
  const first = new Map<string, string>()
  for (const s of sets) {
    const prev = first.get(s.exercise_id)
    if (prev == null || s.created_at < prev) first.set(s.exercise_id, s.created_at)
  }
  return [...first.entries()].sort((a, b) => (a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : 0)).map(([id]) => id)
}

/** Kurzer Name aus den häufigsten Muskelgruppen, z. B. „Brust & Trizeps“. */
export function suggestPlanName(groups: MuscleGroup[]): string {
  const ignore = new Set<MuscleGroup>(['Sonstige'])
  const count = new Map<MuscleGroup, number>()
  for (const g of groups) if (!ignore.has(g)) count.set(g, (count.get(g) ?? 0) + 1)
  const top = [...count.entries()].sort((a, b) => b[1] - a[1]).map(([g]) => g)
  if (top.length === 0) return 'Mein Training'
  if (top.length >= 4) return 'Ganzkörper'
  if (top.length === 1) return top[0]
  return `${top[0]} & ${top[1]}`
}

/** Name, der noch nicht vergeben ist: „Push“, sonst „Push 2“, „Push 3“ … */
export function uniquePlanName(name: string, taken: string[]): string {
  const used = new Set(taken.map(normalize))
  if (!used.has(normalize(name))) return name
  for (let n = 2; n < 100; n++) {
    const next = `${name} ${n}`
    if (!used.has(normalize(next))) return next
  }
  return name
}
