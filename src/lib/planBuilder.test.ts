import { describe, expect, it } from 'vitest'
import { PLAN_PRESETS, exerciseOrder, suggestPlanName, uniquePlanName } from './planBuilder'

describe('Plan-Vorlagen', () => {
  it('jede Vorlage genau einmal, Ganzkörper ohne A/B', () => {
    const names = PLAN_PRESETS.map((p) => p.name)
    expect(names).toEqual(['Push', 'Pull', 'Beine', 'Oberkörper', 'Unterkörper', 'Ganzkörper'])
    for (const p of PLAN_PRESETS) {
      expect(p.template.plans).toHaveLength(1)
      expect(p.template.plans[0].exercises.length).toBeGreaterThanOrEqual(5)
    }
  })
})

describe('Plan aus einem Training', () => {
  it('Reihenfolge nach dem ersten Satz je Übung', () => {
    const sets = [
      { exercise_id: 'b', created_at: '2026-12-01T10:05:00Z' },
      { exercise_id: 'a', created_at: '2026-12-01T10:00:00Z' },
      { exercise_id: 'b', created_at: '2026-12-01T10:07:00Z' },
      { exercise_id: 'c', created_at: '2026-12-01T10:20:00Z' },
      { exercise_id: 'a', created_at: '2026-12-01T10:30:00Z' },
    ]
    expect(exerciseOrder(sets)).toEqual(['a', 'b', 'c'])
  })

  it('Name aus den Muskelgruppen', () => {
    expect(suggestPlanName(['Brust', 'Brust', 'Trizeps', 'Schultern'])).toMatch(/^Brust & /)
    expect(suggestPlanName(['Beine'])).toBe('Beine')
    expect(suggestPlanName(['Brust', 'Rücken', 'Beine', 'Schultern'])).toBe('Ganzkörper')
    expect(suggestPlanName([])).toBe('Mein Training')
  })

  it('vergebene Namen bekommen eine Nummer', () => {
    expect(uniquePlanName('Push', ['Pull'])).toBe('Push')
    expect(uniquePlanName('Push', ['push', 'Push 2'])).toBe('Push 3')
  })
})
