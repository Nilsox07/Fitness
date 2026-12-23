import { describe, expect, it } from 'vitest'
import { splitDays, splitsFor, startSchedule, suggestionDays, weekPattern } from './newPlan'

describe('Neuer Plan', () => {
  it('jede Wochenzahl hat Aufteilungen, deren Tage alle Übungen haben', () => {
    for (let n = 1; n <= 7; n++) {
      const list = splitsFor(n)
      expect(list.length).toBeGreaterThan(0)
      for (const s of list)
        for (const d of splitDays(s, []))
          expect(d.from.kind === 'template' && d.from.exercises.length).toBeGreaterThan(3)
    }
    expect(splitsFor(3)[0].id).toBe('fullbody')
    expect(splitsFor(4)[0].id).toBe('upperlower')
    expect(splitsFor(1)[0].days).toEqual(['Ganzkörper A'])
  })
  it('eigene Trainingstage gleichen Namens werden wiederverwendet, leere nicht', () => {
    const own = [
      { id: 'a', name: 'push', exercise_ids: ['x'] },
      { id: 'b', name: 'Pull', exercise_ids: [] },
    ]
    const ppl = splitsFor(6)[0]
    expect(splitDays(ppl, own).map((d) => d.from.kind)).toEqual(['own', 'template', 'template'])
  })
  it('KI-Vorschlag: nur eigene Übungen, keine doppelt', () => {
    const days = suggestionDays([{ name: 'Push', exercises: ['Bank ', 'bank', 'Fremd'] }], [{ id: 'e1', name: 'Bank' }])
    expect(days[0].from).toEqual({ kind: 'list', ids: ['e1'] })
  })
  it('Wochenablauf und Rhythmus', () => {
    expect(weekPattern(['O', 'U'], 4)).toEqual(['O', 'U', 'O', 'U'])
    expect(weekPattern(['A', 'B', 'C'], 2)).toEqual(['A', 'B', 'C'])
    expect(startSchedule(['a', 'b'], 3)).toEqual({ type: 'flexible', perWeek: 3, perDay: { a: 2, b: 1 } })
    expect(startSchedule(['a', 'b', 'c'], 2)).toEqual({ type: 'flexible', perWeek: 2 })
  })
})
