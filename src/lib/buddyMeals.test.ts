import { describe, expect, it } from 'vitest'
import { loggedNote, parseMeal } from './buddyMeals'

describe('parseMeal', () => {
  it('erkennt die festen Werte und deutsche Angaben', () => {
    expect(['breakfast', 'Lunch', ' dinner ', 'snack'].map(parseMeal)).toEqual([
      'breakfast',
      'lunch',
      'dinner',
      'snack',
    ])
    expect(['frühs', 'Mittagessen', 'abends', 'Snacks'].map(parseMeal)).toEqual([
      'breakfast',
      'lunch',
      'dinner',
      'snack',
    ])
  })
  it('Vor-/Nachmittag ist kein Mittagessen', () => {
    expect(parseMeal('nachmittags')).toBe('snack')
    expect(parseMeal('Vormittag')).toBe('snack')
  })
  it('ohne brauchbare Angabe null', () => {
    expect([undefined, null, '', 'irgendwann', 3].map(parseMeal)).toEqual([null, null, null, null, null])
  })
})

describe('loggedNote', () => {
  it('zählt je Mahlzeit in fester Reihenfolge', () => {
    expect(loggedNote(['snack', 'breakfast', 'lunch', 'breakfast'])).toBe(
      'Eingetragen: Frühstück 2 · Mittag 1 · Snack 1',
    )
  })
})
