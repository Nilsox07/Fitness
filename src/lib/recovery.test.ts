import { describe, expect, it } from 'vitest'
import { recoveryBalance, typicalSetsPerSession } from './recovery'

describe('Erholungs-Regler', () => {
  it('ohne Training ausgeruht', () => {
    const r = recoveryBalance({ setsYesterday: 0, setsDayBefore: 0, typicalSets: 18 })
    expect(r.value).toBe(100)
    expect(r.label).toBe('Ausgeruht')
  })
  it('ein volles Training gestern = noch belastet', () => {
    const r = recoveryBalance({ setsYesterday: 18, setsDayBefore: 0, typicalSets: 18 })
    expect(r.label).toBe('Noch belastet')
    expect(r.text).toContain('gestern 18 harte Sätze')
  })
  it('zwei harte Tage und wenig Schlaf = erschöpft', () => {
    const r = recoveryBalance({ setsYesterday: 24, setsDayBefore: 20, typicalSets: 18, sleepRatio: 0.65 })
    expect(r.label).toBe('Erschöpft')
    expect(r.text).toContain('wenig Schlaf')
  })
  it('vorgestern zählt nur halb', () => {
    const a = recoveryBalance({ setsYesterday: 0, setsDayBefore: 18, typicalSets: 18 }).value
    const b = recoveryBalance({ setsYesterday: 18, setsDayBefore: 0, typicalSets: 18 }).value
    expect(a).toBeGreaterThan(b)
  })
  it('Ausdauer zählt mit', () => {
    const a = recoveryBalance({ setsYesterday: 0, setsDayBefore: 0, typicalSets: 18, cardioYesterday: 70 }).value
    expect(a).toBeLessThan(60)
  })
  it('übliche Sätze pro Trainingstag ohne Aufwärmen', () => {
    const sets = [
      { date: 'a', set_type: 'working', reps: 8 },
      { date: 'a', set_type: 'working', reps: 8 },
      { date: 'a', set_type: 'warmup', reps: 10 },
      { date: 'b', set_type: 'working', reps: 8 },
      { date: 'b', set_type: 'working', reps: 0 },
    ]
    expect(typicalSetsPerSession(sets)).toBe(2)
  })
})
