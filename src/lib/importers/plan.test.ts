import { describe, expect, it } from 'vitest'
import { readTable } from './csv'
import { parseStrong } from './strong'
import { buildPlan, type ExistingData, type Resolved } from './plan'
import type { ImportFood } from './types'

const STRONG = `Date,Workout Name,Duration,Exercise Name,Set Order,Weight,Reps,Distance,Seconds,Notes,Workout Notes,RPE
2024-01-15 18:00:00,Push,1h,Bench Press (Barbell),W,40,10,0,0,,,
2024-01-15 18:00:00,Push,1h,Bench Press (Barbell),1,80,8,0,0,,,
2024-01-15 18:00:00,Push,1h,Bench Press (Barbell),2,80,8,0,0,,,
2024-01-15 18:00:00,Push,1h,Plank,1,0,0,0,60,,,
2024-01-15 18:00:00,Push,1h,Running,1,0,0,5,1800,,,
2024-01-15 18:00:00,Push,1h,Stretching,1,0,8,0,0,,,
2024-01-17 18:00:00,Legs,1h,Squat (Barbell),1,100,5,0,0,,,
2024-01-17 18:00:00,Legs,1h,Squat (Barbell),2,100,5,0,0,,,
2024-01-17 18:00:00,Legs,1h,Cycling,1,0,0,10,0,,,
`

const data = parseStrong(readTable(STRONG))
const MAP: Record<string, Resolved> = {
  'Bench Press (Barbell)': { kind: 'exercise', id: 'bench' },
  'Squat (Barbell)': { kind: 'exercise', id: 'squat' },
  Plank: { kind: 'exercise', id: 'plank' },
  Running: { kind: 'cardio', sport: 'run' },
  Cycling: { kind: 'cardio', sport: 'bike' },
  Stretching: { kind: 'skip' },
}
const resolve = (n: string) => MAP[n] ?? { kind: 'skip' }
const none: ExistingData = { sets: [], foods: [], weightDates: [], activities: [] }
const opts = { durationColumn: true, bodyKg: 80, sourceLabel: 'Strong' }

const food = (p: Partial<ImportFood>): ImportFood => ({
  date: '2024-01-15',
  meal: 'lunch',
  name: 'Mittag (MyFitnessPal)',
  amountG: null,
  kcal: 700,
  protein: 40,
  carbs: 80,
  fat: 20,
  fiber: 0,
  sugar: 0,
  satFat: 0,
  salt: 0,
  micros: null,
  ...p,
})

describe('Import-Plan', () => {
  it('baut Sätze mit fortlaufender Nummer je Übung, Zeit-Sätze und Ausdauer-Einheiten', () => {
    const plan = buildPlan(data, resolve, none, opts)
    expect(plan.workouts).toHaveLength(2)
    const push = plan.workouts[0]
    expect(push.sets.map((s) => [s.exercise_id, s.set_number, s.set_type, s.weight, s.reps, s.duration_s])).toEqual([
      ['bench', 1, 'warmup', 40, 10, null],
      ['bench', 2, 'working', 80, 8, null],
      ['bench', 3, 'working', 80, 8, null],
      ['plank', 1, 'working', 0, 0, 60],
    ])
    expect(plan.activities).toEqual([
      {
        date: '2024-01-15',
        sport: 'run',
        minutes: 30,
        intensity: 'moderate',
        distance_km: 5,
        kcal: 350,
        note: 'Übernommen aus Strong',
      },
    ])
    expect(plan.stats).toMatchObject({
      workouts: 2,
      sets: 6,
      exercises: 3,
      activities: 1,
      skippedCardio: 1, // Radfahren ohne Zeit
      skippedSets: 1, // Dehnen: nicht übernehmen
      skippedTimed: 0,
    })
  })

  it('ohne Spalte für Zeit-Sätze fallen reine Zeit-Sätze weg', () => {
    const plan = buildPlan(data, resolve, none, { ...opts, durationColumn: false })
    expect(plan.workouts[0].sets.some((s) => s.exercise_id === 'plank')).toBe(false)
    expect(plan.stats.skippedTimed).toBe(1)
  })

  it('erneuter Import derselben Datei legt nichts doppelt an', () => {
    const first = buildPlan(data, resolve, none, opts)
    // so, wie es nach dem ersten Import in der Datenbank steht
    const existing: ExistingData = {
      sets: first.workouts.flatMap((w) => w.sets.map((s) => ({ ...s, date: w.date }))),
      foods: [],
      weightDates: [],
      activities: first.activities,
    }
    const again = buildPlan(data, resolve, existing, opts)
    expect(again.workouts).toEqual([])
    expect(again.activities).toEqual([])
    expect(again.stats).toMatchObject({ workouts: 0, sets: 0, dupWorkouts: 2, dupActivities: 1 })
  })

  it('ein Tag mit anderen eigenen Sätzen ist kein Duplikat', () => {
    const existing: ExistingData = {
      ...none,
      sets: [{ date: '2024-01-15', exercise_id: 'bench', weight: 80, reps: 8, duration_s: null }],
    }
    const plan = buildPlan(data, resolve, existing, opts)
    expect(plan.stats.dupWorkouts).toBe(0)
    expect(plan.workouts).toHaveLength(2)
  })

  it('Essen und Gewicht: gleiche Einträge werden übersprungen, Rest übernommen', () => {
    const plan = buildPlan(
      {
        workouts: [],
        foods: [
          food({}),
          food({ meal: 'breakfast', name: 'Frühstück (MyFitnessPal)', kcal: 450 }),
          food({ date: '2024-01-16' }),
        ],
        weights: [
          { date: '2024-01-15', time: null, kg: 82.4 },
          { date: '2024-01-16', time: null, kg: 82.123 },
        ],
      },
      resolve,
      {
        ...none,
        foods: [{ date: '2024-01-15', name: 'mittag (myfitnesspal)', kcal: 700.4 }],
        weightDates: ['2024-01-15'],
      },
      opts,
    )
    expect(plan.foods.map((f) => [f.date, f.name])).toEqual([
      ['2024-01-15', 'Frühstück (MyFitnessPal)'],
      ['2024-01-16', 'Mittag (MyFitnessPal)'],
    ])
    expect(plan.foods[0]).toMatchObject({ sat_fat: 0, barcode: null, amount_g: null })
    expect(plan.weights).toEqual([{ date: '2024-01-16', weight_kg: 82.12 }])
    expect(plan.stats).toMatchObject({ foods: 2, dupFoods: 1, weights: 1, dupWeights: 1 })
  })
})
