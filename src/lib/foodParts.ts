// Zusammengesetzte Einträge: „Mischbrot mit Mettwurst“ als EIN Eintrag mit Bestandteilen (jsonb `parts`).

import { MICRO_KEYS, scaleMicros, type Micros } from './micros'
import { entriesFromSaved, normalizeItems, type SavedMealItem } from './savedMeals'
import type { Meal } from '../types'

export type FoodPart = SavedMealItem

interface Values {
  name: string
  amount_g: number | null
  kcal: number
  protein: number
  carbs: number
  fat: number
  fiber?: number
  sugar?: number
  sat_fat?: number
  salt?: number
  fluid_ml?: number | null
  micros?: Micros | null
  barcode?: string | null
}

const r1 = (v: number) => Math.round(v * 10) / 10
const r2 = (v: number) => Math.round(v * 100) / 100

/** Bestandteil aus einer Schätzung/einem Eintrag (nur, was zum Anzeigen und Wiedereintragen nötig ist). */
export function toPart(v: Values): FoodPart {
  return normalizeItems([{ ...v, barcode: v.barcode ?? null }])[0]
}

function sumMicros(list: (Micros | null | undefined)[]): Micros | null {
  const out: Micros = {}
  for (const m of list) {
    if (!m) continue
    for (const k of MICRO_KEYS) if (m[k] != null) out[k] = r1((out[k] ?? 0) + m[k]!)
  }
  return Object.keys(out).length ? out : null
}

/** Ein Eintrag aus mehreren Bestandteilen: Summen + Liste der Teile. */
export function combineParts(name: string, parts: FoodPart[]) {
  const sum = (k: 'kcal' | 'protein' | 'carbs' | 'fat' | 'fiber' | 'sugar' | 'sat_fat' | 'salt') =>
    parts.reduce((s, p) => s + (p[k] ?? 0), 0)
  const grams = parts.every((p) => p.amount_g != null && p.amount_g > 0)
    ? Math.round(parts.reduce((s, p) => s + (p.amount_g ?? 0), 0))
    : null
  const fluid = Math.round(parts.reduce((s, p) => s + (p.fluid_ml ?? 0), 0))
  const micros = sumMicros(parts.map((p) => p.micros))
  return {
    name:
      name.trim().slice(0, 120) ||
      parts
        .map((p) => p.name)
        .join(', ')
        .slice(0, 120),
    amount_g: grams,
    kcal: Math.round(sum('kcal')),
    protein: r1(sum('protein')),
    carbs: r1(sum('carbs')),
    fat: r1(sum('fat')),
    fiber: r1(sum('fiber')),
    sugar: r1(sum('sugar')),
    sat_fat: r1(sum('sat_fat')),
    salt: r2(sum('salt')),
    barcode: null,
    ...(fluid > 0 ? { fluid_ml: fluid } : {}),
    ...(micros ? { micros } : {}),
    parts,
  }
}

/** Bestandteile eines Eintrags (robust gelesen); unter zwei Teilen = kein zusammengesetzter Eintrag. */
export function partsOf(entry: { parts?: unknown }): FoodPart[] {
  const list = normalizeItems(entry.parts)
  return list.length >= 2 ? list : []
}

/** Alle Teile mit demselben Faktor (Portion geändert). */
export function scaleParts(parts: FoodPart[], f: number): FoodPart[] {
  return parts.map((p) => ({
    ...p,
    amount_g: p.amount_g != null ? Math.round(p.amount_g * f) : null,
    kcal: Math.round(p.kcal * f),
    protein: r1(p.protein * f),
    carbs: r1(p.carbs * f),
    fat: r1(p.fat * f),
    fiber: r1(p.fiber * f),
    sugar: r1(p.sugar * f),
    sat_fat: r1(p.sat_fat * f),
    salt: r2(p.salt * f),
    ...(p.fluid_ml ? { fluid_ml: Math.round(p.fluid_ml * f) } : {}),
    ...(p.micros ? { micros: scaleMicros(p.micros, f) } : {}),
  }))
}

/** Fehlt die Spalte `parts` (Migration 0050)? */
export const isMissingParts = (e: { code?: string; message?: string } | null) =>
  !!e && (e.code === 'PGRST204' || e.code === '42703') && /parts/.test(e.message ?? '')

/** Ohne Spalte: zusammengesetzte Einträge wieder in einzelne Einträge aufteilen (nichts geht verloren). */
export function splitRows<T extends { parts?: FoodPart[] | null; name: string }>(rows: T[]): T[] {
  const out: T[] = []
  for (const r of rows) {
    const { parts, ...rest } = r
    if (!parts || parts.length < 2) {
      out.push(rest as T)
      continue
    }
    for (const p of parts) {
      const { micros, fluid_ml, ...vals } = p
      const row = {
        ...(rest as T),
        ...vals,
        micros: micros ?? null,
        ...(fluid_ml ? { fluid_ml } : { fluid_ml: undefined }),
      } as T & { id?: string }
      // Jeder Teil wird eine eigene Zeile – eine feste ID des Gesamteintrags darf nicht mehrfach vorkommen
      delete row.id
      out.push(row)
    }
  }
  return out.map((r) => {
    const copy = { ...r } as Record<string, unknown>
    if (copy.fluid_ml === undefined) delete copy.fluid_ml
    if (copy.micros == null) delete copy.micros
    delete copy.parts
    return copy as T
  })
}

/** Gespeicherte Mahlzeit eintragen: ab zwei Posten EIN Eintrag mit Bestandteilen, sonst wie gehabt. */
export function entriesFromSavedMeal(name: string, items: readonly FoodPart[], date: string, meal: Meal) {
  if (items.length < 2) return entriesFromSaved(items, date, meal)
  return [{ date, meal, ...combineParts(name, [...items]) }]
}

/**
 * Bestandteile einzeln ändern: `amounts[i]` ist die neue Menge des i-ten Teils – in Gramm, wenn der Teil
 * Gramm hat, sonst als Faktor auf die ursprüngliche Portion (1 = wie vorher). `null` = Teil entfernt.
 * Gerechnet wird immer vom Ausgangsteil aus, damit sich Rundungen nicht aufschaukeln.
 */
export function editParts(base: FoodPart[], amounts: (number | null)[]): FoodPart[] {
  const out: FoodPart[] = []
  base.forEach((p, i) => {
    const a = amounts[i]
    if (a == null || a <= 0) return
    const f = p.amount_g != null && p.amount_g > 0 ? a / p.amount_g : a
    out.push(f === 1 ? p : scaleParts([p], f)[0])
  })
  return out
}

/** Ausgangsmengen für `editParts`: Gramm, wo vorhanden, sonst 1 (eine Portion). */
export function partAmounts(parts: FoodPart[]): number[] {
  return parts.map((p) => (p.amount_g != null && p.amount_g > 0 ? Math.round(p.amount_g) : 1))
}
