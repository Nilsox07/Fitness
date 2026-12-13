import { describe, expect, it } from 'vitest'
import type { WorkoutSet } from '../types'
import { exerciseSummary, plausibleMinutes, shares, summaryHeadline, volumeDisplay } from './workoutSummary'

let n = 0
function set(p: Partial<WorkoutSet>): WorkoutSet {
  return {
    id: 's' + n++,
    user_id: 'u',
    workout_id: 'w',
    exercise_id: 'e1',
    set_number: 1,
    reps: 8,
    weight: 50,
    reps_right: null,
    weight_right: null,
    set_type: 'working',
    to_failure: false,
    created_at: '2026-12-13T18:00:00Z',
    ...p,
  }
}

describe('workoutSummary', () => {
  it('fasst Übungen in Trainings-Reihenfolge zusammen (Aufwärmen zählt nur fürs Volumen)', () => {
    const list = exerciseSummary([
      set({ exercise_id: 'b', set_type: 'warmup', weight: 20, reps: 10 }),
      set({ exercise_id: 'b', weight: 60, reps: 8 }),
      set({ exercise_id: 'a', weight: 100, reps: 5 }),
      set({ exercise_id: 'b', weight: 70, reps: 6 }),
    ])
    expect(list.map((e) => e.id)).toEqual(['b', 'a'])
    expect(list[0].sets).toBe(2)
    expect(list[0].volume).toBe(200 + 480 + 420)
    expect(list[0].top?.weight).toBe(60) // 60×8 = 480 > 70×6 = 420
    expect(list[1]).toMatchObject({ sets: 1, volume: 500 })
  })

  it('zeigt Volumen ab 1.000 kg in Tonnen', () => {
    expect(volumeDisplay(3320)).toEqual({ value: '3,3', unit: 't' })
    expect(volumeDisplay(980.4)).toEqual({ value: '980', unit: 'kg' })
    expect(volumeDisplay(Number.NaN)).toEqual({ value: '0', unit: 'kg' })
  })

  it('nimmt nur plausible Dauern', () => {
    expect(plausibleMinutes(52)).toBe(52)
    expect(plausibleMinutes(0)).toBeNull()
    expect(plausibleMinutes(null)).toBeNull()
    expect(plausibleMinutes(400, 300)).toBeNull()
  })

  it('wählt die große Zahl: Volumen, sonst Dauer, sonst Sätze', () => {
    expect(summaryHeadline({ volumeKg: 4900, minutes: 52, sets: 9 })).toEqual({
      label: 'Volumen',
      value: '4,9',
      unit: 't',
    })
    expect(summaryHeadline({ volumeKg: 0, minutes: 12, sets: 4 })).toEqual({ label: 'Dauer', value: '12', unit: 'Min' })
    expect(summaryHeadline({ volumeKg: 0, minutes: null, sets: 4 })).toEqual({ label: 'Sätze', value: '4' })
  })

  it('rechnet Anteile am größten Wert', () => {
    expect(shares([50, 100, 25])).toEqual([0.5, 1, 0.25])
    expect(shares([0, 0])).toEqual([0, 0])
    expect(shares([1, 2, 3], 2)).toEqual([0.5, 1])
  })
})
