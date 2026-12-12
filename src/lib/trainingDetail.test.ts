import { describe, expect, it } from 'vitest'
import {
  exerciseGroups,
  lastTopWeight,
  recordSetIds,
  repTargetLabel,
  sessionClock,
  setLabel,
  setsPerMuscle,
  setSummary,
  splitParts,
} from './trainingDetail'
import { workoutMetas } from '../components/progress/progressUtils'
import type { MuscleGroup, SetWithDate } from '../types'

let n = 0
function set(p: Partial<SetWithDate>): SetWithDate {
  return {
    id: `s${n++}`,
    user_id: 'u',
    workout_id: 'w',
    exercise_id: 'e',
    set_number: 1,
    reps: 8,
    weight: 80,
    reps_right: null,
    weight_right: null,
    set_type: 'working',
    to_failure: false,
    duration_s: null,
    created_at: '2026-10-01T10:00:00Z',
    date: '2026-10-01',
    ...p,
  }
}

describe('setLabel', () => {
  it('Gewicht × Wdh.', () => {
    expect(setLabel(set({ weight: 82.5, reps: 6 }))).toBe('82,5 × 6')
  })
  it('ohne Gewicht, Zeit und einseitig', () => {
    expect(setLabel(set({ weight: 0, reps: 12 }))).toBe('12 Wdh.')
    expect(setLabel(set({ reps: 0, duration_s: 45 }))).toBe('45 s')
    expect(setLabel(set({ weight: 20, reps: 10, weight_right: 20, reps_right: 9 }))).toBe('L 20 × 10 · R 20 × 9')
  })
})

describe('setSummary', () => {
  it('gleiche Sätze: „3 × 8 · 80 kg“', () => {
    expect(setSummary([set({}), set({}), set({})])).toBe('3 × 8 · 80 kg')
  })
  it('Wiederholungen und Gewichte als Spanne', () => {
    expect(setSummary([set({ reps: 8 }), set({ reps: 8 }), set({ reps: 6 })])).toBe('3 × 6–8 · 80 kg')
    expect(setSummary([set({ weight: 80 }), set({ weight: 90 })])).toBe('2 × 8 · 80–90 kg')
    expect(setSummary([set({ weight: 0 }), set({ weight: 10 })])).toBe('2 × 8 · bis 10 kg')
  })
  it('Aufwärm- und Dropsätze sowie leere Vorlagen zählen nicht', () => {
    const sets = [
      set({ set_type: 'warmup', weight: 40, reps: 10 }),
      set({}),
      set({}),
      set({ set_type: 'drop', weight: 60, reps: 10 }),
      set({ reps: 0 }),
    ]
    expect(setSummary(sets)).toBe('2 × 8 · 80 kg')
  })
  it('ohne Gewicht, Zeit-Sätze, nichts gemacht', () => {
    expect(setSummary([set({ weight: 0, reps: 12 }), set({ weight: 0, reps: 10 })])).toBe('2 × 10–12')
    expect(setSummary([set({ reps: 0, duration_s: 45 }), set({ reps: 0, duration_s: 45 })])).toBe('2 × 45 s')
    expect(setSummary([set({ set_type: 'warmup' })])).toBeNull()
    expect(setSummary([])).toBeNull()
  })
  it('einseitig: beide Seiten zählen', () => {
    expect(setSummary([set({ weight: 20, reps: 10, weight_right: 22.5, reps_right: 9 })])).toBe('1 × 9–10 · 22,5 kg')
  })
})

describe('exerciseGroups', () => {
  it('Reihenfolge nach erstem Satz, Sätze nach Nummer', () => {
    const g = exerciseGroups([
      set({ exercise_id: 'b', set_number: 2, created_at: '2026-10-01T10:20:00Z' }),
      set({ exercise_id: 'a', set_number: 1, created_at: '2026-10-01T10:00:00Z' }),
      set({ exercise_id: 'b', set_number: 1, created_at: '2026-10-01T10:15:00Z' }),
    ])
    expect(g.map((x) => x.exerciseId)).toEqual(['a', 'b'])
    expect(g[1].sets.map((s) => s.set_number)).toEqual([1, 2])
  })
  it('gleiche Zeit → Reihenfolge der Liste', () => {
    const g = exerciseGroups([set({ exercise_id: 'x' }), set({ exercise_id: 'y' }), set({ exercise_id: 'x' })])
    expect(g.map((x) => x.exerciseId)).toEqual(['x', 'y'])
  })
})

describe('recordSetIds', () => {
  it('markiert den besten Satz, wenn er frühere Tage übertrifft', () => {
    const old = set({ workout_id: 'w1', date: '2026-10-01', weight: 80 })
    const a = set({ workout_id: 'w2', date: '2026-10-05', weight: 85, reps: 8 })
    const b = set({ workout_id: 'w2', date: '2026-10-05', weight: 85, reps: 6 })
    const warm = set({ workout_id: 'w2', date: '2026-10-05', weight: 100, set_type: 'warmup' })
    const ids = recordSetIds([old, a, b, warm])
    expect([...ids]).toEqual([a.id])
  })
  it('erstes Training ist kein Rekord, gleichstand auch nicht', () => {
    const first = set({ workout_id: 'w1', date: '2026-10-01' })
    const same = set({ workout_id: 'w2', date: '2026-10-03' })
    expect(recordSetIds([first, same]).size).toBe(0)
  })
  it('passt zur Rekord-Zahl im Verlauf', () => {
    const sets = [
      set({ workout_id: 'w1', date: '2026-10-01', exercise_id: 'a', weight: 80 }),
      set({ workout_id: 'w1', date: '2026-10-01', exercise_id: 'b', weight: 50 }),
      set({ workout_id: 'w2', date: '2026-10-04', exercise_id: 'a', weight: 82.5 }),
      set({ workout_id: 'w2', date: '2026-10-04', exercise_id: 'b', weight: 55 }),
      set({ workout_id: 'w3', date: '2026-10-08', exercise_id: 'a', weight: 82.5 }),
    ]
    const ids = recordSetIds(sets)
    const metas = workoutMetas(sets)
    for (const w of ['w1', 'w2', 'w3'])
      expect(sets.filter((s) => s.workout_id === w && ids.has(s.id)).length).toBe(metas.get(w)?.prs ?? 0)
  })
})

describe('setsPerMuscle + splitParts', () => {
  const muscle: Record<string, MuscleGroup> = { bank: 'Brust', rudern: 'Rücken', schulter: 'Schultern' }
  it('zählt Arbeits- und Dropsätze je Hauptmuskel', () => {
    const sets = [
      set({ exercise_id: 'bank', set_type: 'warmup' }),
      set({ exercise_id: 'bank' }),
      set({ exercise_id: 'bank' }),
      set({ exercise_id: 'bank', set_type: 'drop' }),
      set({ exercise_id: 'rudern' }),
      set({ exercise_id: 'rudern', reps: 0 }),
      set({ exercise_id: 'unbekannt' }),
    ]
    expect(setsPerMuscle(sets, (id) => muscle[id])).toEqual([
      { label: 'Brust', value: 3 },
      { label: 'Rücken', value: 1 },
    ])
  })
  it('Anteile, Rest als „Weitere“', () => {
    const parts = splitParts(
      [
        { label: 'A', value: 1 },
        { label: 'B', value: 4 },
        { label: 'C', value: 2 },
        { label: 'D', value: 2 },
        { label: 'E', value: 1 },
        { label: 'F', value: 0 },
      ],
      4,
    )
    expect(parts.map((p) => [p.label, p.value])).toEqual([
      ['B', 4],
      ['C', 2],
      ['D', 2],
      ['Weitere', 2],
    ])
    expect(parts[3].rest).toBe(true)
    expect(parts.reduce((s, p) => s + p.share, 0)).toBeCloseTo(1)
  })
  it('genau max Teile ohne „Weitere“, leer ohne Werte', () => {
    expect(
      splitParts(
        [
          { label: 'A', value: 1 },
          { label: 'B', value: 1 },
        ],
        2,
      ).map((p) => p.label),
    ).toEqual(['A', 'B'])
    expect(splitParts([{ label: 'A', value: 0 }])).toEqual([])
  })
})

describe('repTargetLabel', () => {
  it('Spanne oder feste Zahl', () => {
    expect(repTargetLabel({ target_rep_min: 6, target_rep_max: 10 })).toBe('6–10 Wdh.')
    expect(repTargetLabel({ target_rep_min: 8, target_rep_max: 8 })).toBe('8 Wdh.')
    expect(repTargetLabel({ target_rep_min: 0, target_rep_max: 0 })).toBeNull()
  })
})

describe('lastTopWeight', () => {
  it('höchstes Arbeitsgewicht des letzten Trainings', () => {
    const sets = [
      set({ date: '2026-10-01', weight: 100 }),
      set({ date: '2026-10-05', weight: 82.5 }),
      set({ date: '2026-10-05', weight: 80 }),
      set({ date: '2026-10-05', weight: 120, set_type: 'warmup' }),
    ]
    expect(lastTopWeight(sets)).toEqual({ weight: 82.5, date: '2026-10-05' })
  })
  it('ohne Gewicht oder ohne Training: null', () => {
    expect(lastTopWeight([set({ weight: 0 })])).toBeNull()
    expect(lastTopWeight([set({ reps: 0 })])).toBeNull()
  })
})

describe('sessionClock', () => {
  const fmt = (d: Date) => d.toISOString().slice(11, 16)
  it('erster bis letzter Satz', () => {
    const sets = [set({ created_at: '2026-10-01T18:02:00Z' }), set({ created_at: '2026-10-01T18:54:00Z' })]
    expect(sessionClock(sets, fmt)).toEqual({ from: '18:02', to: '18:54' })
  })
  it('unplausibel kurz oder nur ein Satz: null', () => {
    expect(sessionClock([set({ created_at: '2026-10-01T18:02:00Z' })], fmt)).toBeNull()
    expect(
      sessionClock([set({ created_at: '2026-10-01T18:02:00Z' }), set({ created_at: '2026-10-01T18:05:00Z' })], fmt),
    ).toBeNull()
  })
})
