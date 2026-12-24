import { describe, expect, it } from 'vitest'
import { progressionSuggestion } from './analytics'
import { breakFactor, comebackFor } from './comeback'
import type { MuscleInfo } from './fatigue'
import type { SetWithDate } from '../types'

const TODAY = '2026-12-01'
const back = (days: number) => new Date(Date.parse(`${TODAY}T12:00:00Z`) - days * 86_400_000).toISOString().slice(0, 10)
let n = 0
const s = (ex: string, days: number, weight: number, reps = 10, sets = 3) =>
  Array.from({ length: sets }, (_, i) => ({
    id: `s${n++}`,
    exercise_id: ex,
    workout_id: `w${days}`,
    date: back(days),
    created_at: `${back(days)}T10:0${i}:00Z`,
    set_number: i + 1,
    set_type: 'working',
    reps,
    weight,
    reps_right: null,
    weight_right: null,
    to_failure: false,
  })) as unknown as SetWithDate[]

const muscles = new Map<string, MuscleInfo>([
  ['squat', { muscle_group: 'Beine', secondary_muscles: ['Gesäß'] }],
  ['press', { muscle_group: 'Beine', secondary_muscles: ['Gesäß'] }],
  ['legext', { muscle_group: 'Beine', secondary_muscles: [] }],
  ['bench', { muscle_group: 'Brust', secondary_muscles: ['Trizeps'] }],
])
const ex = { target_rep_min: 8, target_rep_max: 12, increment: 2.5 }
const suggest = (id: string, sets: SetWithDate[]) =>
  progressionSuggestion(
    ex,
    sets.filter((x) => x.exercise_id === id),
    { comeback: comebackFor(id, sets, muscles, TODAY) },
  )

describe('Pausen-Kurve', () => {
  it('erst ab 3 Wochen, dann stetig fallend, nie unter 65 %', () => {
    expect(breakFactor(14)).toBe(1)
    expect(breakFactor(56)).toBeCloseTo(0.9)
    expect(breakFactor(120)).toBeLessThan(breakFactor(91))
    expect(breakFactor(2000)).toBe(0.65)
  })
})

describe('Wiedereinstieg', () => {
  it('Beintag monatelang ausgelassen (nur Oberkörper trainiert) → deutlich leichter', () => {
    const sets = [...s('squat', 120, 100), ...s('bench', 60, 80), ...s('bench', 5, 85)]
    expect(comebackFor('squat', sets, muscles, TODAY)).toMatchObject({ kind: 'rested', days: 120 })
    const r = suggest('squat', sets)
    expect(r.action).toBe('comeback')
    expect(r.suggestedWeight).toBeGreaterThan(75)
    expect(r.suggestedWeight).toBeLessThan(90)
    expect(r.reason).toContain('pausiert')
  })
  it('kurze Pause → nichts ändert sich', () => {
    const sets = s('squat', 14, 100)
    expect(comebackFor('squat', sets, muscles, TODAY)).toBeNull()
    expect(suggest('squat', sets).suggestedWeight).toBe(100)
  })
  it('Alternative gemacht und stärker geworden → mehr als damals', () => {
    const sets = [
      ...s('press', 95, 100),
      ...s('squat', 90, 100),
      ...[80, 66, 52, 38, 24, 10].flatMap((d, i) => s('press', d, 104 + i * 4)),
    ]
    const c = comebackFor('squat', sets, muscles, TODAY)
    expect(c).toMatchObject({ kind: 'trained', viaId: 'press' })
    const r = suggest('squat', sets)
    expect(r.action).toBe('increase')
    expect(r.suggestedWeight).toBeGreaterThan(100)
    expect(r.suggestedWeight).toBeLessThanOrEqual(110)
  })
  it('andere Bewegungsart überträgt weniger, ohne Fortschritt bleibt es beim alten Gewicht', () => {
    const grow = (id: string) => [
      ...s(id, 95, 100),
      ...s('squat', 90, 100),
      ...[80, 66, 52, 38, 24, 10].flatMap((d, i) => s(id, d, 104 + i * 4)),
    ]
    expect(comebackFor('squat', grow('legext'), muscles, TODAY)!.factor).toBeLessThan(
      comebackFor('squat', grow('press'), muscles, TODAY)!.factor,
    )
    const flat = [
      ...s('press', 95, 100),
      ...s('squat', 90, 100),
      ...[80, 66, 52, 38, 24, 10].flatMap((d) => s('press', d, 100)),
    ]
    expect(suggest('squat', flat).suggestedWeight).toBe(100)
  })
  it('Muskel nach der Pause schon wieder trainiert → kleinerer Abzug', () => {
    const none = [...s('squat', 120, 100)]
    const some = [...none, ...[20, 13, 6].flatMap((d) => s('press', d, 100))]
    expect(comebackFor('squat', some, muscles, TODAY)!.factor).toBeGreaterThan(
      comebackFor('squat', none, muscles, TODAY)!.factor,
    )
  })
  it('leichtere Trainings nach der Pause gelten nicht als Plateau oder Rückschritt', () => {
    const sets = [...s('squat', 200, 110), ...s('squat', 193, 110), ...s('squat', 14, 90, 9), ...s('squat', 7, 90, 9)]
    expect(suggest('squat', sets).action).toBe('hold')
    expect(suggest('squat', sets).suggestedWeight).toBe(90)
  })
})
