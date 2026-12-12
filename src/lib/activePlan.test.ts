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
    const p = normalizeActivePlan({
      start: '2026-12-12',
      days: [{ label: 'Samstag', meals: [oats, bowl] }],
    })!
    expect(plannedOpen(p, '2026-12-12', 'breakfast', []).map((m) => m.name)).toEqual(['Overnight Oats'])
    expect(plannedOpen(p, '2026-12-12', 'breakfast', [{ name: 'overnight  oats', meal: 'breakfast' }])).toEqual([])
    expect(plannedOpen(p, '2026-12-12', 'lunch', [{ name: 'Overnight Oats', meal: 'breakfast' }])).toHaveLength(1)
    expect(plannedOpen(null, '2026-12-12', 'lunch', [])).toEqual([])
  })

  it('Rezept einplanen lässt den Wochenplan unangetastet', () => {
    const p = addToPlan(null, '2026-12-13', oats, '2026-12-12') // morgen
    expect(p.days).toEqual([])
    expect(p.dated).toEqual([{ date: '2026-12-13', item: oats }])
    const q = addToPlan(p, '2026-12-12', bowl, '2026-12-12') // heute – morgen bleibt
    expect(q.dated.map((d) => d.item.name)).toEqual(['Overnight Oats', 'Hähnchen-Bowl'])
    // einmalig: nur an dem Tag, nicht an weiteren Samstagen
    expect(plannedOpen(q, '2026-12-13', 'breakfast', [])).toHaveLength(1)
    expect(plannedOpen(q, '2026-12-20', 'breakfast', [])).toHaveLength(0)
    expect(emptyPlan('2026-12-12').days).toEqual([])
  })

  it('bestehender Wochenplan bleibt beim Einplanen erhalten', () => {
    const week = normalizeActivePlan({
      start: '2026-12-07',
      name: 'KI-Plan',
      savedId: 'p1',
      days: [{ label: 'Montag', meals: [oats] }],
      shopping: [{ category: 'Obst', items: ['Beeren'] }],
    })!
    const p = addToPlan(week, '2026-12-12', bowl, '2026-12-12') // Samstag, nicht im Plan
    expect(p.days).toEqual(week.days)
    expect(p.shopping).toEqual(week.shopping)
    expect(p.savedId).toBe('p1')
    expect(plannedOpen(p, '2026-12-12', 'lunch', []).map((m) => m.name)).toEqual(['Hähnchen-Bowl'])
    // alte Pläne ohne `dated` lesen sich weiter
    expect(week.dated).toEqual([])
  })

  it('Tagesauswahl', () => {
    expect(nextDays('2026-12-12', 3).map((d) => d.label)).toEqual(['Heute', 'Morgen', 'Mo'])
    expect(nextDays('2026-12-31', 2)[1].date).toBe('2027-01-01')
  })
})
