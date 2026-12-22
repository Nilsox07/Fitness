import { describe, expect, it } from 'vitest'
import {
  bestMonth,
  buildRecap,
  defaultRecapKey,
  dueRecap,
  isRecapKey,
  recapCard,
  recapList,
  recapSlides,
  sessionsNote,
  slideText,
  slideTones,
  summaryStats,
  weightCompare,
  type RecapInput,
} from './recap'
import type { FoodEntry, SetWithDate } from '../types'

let id = 0
const set = (date: string, exercise_id = 'bench', weight = 50, reps = 10): SetWithDate =>
  ({
    id: `s${id++}`,
    workout_id: date,
    exercise_id,
    date,
    weight,
    reps,
    set_number: 1,
    set_type: 'working',
    to_failure: false,
    reps_right: null,
    weight_right: null,
  }) as SetWithDate
const food = (date: string, name: string, protein = 50) => ({ date, name, protein, kcal: 500 }) as FoodEntry
const names: Record<string, string> = { bench: 'Bankdrücken', squat: 'Kniebeuge' }
const input = (p: Partial<RecapInput>): RecapInput => ({
  sets: [],
  exerciseName: (i) => names[i],
  food: null,
  proteinTarget: 0,
  today: '2026-12-22',
  ...p,
})

describe('buildRecap', () => {
  const sets = [
    set('2026-10-05', 'bench', 60),
    set('2026-11-02', 'bench', 60),
    set('2026-11-09', 'bench', 70),
    set('2026-11-09', 'squat', 100),
    set('2026-11-16', 'squat', 110),
    set('2026-11-16', 'bench', 65),
    set('2026-12-01', 'bench', 90),
  ]
  const r = buildRecap('2026-11', input({ sets }))

  it('zählt nur den Monat', () => {
    expect(r).toMatchObject({ title: 'November', year: '2026', running: false, sessions: 3, sets: 5, streak: 3 })
    expect(r.prev).toEqual({ label: 'Oktober', sessions: 1 })
    expect(r.weekdays).toEqual([3, 0, 0, 0, 0, 0, 0])
    expect(r.days).toHaveLength(1)
    expect(r.top[0]).toEqual({ name: 'Bankdrücken', sets: 3 })
    expect(sessionsNote(r)).toBe('2 mehr als im Oktober')
  })
  it('Steigerung gegen vorher – oder ab dem ersten Training, nie fürs erste Mal', () => {
    expect(r.gains).toEqual([
      { name: 'Bankdrücken', from: 60, to: 70 },
      { name: 'Kniebeuge', from: 100, to: 110 },
    ])
    expect(buildRecap('2026-11', input({ sets: [set('2026-11-02')] })).gains).toEqual([])
  })
  it('Jahr: zwölf Monate, laufend, Zukunft als „später“', () => {
    const y = buildRecap('2026', input({ sets }))
    expect(y).toMatchObject({ kind: 'year', title: '2026', running: true, sessions: 5, prev: null })
    expect(y.days).toHaveLength(12)
    expect(y.days[11][30]).toBe('later')
    expect(bestMonth(y)).toMatchObject({ index: 10, name: 'November', sessions: 3 })
    expect(recapSlides(y)).toContain('bestMonth')
  })
  it('Essen: Tage, Eiweißziel und Liebling (ab 3 Tagen)', () => {
    const f = ['01', '02', '03'].map((d) => food(`2026-11-${d}`, d === '02' ? 'skyr ' : 'Skyr', d === '03' ? 20 : 160))
    expect(buildRecap('2026-11', input({ food: f, proteinTarget: 150 })).food).toEqual({
      days: 3,
      proteinDays: 2,
      favorite: 'Skyr',
    })
    expect(buildRecap('2026-11', input({ food: null })).food).toBeNull()
  })
  it('Uhr: nur Einheiten mit Strecke', () => {
    const activities = [
      { distance_m: 5250, duration_s: 1800 },
      { distance_m: 4000, duration_s: 1800 },
      { distance_m: null, duration_s: 3600 },
    ]
    expect(buildRecap('2026-11', input({ activities })).cardio).toEqual({ km: 9.3, hours: 1, count: 2 })
    expect(buildRecap('2026-11', input({})).cardio).toBeNull()
  })
})

describe('Seiten', () => {
  it('ohne Daten nur Anfang und Ende', () => {
    expect(recapSlides(buildRecap('2026-11', input({})))).toEqual(['intro', 'summary'])
  })
  it('„Dein Tag“ nur mit klarem Sieger', () => {
    const mon = ['2026-11-02', '2026-11-09'].map((d) => set(d))
    const thu = ['2026-11-05', '2026-11-12'].map((d) => set(d))
    expect(recapSlides(buildRecap('2026-11', input({ sets: [...mon, ...thu] })))).not.toContain('weekday')
    const more = [...mon, ...thu, set('2026-11-16')]
    expect(recapSlides(buildRecap('2026-11', input({ sets: more })))).toContain('weekday')
  })
  it('Grund wechselt immer', () => {
    for (let n = 2; n <= 10; n++) {
      const tones = slideTones([...Array(n - 1).fill('sessions'), 'summary'])
      tones.forEach((t, i) => i && expect(t).not.toBe(tones[i - 1]))
    }
  })
  it('jede Seite hat einen Text, das Plakat gerade viele Zahlen', () => {
    const r = buildRecap('2026', input({ sets: [set('2026-03-02'), set('2026-04-06', 'bench', 80)] }))
    for (const s of recapSlides(r)) expect(slideText(r, s)).not.toMatch(/undefined|NaN|null/)
    expect(summaryStats(r).length % 2).toBe(0)
    expect(recapCard(r).title).toBe('2026')
  })
  it('Vergleich übertreibt nie', () => {
    expect(weightCompare(100)).toBeNull()
    expect(weightCompare(5200)).toBe('Mehr als ein Elefant')
    expect(weightCompare(11900)).toBe('Mehr als 2 Elefanten')
    expect(weightCompare(1_000_000)).toBe('Mehr als 7 Blauwale')
  })
})

describe('Wann', () => {
  const dates = ['2026-11-02', '2026-11-05', '2026-12-01', '2026-12-03', '2026-12-08']
  it('Monat in den ersten 7 Tagen, Jahr ab 27.12.', () => {
    expect(dueRecap(dates, [], '2026-12-03')).toBe('2026-11')
    expect(dueRecap(dates, ['2026-11'], '2026-12-03')).toBeNull()
    expect(dueRecap(dates, [], '2026-12-22')).toBeNull()
    expect(dueRecap(dates, [], '2026-12-27')).toBe('2026')
    expect(dueRecap(dates, ['2026'], '2027-01-02')).toBe('2026-12')
    expect(dueRecap(['2026-11-02'], [], '2026-12-03')).toBeNull()
  })
  it('Vorgabe und Auswahl', () => {
    expect(defaultRecapKey('month', '2027-01-03')).toBe('2026-12')
    expect(defaultRecapKey('month', '2026-12-22')).toBe('2026-12')
    expect(defaultRecapKey('year', '2027-01-20')).toBe('2026')
    expect(recapList([...dates, '2025-05-01']).map((r) => r.key)).toEqual([
      '2026',
      '2026-12',
      '2026-11',
      '2025-05',
      '2025',
    ])
    expect(['2026', '2026-12', '2026-13', 'x'].map(isRecapKey)).toEqual([true, true, false, false])
  })
})
