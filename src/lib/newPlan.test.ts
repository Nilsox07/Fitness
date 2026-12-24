import { describe, expect, it } from 'vitest'
import {
  dayItems,
  itemKey,
  moveItem,
  nextDayName,
  splitDays,
  splitsFor,
  startSchedule,
  planSteps,
  suggestionDays,
  templateItems,
  weekPattern,
} from './newPlan'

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
    expect(startSchedule(3)).toEqual({ type: 'flexible', perWeek: 3 })
    expect(startSchedule(2)).toEqual({ type: 'flexible', perWeek: 2 })
  })
})

describe('Schritte', () => {
  it('Aufteilung nur beim fertigen Plan', () => {
    expect(planSteps(true)).toEqual(['start', 'often', 'split', 'trainings', 'when', 'check'])
    expect(planSteps(false)).toEqual(['start', 'often', 'trainings', 'when', 'check'])
  })
})

describe('Eigener Tag', () => {
  it('Vorlagen-Übungen, die es schon gibt, werden zu eigenen – ohne Doppelte', () => {
    const push = splitDays(splitsFor(6)[0], [])[0]
    const items = dayItems(push, [], [{ id: 'mine', name: 'bankdrücken' }])
    expect(items[0]).toEqual({ id: 'mine' })
    expect(items.length).toBe(5)
    const day = { key: 'x', name: 'X', from: { kind: 'items' as const, items } }
    expect(templateItems(day).length).toBe(4)
    const twice = { key: 'y', name: 'Y', from: { kind: 'list' as const, ids: ['a', 'b', 'a'] } }
    expect(dayItems(twice, [], []).map(itemKey)).toEqual(['a', 'b'])
  })
  it('verschieben und benennen', () => {
    expect(moveItem(['a', 'b', 'c'], 0, 2)).toEqual(['b', 'c', 'a'])
    expect(moveItem(['a', 'b', 'c'], 2, 0)).toEqual(['c', 'a', 'b'])
    expect(nextDayName([])).toBe('Training 1')
    expect(nextDayName(['Push', 'training 3'])).toBe('Training 4')
  })
})
