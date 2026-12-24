import { describe, expect, it } from 'vitest'
import {
  describeSets,
  dropShare,
  normalizeSetPlans,
  plannedPartner,
  setPlanFrom,
  setPlanTypes,
  withSetPlan,
  type SetPlan,
} from './setPlan'

const P: SetPlan = { warmup: null, working: 3, drop: 0, failure: true, superset: null }

describe('Satz-Vorgabe', () => {
  it('Satz-Typen: feste Aufwärmsätze schlagen die automatischen', () => {
    expect(setPlanTypes({ ...P, drop: 2 }, 1)).toEqual(['warmup', 'working', 'working', 'working', 'drop', 'drop'])
    expect(setPlanTypes({ ...P, warmup: 0, working: 1 }, 2)).toEqual(['working'])
  })
  it('liest kaputte Daten sicher', () => {
    expect(normalizeSetPlans(null)).toEqual({})
    expect(normalizeSetPlans({ d: { e: { working: 99, drop: -1, superset: 'e' }, x: 5 }, y: {} })).toEqual({
      d: { e: { warmup: null, working: 8, drop: 0, failure: true, superset: null } },
    })
  })
  it('Ausgangswerte aus dem Üblichen', () => {
    expect(setPlanFrom(['warmup', 'working', 'working', 'drop'])).toEqual({ ...P, working: 2, drop: 1 })
  })
  it('Dropsätze werden leichter', () => {
    expect([0, 1, 2].map((i) => Math.round(dropShare(i) * 100))).toEqual([70, 55, 40])
  })
  it('Beschreibung', () => {
    expect(describeSets(['warmup', 'working'])).toBe('1 Satz')
    expect(describeSets(['working', 'working', 'drop'], true)).toBe('2 Sätze · 1 Dropsatz · Supersatz')
  })
})

describe('Supersatz', () => {
  it('steht bei beiden; Partner wechseln löst den alten', () => {
    let all = withSetPlan({}, 'd', 'a', { ...P, superset: 'b' }, { ...P, working: 4 })
    expect(all.d.b).toEqual({ ...P, working: 4, superset: 'a' })
    all = withSetPlan(all, 'd', 'a', { ...P, superset: 'c' }, P)
    expect(all.d.b.superset).toBeNull()
    expect(plannedPartner(all.d, 'c', ['a', 'c'])).toBe('a')
    expect(plannedPartner(all.d, 'c', ['c'])).toBeNull()
  })
  it('dritte Übung übernimmt den Partner', () => {
    const all = withSetPlan(withSetPlan({}, 'd', 'a', { ...P, superset: 'b' }, P), 'd', 'c', { ...P, superset: 'b' }, P)
    expect(all.d.a.superset).toBeNull()
    expect(all.d.b.superset).toBe('c')
  })
  it('zurück auf automatisch räumt auf', () => {
    const all = withSetPlan(withSetPlan({}, 'd', 'a', { ...P, superset: 'b' }, P), 'd', 'a', null)
    expect(all.d.a).toBeUndefined()
    expect(all.d.b.superset).toBeNull()
    expect(withSetPlan({ d: { a: P } }, 'd', 'a', null)).toEqual({})
  })
})
