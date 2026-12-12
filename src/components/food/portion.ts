// Sinnvolle Standardmenge beim Eintragen: die Menge vom letzten Mal (gleiches Lebensmittel),
// sonst ein Glas (250 ml) bzw. 100 g. Dazu passende Schnellwahl-Mengen. Reine Logik (portion.test.ts).

import { foodKey } from '../../lib/recentFoods'

type Past = { name: string; amount_g: number | null; date: string; created_at?: string }

/** Letzte eingetragene Menge (g/ml) für dasselbe Lebensmittel – oder null. */
export function lastAmount(name: string, history: readonly Past[]): number | null {
  const key = foodKey(name)
  if (!key) return null
  let best: Past | null = null
  for (const e of history) {
    if (!(e.amount_g && e.amount_g > 0) || foodKey(e.name) !== key) continue
    if (!best || e.date > best.date || (e.date === best.date && (e.created_at ?? '') > (best.created_at ?? '')))
      best = e
  }
  return best ? Math.round(best.amount_g!) : null
}

/** Standardmenge für ein Produkt: letztes Mal, sonst 250 ml (Getränk) bzw. 100 g. */
export function defaultPortion(p: { name: string; isDrink?: boolean }, history: readonly Past[]): number {
  return lastAmount(p.name, history) ?? (p.isDrink ? 250 : 100)
}

/** Schnellwahl-Mengen (aufsteigend, ohne Doppelte), die Standardmenge ist immer dabei. */
export function portionPresets(def: number, isDrink = false): number[] {
  const base = isDrink ? [200, 250, 330, 500] : [50, 100, 150, 200, 250]
  const all = [...new Set([...base, Math.round(def)].filter((n) => n > 0))].sort((a, b) => a - b)
  if (all.length <= 6) return all
  // zu viele: die Standardmenge behalten, die am weitesten entfernte Größe weglassen
  const far = all.reduce((f, n) => (Math.abs(n - def) > Math.abs(f - def) ? n : f), all[0])
  return all.filter((n) => n !== far)
}

/**
 * Schrittweite für −/+ bei der Mengenwahl: kleine Mengen fein, große grob.
 * Gramm: 5 bis 50 g, 10 bis 250 g, 25 bis 1000 g, sonst 50. Getränke (ml): 10 bis 100 ml, sonst 50.
 * `dir` = Richtung (−1/+1), damit „−“ an einer Grenze den feineren Schritt nimmt (250 → 240, nicht 225).
 */
export function amountStep(amount: number, isDrink = false, dir: 1 | -1 = 1): number {
  const a = Math.max(0, amount) + (dir < 0 ? -0.001 : 0)
  if (isDrink) return a < 100 ? 10 : 50
  if (a < 50) return 5
  if (a < 250) return 10
  if (a < 1000) return 25
  return 50
}

/** Menge um einen Schritt ändern und auf das Raster runden (z. B. 83 g + → 90 g). */
export function stepAmount(amount: number, dir: 1 | -1, isDrink = false): number {
  const s = amountStep(amount, isDrink, dir)
  const next = dir > 0 ? Math.floor(amount / s) * s + s : Math.ceil(amount / s) * s - s
  return Math.max(0, next)
}
