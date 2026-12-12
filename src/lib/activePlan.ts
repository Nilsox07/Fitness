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
}

const WEEKDAY_LABELS = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag']
const MAX_DAYS = 14
const MAX_MEALS = 10
/** Wie lange ein Plan nach dem Start gilt (in Tagen; er wiederholt sich bis dahin). */
const VALID_DAYS = 28

const num = (v: unknown) => {
  const n = Number(v)
  return Number.isFinite(n) && n > 0 ? Math.round(n) : 0
}
const isDate = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)

/** Robust lesen (jsonb kann alles enthalten); kaputt → null. */
export function normalizeActivePlan(raw: unknown): ActivePlan | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  if (!isDate(r.start) || !Array.isArray(r.days)) return null
  const days: PlanDay[] = r.days.slice(0, MAX_DAYS).map((d, i) => {
    const o = (d && typeof d === 'object' ? d : {}) as Record<string, unknown>
    const meals = Array.isArray(o.meals) ? o.meals : []
    return {
      label: typeof o.label === 'string' ? o.label.slice(0, 40) : `Tag ${i + 1}`,
      meals: meals
        .filter((m): m is Record<string, unknown> => !!m && typeof m === 'object' && typeof m.name === 'string')
        .slice(0, MAX_MEALS)
        .map((m) => ({
          meal: (MEALS as readonly string[]).includes(m.meal as string) ? (m.meal as Meal) : 'snack',
          name: String(m.name).slice(0, 120),
          kcal: num(m.kcal),
          protein: num(m.protein),
          carbs: num(m.carbs),
          fat: num(m.fat),
          ...(m.routine ? { routine: true } : {}),
        })),
    }
  })
  if (days.length === 0) return null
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
  }
}

const dayDiff = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000)
const weekday = (date: string) => new Date(`${date}T12:00:00`).getDay()

/** Welcher Plantag gilt an `date`? Wochentag-Labels haben Vorrang, sonst Zählung ab Start. */
export function planDayIndex(plan: ActivePlan, date: string): number {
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
  if (i < 0) return []
  const done = new Set(logged.filter((e) => (e.meal ?? 'snack') === meal).map((e) => norm(e.name)))
  return plan.days[i].meals.filter((m) => m.meal === meal && !done.has(norm(m.name)))
}

/** Leerer 7-Tage-Plan ab `start` (Wochentage als Labels) – für „Rezept in den Plan“ ohne KI-Plan. */
export function emptyPlan(start: string): ActivePlan {
  const first = weekday(start)
  return {
    name: 'Mein Wochenplan',
    start,
    days: Array.from({ length: 7 }, (_, k) => ({ label: WEEKDAY_LABELS[(first + k) % 7], meals: [] })),
    shopping: [],
    savedId: null,
  }
}

/** Gericht an einem Datum einplanen (Plan wird bei Bedarf angelegt). */
export function addToPlan(plan: ActivePlan | null, date: string, item: PlanMeal): ActivePlan {
  const base = plan && planDayIndex(plan, date) >= 0 ? plan : emptyPlan(date)
  const i = planDayIndex(base, date)
  return {
    ...base,
    days: base.days.map((d, k) => (k === i ? { ...d, meals: [...d.meals, item].slice(0, MAX_MEALS) } : d)),
  }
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
