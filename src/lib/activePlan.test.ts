import { describe, expect, it } from 'vitest'
import { addToPlan, emptyPlan, nextDays, normalizeActivePlan, planDayIndex, plannedOpen } from './activePlan'

const oats = { meal: 'breakfast' as const, name: 'Overnight Oats', kcal: 450, protein: 25, carbs: 60, fat: 12 }
const bowl = { meal: 'lunch' as const, name: 'Hähnchen-Bowl', kcal: 650, protein: 45, carbs: 70, fat: 18 }

describe('Aktiver Essensplan', () => {
  it('liest robust und verwirft Kaputtes', () => {
    expect(normalizeActivePlan(null)).toBeNull()
    expect(normalizeActivePlan({ start: 'gestern', days: [] })).toBeNull()
    const p = normalizeActivePlan({
      start: '2026-12-07',
      days: [{ label: 'Montag', meals: [oats, { name: 42 }, { ...bowl, meal: 'brunch', kcal: -5 }] }],
      shopping: [{ category: 'Obst', items: ['Beeren', 7] }],
    })!
    expect(p.name).toBe('Mein Plan')
    expect(p.days[0].meals).toHaveLength(2)
    expect(p.days[0].meals[1]).toMatchObject({ meal: 'snack', kcal: 0 })
    expect(p.shopping[0].items).toEqual(['Beeren'])
  })

  it('Wochentag-Labels bestimmen den Tag', () => {
    const p = normalizeActivePlan({
      start: '2026-12-07',
      days: [
        { label: 'Montag', meals: [] },
        { label: 'Dienstag', meals: [] },
      ],
    })!
    expect(planDayIndex(p, '2026-12-14')).toBe(0) // Montag
    expect(planDayIndex(p, '2026-12-15')).toBe(1) // Dienstag
    expect(planDayIndex(p, '2026-12-16')).toBe(-1) // Mittwoch fehlt
    expect(planDayIndex(p, '2027-01-11')).toBe(-1) // nach 4 Wochen vorbei
  })

  it('ohne Wochentage: Zählung ab Start, wiederholt sich, endet nach 4 Wochen', () => {
    const p = normalizeActivePlan({
      start: '2026-12-01',
      days: [
        { label: 'Tag 1', meals: [] },
        { label: 'Tag 2', meals: [] },
      ],
    })!
    expect(planDayIndex(p, '2026-11-30')).toBe(-1)
    expect(planDayIndex(p, '2026-12-01')).toBe(0)
    expect(planDayIndex(p, '2026-12-04')).toBe(1)
    expect(planDayIndex(p, '2027-01-05')).toBe(-1)
  })

  it('geplant, aber noch nicht eingetragen', () => {
    const p = addToPlan(addToPlan(null, '2026-12-12', oats), '2026-12-12', bowl)
    expect(plannedOpen(p, '2026-12-12', 'breakfast', []).map((m) => m.name)).toEqual(['Overnight Oats'])
    expect(plannedOpen(p, '2026-12-12', 'breakfast', [{ name: 'overnight  oats', meal: 'breakfast' }])).toEqual([])
    expect(plannedOpen(p, '2026-12-12', 'lunch', [{ name: 'Overnight Oats', meal: 'breakfast' }])).toHaveLength(1)
    expect(plannedOpen(null, '2026-12-12', 'lunch', [])).toEqual([])
  })

  it('Rezept einplanen legt bei Bedarf einen Wochenplan an', () => {
    const p = addToPlan(null, '2026-12-12', oats) // Samstag
    expect(p.days).toHaveLength(7)
    expect(p.days[0].label).toBe('Samstag')
    expect(p.days[0].meals).toEqual([oats])
    const q = addToPlan(p, '2026-12-14', bowl) // Montag
    expect(q.days[2].meals).toEqual([bowl])
    expect(emptyPlan('2026-12-12').days.every((d) => d.meals.length === 0)).toBe(true)
  })

  it('Tagesauswahl', () => {
    expect(nextDays('2026-12-12', 3).map((d) => d.label)).toEqual(['Heute', 'Morgen', 'Mo'])
    expect(nextDays('2026-12-31', 2)[1].date).toBe('2027-01-01')
  })
})
