// Ernährung aus anderen Apps:
// - MyFitnessPal „Nutrition Summary“: je Tag und Mahlzeit eine Zeile (Date, Meal, Calories, Fat (g), …,
//   Carbohydrates (g), Fiber, Sugar, Protein (g), Sodium (mg)) → ein Eintrag je Tag und Mahlzeit.
// - Cronometer servings.csv: je Lebensmittel eine Zeile (Day, Time, Group, Food Name, Amount, Energy (kcal), …)
//   inkl. Vitaminen & Mineralstoffen. biometrics.csv liefert das Körpergewicht.
// Reine Logik – getestet in importers.test.ts.

import { findCol, normHeader, toKg, weightUnitOf, type CsvTable } from './csv'
import { clean, makeReader, pos } from './common'
import { dailyWeights } from './generic'
import { emptyImport, type ImportFood, type ImportWeight, type ParsedImport } from './types'
import { MEAL_LABEL, type Meal } from '../../types'
import type { MicroKey, Micros } from '../micros'

/** Mahlzeit-Namen (englisch/deutsch) → Mahlzeit der App. Unbekannt → null. */
export function mealOf(raw: string): Meal | null {
  const v = raw.trim().toLowerCase()
  if (/^(breakfast|frühstück|fruehstueck|morning)/.test(v)) return 'breakfast'
  if (/^(lunch|mittag)/.test(v)) return 'lunch'
  if (/^(dinner|abend|supper)/.test(v)) return 'dinner'
  if (/^(snack|zwischen|snacks)/.test(v)) return 'snack'
  return null
}

const r1 = (n: number | null) => Math.round((n ?? 0) * 10) / 10
/** Natrium (mg) → Salz (g) */
const saltFromSodium = (mg: number | null) => Math.round((mg ?? 0) * 2.5) / 1000

export function isMfpNutrition(headers: readonly string[]): boolean {
  return (
    findCol(headers, ['meal']) >= 0 &&
    findCol(headers, ['calories']) >= 0 &&
    (findCol(headers, ['protein']) >= 0 || findCol(headers, ['carbohydrates']) >= 0)
  )
}

export function parseMfp(t: CsvTable): ParsedImport {
  const h = t.headers
  const c = {
    date: findCol(h, ['date', 'datum']),
    meal: findCol(h, ['meal', 'mahlzeit']),
    kcal: findCol(h, ['calories', 'kalorien']),
    fat: findCol(h, ['fat', 'fett']),
    sat: findCol(h, ['saturated fat', 'gesättigte fettsäuren']),
    sodium: findCol(h, ['sodium', 'natrium']),
    carbs: findCol(h, ['carbohydrates', 'kohlenhydrate']),
    fiber: findCol(h, ['fiber', 'ballaststoffe']),
    sugar: findCol(h, ['sugar', 'zucker']),
    protein: findCol(h, ['protein', 'eiweiß']),
  }
  const out = emptyImport('mfp')
  const r = makeReader(t, [c.kcal, c.fat, c.carbs, c.protein], [c.date])
  const byKey = new Map<string, ImportFood>()
  for (const row of t.rows) {
    out.rows++
    const dt = r.date(row, c.date)
    if (!dt) {
      out.badRows++
      continue
    }
    const meal = mealOf(r.str(row, c.meal)) ?? 'snack'
    const key = `${dt.date}|${meal}`
    const f = byKey.get(key) ?? {
      date: dt.date,
      meal,
      name: `${MEAL_LABEL[meal]} (MyFitnessPal)`,
      amountG: null,
      kcal: 0,
      protein: 0,
      carbs: 0,
      fat: 0,
      fiber: 0,
      sugar: 0,
      satFat: 0,
      salt: 0,
      micros: null,
    }
    f.kcal += pos(r.num(row, c.kcal), 20000) ?? 0
    f.protein += pos(r.num(row, c.protein), 2000) ?? 0
    f.carbs += pos(r.num(row, c.carbs), 2000) ?? 0
    f.fat += pos(r.num(row, c.fat), 2000) ?? 0
    f.fiber += pos(r.num(row, c.fiber), 500) ?? 0
    f.sugar += pos(r.num(row, c.sugar), 2000) ?? 0
    f.satFat += pos(r.num(row, c.sat), 1000) ?? 0
    f.salt += saltFromSodium(pos(r.num(row, c.sodium), 100000))
    byKey.set(key, f)
  }
  out.foods = finishFoods([...byKey.values()])
  return out
}

export function isCronometerServings(headers: readonly string[]): boolean {
  return findCol(headers, ['food name']) >= 0 && findCol(headers, ['energy']) >= 0
}

/** Cronometer-Spalten (Einheit in Klammern) → Vitamine der App (Einheit der App). */
const CRONO_MICROS: { key: MicroKey; names: string[]; factor?: (unit: string) => number }[] = [
  { key: 'vit_c', names: ['vitamin c'] },
  {
    key: 'vit_d',
    names: ['vitamin d'],
    // IU → µg (1 µg = 40 IU)
    factor: (u) => (/iu|ie/.test(u) ? 1 / 40 : 1),
  },
  { key: 'vit_b12', names: ['b12 (cobalamin)', 'b12', 'vitamin b12'] },
  { key: 'folate', names: ['folate', 'folat'] },
  { key: 'iron', names: ['iron', 'eisen'] },
  { key: 'calcium', names: ['calcium', 'kalzium'] },
  { key: 'magnesium', names: ['magnesium'] },
  { key: 'zinc', names: ['zinc', 'zink'] },
  { key: 'potassium', names: ['potassium', 'kalium'] },
]

export function parseCronometer(t: CsvTable): ParsedImport {
  const h = t.headers
  const c = {
    date: findCol(h, ['day', 'date']),
    group: findCol(h, ['group', 'meal']),
    name: findCol(h, ['food name']),
    amount: findCol(h, ['amount']),
    kcal: findCol(h, ['energy']),
    protein: findCol(h, ['protein']),
    carbs: findCol(h, ['carbs', 'carbohydrates']),
    fat: findCol(h, ['fat']),
    fiber: findCol(h, ['fiber']),
    sugar: findCol(h, ['sugars', 'sugar']),
    sat: findCol(h, ['saturated']),
    sodium: findCol(h, ['sodium']),
  }
  const micros = CRONO_MICROS.map((m) => {
    const col = findCol(h, m.names)
    const unit = col >= 0 ? (normHeader(h[col]).match(/\(([^)]+)\)\s*$/)?.[1] ?? '') : ''
    return { key: m.key, col, factor: m.factor ? m.factor(unit) : 1 }
  }).filter((m) => m.col >= 0)
  const out = emptyImport('cronometer')
  const r = makeReader(t, [c.kcal, c.protein, c.carbs, c.fat], [c.date])
  const foods: ImportFood[] = []
  for (const row of t.rows) {
    out.rows++
    const dt = r.date(row, c.date)
    const name = clean(r.str(row, c.name), 120)
    if (!dt || !name) {
      out.badRows++
      continue
    }
    const amount = r.str(row, c.amount)
    const grams = amount.match(/^([\d.,]+)\s*g$/i)
    const amountG = grams ? pos(r.num([grams[1]], 0), 10000) : null
    const shortAmount = amount.replace(/(\d)[.,]00\b/, '$1')
    let m: Micros | null = null
    for (const x of micros) {
      const v = pos(r.num(row, x.col))
      if (v != null) (m ??= {})[x.key] = Math.round(v * x.factor * 100) / 100
    }
    foods.push({
      date: dt.date,
      meal: mealOf(r.str(row, c.group)),
      name: !amountG && shortAmount ? `${name} (${shortAmount})`.slice(0, 140) : name,
      amountG,
      kcal: pos(r.num(row, c.kcal), 20000) ?? 0,
      protein: pos(r.num(row, c.protein), 2000) ?? 0,
      carbs: pos(r.num(row, c.carbs), 2000) ?? 0,
      fat: pos(r.num(row, c.fat), 2000) ?? 0,
      fiber: pos(r.num(row, c.fiber), 500) ?? 0,
      sugar: pos(r.num(row, c.sugar), 2000) ?? 0,
      satFat: pos(r.num(row, c.sat), 1000) ?? 0,
      salt: saltFromSodium(pos(r.num(row, c.sodium), 100000)),
      micros: m,
    })
  }
  out.foods = finishFoods(foods)
  return out
}

export function isCronometerBiometrics(headers: readonly string[]): boolean {
  return (
    findCol(headers, ['metric']) >= 0 && findCol(headers, ['amount']) >= 0 && findCol(headers, ['day', 'date']) >= 0
  )
}

export function parseCronometerBiometrics(t: CsvTable): ParsedImport {
  const h = t.headers
  const c = {
    date: findCol(h, ['day', 'date']),
    metric: findCol(h, ['metric']),
    unit: findCol(h, ['unit']),
    amount: findCol(h, ['amount']),
  }
  const out = emptyImport('weight')
  const r = makeReader(t, [c.amount], [c.date])
  const list: ImportWeight[] = []
  for (const row of t.rows) {
    if (!/^(weight|gewicht|body weight|körpergewicht)$/i.test(r.str(row, c.metric))) continue
    out.rows++
    const dt = r.date(row, c.date)
    const v = pos(r.num(row, c.amount))
    if (!dt || v == null) {
      out.badRows++
      continue
    }
    const unit = weightUnitOf(r.str(row, c.unit).toLowerCase()) ?? 'kg'
    list.push({ date: dt.date, time: dt.time, kg: toKg(v, unit) })
  }
  out.weights = dailyWeights(list)
  return out
}

/** Runden, leere Einträge (0 kcal und keine Makros) weglassen, nach Datum sortieren. */
function finishFoods(list: ImportFood[]): ImportFood[] {
  return list
    .map((f) => ({
      ...f,
      kcal: r1(f.kcal),
      protein: r1(f.protein),
      carbs: r1(f.carbs),
      fat: r1(f.fat),
      fiber: r1(f.fiber),
      sugar: r1(f.sugar),
      satFat: r1(f.satFat),
      salt: Math.round(f.salt * 100) / 100,
    }))
    .filter((f) => f.kcal > 0 || f.protein > 0 || f.carbs > 0 || f.fat > 0)
    .sort((a, b) => a.date.localeCompare(b.date))
}
