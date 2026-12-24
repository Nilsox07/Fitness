import { describe, expect, it } from 'vitest'
import { lastSetText, lastTimes, splitByHistory } from './exerciseHistory'
import { parseRest } from './restTimer'
import type { SetWithDate } from '../types'

const set = (exercise_id: string, date: string, weight: number, reps: number, set_type = 'working') =>
  ({ exercise_id, date, weight, reps, set_type }) as unknown as SetWithDate

describe('Zuletzt gemacht', () => {
  const last = lastTimes([
    set('a', '2026-01-01', 90, 5),
    set('a', '2026-02-01', 60, 10),
    set('a', '2026-02-01', 60, 12),
    set('a', '2026-02-01', 70, 0),
    set('a', '2026-03-01', 20, 15, 'warmup'),
    set('b', '2026-04-01', 0, 12),
  ])
  it('bester Satz des letzten Tages, leere und Aufwärmsätze zählen nicht', () => {
    expect(last.get('a')).toMatchObject({ date: '2026-02-01', weight: 60, reps: 12 })
    expect(lastSetText(last.get('a')!)).toBe('60 kg × 12')
    expect(lastSetText(last.get('b')!)).toBe('12 Wdh.')
  })
  it('gemachte zuerst, zuletzt oben', () => {
    const list = ['c', 'a', 'b'].map((id) => ({ id, name: id }))
    const r = splitByHistory(list, last)
    expect(r.done.map((e) => e.id)).toEqual(['b', 'a'])
    expect(r.fresh.map((e) => e.id)).toEqual(['c'])
  })
})

describe('Pause nach Neustart', () => {
  it('nur laufende, sinnvolle Pausen', () => {
    const now = 1_000_000
    expect(parseRest(JSON.stringify({ endAt: now + 60_000, running: 120 }), now)).toEqual({
      endAt: now + 60_000,
      running: 120,
    })
    expect(parseRest(JSON.stringify({ endAt: now - 1, running: 120 }), now)).toBeNull()
    expect(parseRest(JSON.stringify({ endAt: now + 9e9, running: 120 }), now)).toBeNull()
    expect(parseRest('kaputt', now)).toBeNull()
    expect(parseRest(null, now)).toBeNull()
  })
})
