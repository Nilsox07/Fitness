import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { LibraryExercise } from '../exerciseLibrary'
import {
  IMPORT_ALIASES,
  cardioSport,
  collectExercises,
  exercisesToCreate,
  libraryGuess,
  makeResolver,
  ownByLibrary,
  suggestTarget,
  type ForeignExercise,
} from './exerciseMatch'
import type { ImportSet, ImportWorkout } from './types'

const LIB = (
  JSON.parse(readFileSync(resolve(__dirname, '../../../public/exercise-library.json'), 'utf8')) as {
    exercises: LibraryExercise[]
  }
).exercises

const set = (exercise: string, p: Partial<ImportSet> = {}): ImportSet => ({
  exercise,
  type: 'working',
  failure: false,
  weightKg: 60,
  reps: 8,
  seconds: null,
  meters: null,
  ...p,
})
const workout = (sets: ImportSet[], date = '2024-01-01'): ImportWorkout => ({
  date,
  time: null,
  name: null,
  notes: null,
  durationS: null,
  sets,
})
const fx = (name: string, p: Partial<ForeignExercise> = {}): ForeignExercise => ({
  name,
  sets: 3,
  workouts: 1,
  withReps: 3,
  withTime: 0,
  withDistance: 0,
  muscle: null,
  cardio: null,
  ...p,
})

describe('Übungen zuordnen', () => {
  it('jede feste Zuordnung zeigt auf eine echte Bibliotheks-Übung', () => {
    const ids = new Set(LIB.map((e) => e.id))
    const missing = Object.entries(IMPORT_ALIASES).filter(([, id]) => !ids.has(id))
    expect(missing).toEqual([])
  })

  it('englische Namen aus Strong/Hevy/FitNotes landen bei passenden deutschen Übungen', () => {
    const de = (name: string) => libraryGuess(name, null, LIB)[0]?.name_de
    expect(de('Bench Press (Barbell)')).toBe('Bankdrücken (Langhantel)')
    expect(de('Flat Barbell Bench Press')).toBe('Bankdrücken (Langhantel)')
    expect(de('Squat (Barbell)')).toMatch(/^Kniebeuge/)
    expect(de('Deadlift (Barbell)')).toMatch(/^Kreuzheben/)
    expect(de('Pull Up')).toBe('Klimmzüge')
    expect(de('Push Up')).toBe('Liegestütze')
    expect(de('Seated Cable Row')).toBe('Rudern am Kabelzug sitzend')
    expect(de('Lat Pulldown (Cable)')).toMatch(/Latzug/)
    expect(de('Lateral Raise (Dumbbell)')).toMatch(/Seitheben/)
    expect(de('Leg Extension (Machine)')).toMatch(/Beinstrecker/)
    expect(de('Romanian Deadlift (Barbell)')).toMatch(/Rumänisches Kreuzheben/)
    expect(de('Triceps Rope Pushdown')).toMatch(/Trizepsdrücken/)
    // auch unbekannte Varianten bekommen einen sinnvollen Vorschlag
    expect(de('Incline Bench Press (Dumbbell)')).toMatch(/Schrägbank/)
  })

  it('erkennt Ausdauer am Namen, aber nicht Rudern am Kabel oder Farmer’s Walk', () => {
    expect(cardioSport('Running')).toBe('run')
    expect(cardioSport('Treadmill')).toBe('run')
    expect(cardioSport('Cycling (Indoor)')).toBe('bike')
    expect(cardioSport('Stationary Bike')).toBe('spinning')
    expect(cardioSport('Rowing (Machine)')).toBe('row')
    expect(cardioSport('Elliptical Trainer')).toBe('other')
    expect(cardioSport('Seated Cable Row')).toBeNull()
    expect(cardioSport('Bent Over Row (Barbell)')).toBeNull()
    expect(cardioSport("Farmer's Walk")).toBeNull()
    expect(cardioSport('Walking Lunge (Dumbbell)')).toBeNull()
  })

  it('sammelt Übungen mit Kennzahlen, Ausdauer nur ohne Wiederholungen', () => {
    const list = collectExercises(
      [
        workout([
          set('Bench Press (Barbell)'),
          set('Bench Press (Barbell)'),
          set('Running', { reps: null, weightKg: null, seconds: 1800, meters: 5000 }),
        ]),
        workout([set('Bench Press (Barbell)'), set('Jump Rope', { reps: 100 })], '2024-01-03'),
        workout([set('Treadmill', { reps: null, seconds: 600 })], '2024-01-05'),
        workout([set('Laufband Intervalle', { reps: null, seconds: 600 })], '2024-01-06'),
      ],
      { 'Laufband Intervalle': { cardio: true } },
    )
    expect(list.map((f) => [f.name, f.sets, f.workouts, f.cardio])).toEqual([
      ['Bench Press (Barbell)', 3, 2, null],
      ['Jump Rope', 1, 1, null],
      ['Laufband Intervalle', 1, 1, 'run'],
      ['Running', 1, 1, 'run'],
      ['Treadmill', 1, 1, 'run'],
    ])
  })

  it('Vorschlag: eigene Übung gleichen Namens → verknüpfte eigene → Bibliothek → neu', () => {
    const own = [
      { id: 'o1', name: 'Bankdrücken' },
      { id: 'o2', name: 'Bench Press (Barbell)' },
      { id: 'o3', name: 'Mein Latzug' },
    ]
    const byLib = ownByLibrary(own, LIB, { o3: 'Wide-Grip_Lat_Pulldown' })
    // gleicher Name zuerst
    expect(suggestTarget(fx('bench press (barbell)'), own, LIB, byLib)).toEqual({ kind: 'own', id: 'o2' })
    // Bibliotheks-Treffer, den es schon als eigene Übung gibt (Verknüpfung)
    expect(suggestTarget(fx('Lat Pulldown (Cable)'), own, LIB, byLib)).toEqual({ kind: 'own', id: 'o3' })
    // „Bankdrücken“ (eigene) ist über den Namen mit der Bibliothek verbunden
    expect(suggestTarget(fx('Flat Barbell Bench Press'), own, LIB, byLib)).toEqual({ kind: 'own', id: 'o1' })
    // neu aus der Bibliothek
    expect(suggestTarget(fx('Squat (Barbell)'), own, LIB, byLib)).toEqual({ kind: 'library', id: 'Barbell_Squat' })
    // nichts Passendes → neu anlegen
    expect(suggestTarget(fx('Mein Spezial-Zirkel'), own, LIB, byLib)).toEqual({ kind: 'new' })
    // ohne Bibliothek (offline) → neu
    expect(suggestTarget(fx('Squat (Barbell)'), own, null)).toEqual({ kind: 'new' })
    // Ausdauer
    expect(suggestTarget(fx('Running', { cardio: 'run' }), own, LIB, byLib)).toEqual({ kind: 'cardio', sport: 'run' })
  })

  it('legt jede neue Übung nur einmal an und löst Namen zu IDs auf', () => {
    const own = [{ id: 'o1', name: 'Bankdrücken' }]
    const byLib = ownByLibrary(own, LIB)
    const foreign = [
      fx('Squat (Barbell)'),
      fx('Barbell Squat'),
      fx('Flat Barbell Bench Press'),
      fx('Mein Zirkel', { muscle: 'Bauch' }),
      fx('mein zirkel'),
      fx('Running', { cardio: 'run' }),
      fx('Dehnen'),
    ]
    const mapping = {
      'Squat (Barbell)': { kind: 'library', id: 'Barbell_Squat' },
      'Barbell Squat': { kind: 'library', id: 'Barbell_Squat' },
      'Flat Barbell Bench Press': { kind: 'library', id: 'Barbell_Bench_Press_-_Medium_Grip' },
      'Mein Zirkel': { kind: 'new' },
      'mein zirkel': { kind: 'new' },
      Running: { kind: 'cardio', sport: 'run' },
      Dehnen: { kind: 'skip' },
    } as const
    const create = exercisesToCreate(foreign, mapping, own, byLib, LIB)
    expect(create.map((c) => [c.key, c.name, c.libraryId, c.muscle])).toEqual([
      ['lib:Barbell_Squat', 'Kniebeuge (Langhantel)', 'Barbell_Squat', 'Beine'],
      ['new:mein zirkel', 'Mein Zirkel', null, 'Bauch'],
    ])
    const resolve = makeResolver(
      foreign,
      mapping,
      own,
      byLib,
      new Map([
        ['lib:Barbell_Squat', 'x1'],
        ['new:mein zirkel', 'x2'],
      ]),
    )
    expect(resolve('Squat (Barbell)')).toEqual({ kind: 'exercise', id: 'x1' })
    expect(resolve('Barbell Squat')).toEqual({ kind: 'exercise', id: 'x1' })
    // Bankdrücken gibt es schon als eigene Übung
    expect(resolve('Flat Barbell Bench Press')).toEqual({ kind: 'exercise', id: 'o1' })
    expect(resolve('mein zirkel')).toEqual({ kind: 'exercise', id: 'x2' })
    expect(resolve('Running')).toEqual({ kind: 'cardio', sport: 'run' })
    expect(resolve('Dehnen')).toEqual({ kind: 'skip' })
    expect(resolve('Unbekannt')).toEqual({ kind: 'skip' })
  })
})
