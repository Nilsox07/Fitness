import { describe, expect, it } from 'vitest'
import { lastSevenDays, weekDaysSnap, weightTrendSnap } from './widgetExtras'

describe('weekDaysSnap', () => {
  it('trainiert vor geplant, vergangene Planung zählt nicht', () => {
    const week = [
      { date: '2026-12-07', trained: true, planned: true },
      { date: '2026-12-08', trained: false, planned: true },
      { date: '2026-12-09', trained: false, planned: false },
      { date: '2026-12-10', trained: false, planned: true },
      { date: '2026-12-11', trained: false, planned: false },
      { date: '2026-12-12', trained: false, planned: true },
      { date: '2026-12-13', trained: false, planned: false },
    ]
    expect(weekDaysSnap(week, '2026-12-10')).toEqual([2, 0, 0, 1, 0, 1, 0])
  })
})

describe('lastSevenDays', () => {
  it('ältester Tag zuerst, Lücken als 0', () => {
    const rows = [
      { date: '2026-12-12', steps: 5000 },
      { date: '2026-12-10', steps: 8000.4 },
      { date: '2026-12-01', steps: 9000 },
    ]
    expect(lastSevenDays(rows, '2026-12-12', (r) => r.steps)).toEqual([0, 0, 0, 0, 8000, 0, 5000])
  })

  it('ohne Werte nichts (Widget blendet die Säulen aus)', () => {
    expect(lastSevenDays([{ date: '2026-12-12', steps: null }], '2026-12-12', (r) => r.steps)).toBeUndefined()
    expect(lastSevenDays(undefined, '2026-12-12', () => 1)).toBeUndefined()
  })
})

describe('weightTrendSnap', () => {
  it('nur die letzten 30 Tage, mindestens zwei Werte', () => {
    const w = [
      { date: '2026-10-01', weight_kg: 90 },
      { date: '2026-11-20', weight_kg: '84.2' },
      { date: '2026-12-10', weight_kg: 83.5 },
    ]
    expect(weightTrendSnap(w, '2026-12-12')).toEqual([84.2, 83.5])
    expect(weightTrendSnap([w[2]], '2026-12-12')).toBeUndefined()
  })
})
