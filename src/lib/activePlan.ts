// Aktiver Essensplan: verbindet Wochenplan, Tagebuch, Rezepte und Einkauf.
// Liegt geräteübergreifend in den Nutzer-Einstellungen (profiles.prefs.activeMealPlan).

import { weekdayOf } from '../components/mealplan/planUtils'
import { MEALS, type Meal, type PlanDay, type PlanMeal, type ShoppingCat } from '../types'

export interface ActivePlan {
  /** Anzeigename („Plan 12.12.2026“ oder Name des gespeicherten Plans) */
  name: string
  /** Tag 1 des Plans (YYYY-MM-DD) – für Pläne ohne Wochentage */
  start: string
  days: PlanDay[]
  shopping: ShoppingCat[]
  /** ID in meal_plans, falls gespeichert */
  savedId: string | null
  /** Einzeln eingeplante Gerichte (z. B. Rezept für Samstag) – unabhängig vom Wochenplan, einmalig */
  dated: DatedMeal[]
}

export interface DatedMeal {
  date: string
  item: PlanMeal
}

const MAX_DAYS = 14
const MAX_MEALS = 10
/** Wie lange ein Plan nach dem Start gilt (in Tagen; er wiederholt sich bis dahin). */
const VALID_DAYS = 28

const MAX_DATED = 40

function normMeal(m: Record<string, unknown>): PlanMeal {
  return {
    meal: (MEALS as readonly string[]).includes(m.meal as string) ? (m.meal as Meal) : 'snack',
    name: String(m.name).slice(0, 120),
    kcal: num(m.kcal),
    protein: num(m.protein),
    carbs: num(m.carbs),
    fat: num(m.fat),
    ...(m.routine ? { routine: true } : {}),
  }
}

const num = (v: unknown) => {
  const n = Number(v)
  return Number.isFinite(n) && n > 0 ? Math.round(n) : 0
}
const isDate = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)

/** Robust lesen (jsonb kann alles enthalten); kaputt → null. */
export function normalizeActivePlan(raw: unknown): ActivePlan | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  if (!isDate(r.start)) return null
  const dated: DatedMeal[] = Array.isArray(r.dated)
    ? r.dated
        .filter(
          (x): x is { date: string; item: Record<string, unknown> } =>
            !!x &&
            typeof x === 'object' &&
            isDate((x as Record<string, unknown>).date) &&
            !!(x as Record<string, unknown>).item &&
            typeof ((x as Record<string, unknown>).item as Record<string, unknown>).name === 'string',
        )
        .slice(-MAX_DATED)
        .map((x) => ({ date: x.date, item: normMeal(x.item) }))
    : []
  const rawDays = Array.isArray(r.days) ? r.days : []
  const days: PlanDay[] = rawDays.slice(0, MAX_DAYS).map((d, i) => {
    const o = (d && typeof d === 'object' ? d : {}) as Record<string, unknown>
    const meals = Array.isArray(o.meals) ? o.meals : []
    return {
      label: typeof o.label === 'string' ? o.label.slice(0, 40) : `Tag ${i + 1}`,
      meals: meals
        .filter((m): m is Record<string, unknown> => !!m && typeof m === 'object' && typeof m.name === 'string')
        .slice(0, MAX_MEALS)
        .map(normMeal),
    }
  })
  if (days.length === 0 && dated.length === 0) return null
  const shopping: ShoppingCat[] = Array.isArray(r.shopping)
    ? r.shopping
        .filter((c): c is Record<string, unknown> => !!c && typeof c === 'object' && typeof c.category === 'string')
        .slice(0, 20)
        .map((c) => ({
          category: String(c.category).slice(0, 40),
          items: (Array.isArray(c.items) ? c.items : [])
            .filter((x): x is string => typeof x === 'string')
            .slice(0, 60)
            .map((x) => x.slice(0, 120)),
        }))
    : []
  return {
    name: typeof r.name === 'string' && r.name.trim() ? r.name.slice(0, 80) : 'Mein Plan',
    start: r.start,
    days,
    shopping,
    savedId: typeof r.savedId === 'string' ? r.savedId : null,
    dated,
  }
}

const dayDiff = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000)
const weekday = (date: string) => new Date(`${date}T12:00:00`).getDay()

/** Welcher Plantag gilt an `date`? Wochentag-Labels haben Vorrang, sonst Zählung ab Start. */
export function planDayIndex(plan: ActivePlan, date: string): number {
  if (plan.days.length === 0) return -1
  const diff = dayDiff(plan.start, date)
  if (diff < 0 || diff >= VALID_DAYS) return -1
  const byWeekday = plan.days.findIndex((d) => weekdayOf(d.label) === weekday(date))
  if (byWeekday >= 0) return byWeekday
  if (plan.days.some((d) => weekdayOf(d.label) >= 0)) return -1
  return diff % plan.days.length
}

const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ')

/** Geplante Gerichte für Tag + Mahlzeit, ohne die schon eingetragenen (gleicher Name). */
export function plannedOpen(
  plan: ActivePlan | null,
  date: string,
  meal: Meal,
  logged: readonly { name: string; meal: Meal | null }[],
): PlanMeal[] {
  if (!plan) return []
  const i = planDayIndex(plan, date)
  const weekly = i >= 0 ? plan.days[i].meals : []
  const once = plan.dated.filter((d) => d.date === date).map((d) => d.item)
  const done = new Set(logged.filter((e) => (e.meal ?? 'snack') === meal).map((e) => norm(e.name)))
  const seen = new Set<string>()
  return [...weekly, ...once].filter((m) => {
    const k = norm(m.name)
    if (m.meal !== meal || done.has(k) || seen.has(k)) return false
    seen.add(k)
    return true
  })
}

/** Noch kein Plan: Hülle nur für einzeln eingeplante Gerichte. */
export function emptyPlan(start: string): ActivePlan {
  return { name: 'Mein Wochenplan', start, days: [], shopping: [], savedId: null, dated: [] }
}

/**
 * Gericht an einem Datum einplanen. Der Wochenplan selbst bleibt unangetastet – das Gericht
 * kommt in die Liste der einzeln eingeplanten (Vergangenes fällt dabei heraus).
 */
export function addToPlan(plan: ActivePlan | null, date: string, item: PlanMeal, today: string): ActivePlan {
  const base = plan ?? emptyPlan(today)
  const keep = base.dated.filter((d) => d.date >= today)
  return { ...base, dated: [...keep, { date, item }].slice(-MAX_DATED) }
}

/** Einzeln eingeplantes Gericht wieder entfernen. */
export function removeDated(plan: ActivePlan, index: number): ActivePlan {
  return { ...plan, dated: plan.dated.filter((_, k) => k !== index) }
}

/** Die nächsten 7 Tage ab heute als Auswahl (Heute, Morgen, Mo …). */
export function nextDays(today: string, n = 7): { date: string; label: string }[] {
  const short = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa']
  return Array.from({ length: n }, (_, k) => {
    const d = new Date(`${today}T12:00:00`)
    d.setDate(d.getDate() + k)
    const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    return { date, label: k === 0 ? 'Heute' : k === 1 ? 'Morgen' : short[d.getDay()] }
  })
}
