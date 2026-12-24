import { describe, expect, it } from 'vitest'
import libraryRaw from '../../public/exercise-library.json?raw'
import type { LibraryExercise } from './exerciseLibrary'
import { COMMON_LIBS, STARTER_TEMPLATES, likedExercises, starterExercises } from './starterSets'
import { isDisliked, librarySwaps, ownSwaps, planChanges, toggleDislike } from './swap'

const list = (JSON.parse(libraryRaw) as { exercises: LibraryExercise[] }).exercises
const muscleOf = (id: string) => list.find((e) => e.id === id)?.muscle ?? null
const bench = { name: 'Brustpresse', muscle: 'Brust', lib: 'Machine_Bench_Press' }

describe('Tauschen', () => {
  const mine = [
    { id: 'fly', name: 'Butterfly', muscle_group: 'Brust' },
    { id: 'db', name: 'Bankdrücken (Kurzhantel)', muscle_group: 'Brust' },
    { id: 'row', name: 'Rudern', muscle_group: 'Rücken' },
    { id: 'bb', name: 'Bankdrücken', muscle_group: 'Brust' },
  ]
  const libs: Record<string, string> = {
    fly: 'Butterfly',
    db: 'Dumbbell_Bench_Press',
    bb: 'Barbell_Bench_Press_-_Medium_Grip',
  }
  const base = {
    target: bench,
    mine,
    libOf: (id: string) => libs[id] ?? null,
    lastDone: (id: string) => (id === 'bb' ? '2026-01-01' : id === 'fly' ? '2026-05-01' : null),
    exclude: new Set<string>(),
    dislikes: [] as string[],
  }
  it('gleiche Bewegung zuerst, dann gleicher Muskel', () => {
    expect(ownSwaps(base).map((e) => e.id)).toEqual(['bb', 'db', 'fly'])
  })
  it('„Mag ich nicht“ und schon Eingeplantes fallen raus', () => {
    const dislikes = toggleDislike([], 'Bankdrücken')
    expect(ownSwaps({ ...base, dislikes, exclude: new Set(['fly']) }).map((e) => e.id)).toEqual(['db'])
    expect(toggleDislike(dislikes, 'bankdrücken')).toEqual([])
  })
  it('Bibliothek: Varianten derselben Bewegung, nichts Vorhandenes', () => {
    const hits = librarySwaps({
      target: bench,
      list,
      common: COMMON_LIBS,
      owned: new Set(['Dumbbell_Bench_Press']),
      dislikes: [],
    })
    expect(hits.length).toBeGreaterThan(2)
    expect(hits.every((e) => e.muscle === 'Brust' || e.muscle === 'Trizeps')).toBe(true)
    expect(hits.map((e) => e.id)).not.toContain('Dumbbell_Bench_Press')
  })
})

describe('Vorlagen', () => {
  it('alle Übungen gibt es in der Bibliothek, keine freie Langhantel', () => {
    for (const t of STARTER_TEMPLATES)
      for (const e of starterExercises(t)) {
        const hit = list.find((x) => x.id === e.lib)
        expect(hit, e.lib).toBeTruthy()
        expect(hit!.equipment, e.lib).not.toBe('Langhantel')
      }
  })
  it('ungeliebte Übung wird durch eine für denselben Muskel ersetzt', () => {
    const push = STARTER_TEMPLATES.find((t) => t.id === 'ppl')!.plans[0].exercises
    const dislikes = toggleDislike([], 'Brustpresse')
    const out = likedExercises(push, dislikes, muscleOf)
    expect(out).toHaveLength(push.length)
    expect(out.some((e) => isDisliked(dislikes, e.name))).toBe(false)
    expect(muscleOf(out[0].lib)).toBe('Brust')
    expect(new Set(out.map((e) => e.lib)).size).toBe(out.length)
  })
})

describe('Plan nach dem Training abgleichen', () => {
  it('Tausch (auch über zwei Schritte) und Zusätzliches, Ausgelassenes bleibt', () => {
    expect(
      planChanges(
        ['a', 'b', 'c'],
        [
          ['a', 'x'],
          ['x', 'y'],
        ],
        ['y', 'b', 'z'],
      ),
    ).toEqual({ swapped: [['a', 'y']], added: ['z'], next: ['y', 'b', 'c', 'z'] })
  })
  it('wie geplant oder Tausch ohne Satz → keine Frage', () => {
    expect(planChanges(['a', 'b'], [], ['a'])).toBeNull()
    expect(planChanges(['a', 'b'], [['a', 'x']], ['b'])).toBeNull()
  })
  it('hin und zurück getauscht → keine Änderung', () => {
    expect(
      planChanges(
        ['a'],
        [
          ['a', 'x'],
          ['x', 'a'],
        ],
        ['a'],
      ),
    ).toBeNull()
  })
})
