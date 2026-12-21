// Buddy trägt Essen ein: Mahlzeit je Lebensmittel erkennen und kurz zusammenfassen. Reine Logik (getestet).
import { MEALS, MEAL_LABEL, type Meal } from '../types'

/** Angabe der KI („lunch“, „Mittagessen“, „frühs“ …) → Mahlzeit; `null`, wenn nichts Erkennbares dabei ist. */
export function parseMeal(value: unknown): Meal | null {
  const t = typeof value === 'string' ? value.trim().toLowerCase() : ''
  if (!t) return null
  if ((MEALS as string[]).includes(t)) return t as Meal
  // Snack zuerst: „Nachmittagssnack“ und „Vormittag“ sind kein Mittagessen
  if (/snack|zwischen|nachmittag|vormittag/.test(t)) return 'snack'
  if (/früh|frueh|morgen|breakfast/.test(t)) return 'breakfast'
  if (/mittag|lunch/.test(t)) return 'lunch'
  if (/abend|dinner/.test(t)) return 'dinner'
  return null
}

/** Rückmeldung unter der Blase, z. B. „Eingetragen: Frühstück 2 · Mittag 1 · Snack 3“. */
export function loggedNote(meals: readonly Meal[]): string {
  const parts = MEALS.map((m) => ({ m, n: meals.filter((x) => x === m).length })).filter((p) => p.n > 0)
  return `Eingetragen: ${parts.map((p) => `${MEAL_LABEL[p.m]} ${p.n}`).join(' · ')}`
}
