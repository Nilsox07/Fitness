import { describe, expect, it } from 'vitest'
import {
  delta,
  isoWeekId,
  lastWeekRange,
  minutesDiffText,
  normalizeReview,
  pctChange,
  reviewStats,
  signed,
  watchForAi,
  watchWeek,
  weekBodyweight,
  weekNumberLabel,
  weekPrCount,
  weightChange,
} from './weeklyReview'
import type { HealthActivity, HealthDaily, HealthSleep, SetWithDate } from '../types'

describe('isoWeekId', () => {
  it('liefert die ISO-Woche im Format YYYY-Www', () => {
    // 1. Januar 2026 ist ein Donnerstag → ISO-Woche 1.
    expect(isoWeekId(new Date(2026, 0, 1))).toBe('2026-W01')
    // 4. Januar 2026 (Sonntag) gehört noch zu Woche 1.
    expect(isoWeekId(new Date(2026, 0, 4))).toBe('2026-W01')
    // 5. Januar 2026 (Montag) → Woche 2.
    expect(isoWeekId(new Date(2026, 0, 5))).toBe('2026-W02')
  })
})

describe('lastWeekRange', () => {
  it('gibt Montag–Sonntag der Vorwoche zurück', () => {
    // Mittwoch, 17. September 2025 → Vorwoche Mo 8. – So 14.
    const r = lastWeekRange(new Date(2025, 8, 17))
    expect(r.start).toBe('2025-09-08')
    expect(r.end).toBe('2025-09-14')
  })
})

const set = (exercise_id: string, date: string, weight: number, reps: number, set_type = 'working') =>
  ({ exercise_id, date, weight, reps, set_type, reps_right: null, weight_right: null }) as unknown as SetWithDate

describe('weekPrCount', () => {
  const start = '2026-09-21'
  const end = '2026-09-27'
  it('zählt nur echte Verbesserungen gegenüber früher', () => {
    const sets = [
      set('a', '2026-09-01', 100, 5),
      set('a', '2026-09-22', 105, 5), // PR
      set('b', '2026-09-01', 50, 10),
      set('b', '2026-09-23', 50, 8), // kein PR
      set('c', '2026-09-24', 30, 10), // neue Übung → kein PR
      set('d', '2026-09-01', 40, 5),
      set('d', '2026-09-24', 80, 0), // nicht durchgeführt
      set('e', '2026-09-01', 40, 5),
      set('e', '2026-09-24', 80, 5, 'warmup'), // Aufwärmsatz
      set('a', '2026-09-29', 200, 5), // nach der Woche
    ]
    expect(weekPrCount(sets, start, end)).toBe(1)
  })
})

describe('weekBodyweight', () => {
  it('erste vs. letzte Messung der Woche', () => {
    const w = [
      { date: '2026-09-01', weight_kg: 90 },
      { date: '2026-09-26', weight_kg: 84.5 },
      { date: '2026-09-22', weight_kg: 85 },
    ]
    expect(weekBodyweight(w, '2026-09-21', '2026-09-27')).toEqual({ start: 85, current: 84.5 })
    expect(weekBodyweight(w.slice(0, 2), '2026-09-21', '2026-09-27')).toBeNull()
  })
})

describe('cleanReviewText', () => {
  it('entfernt Markdown-Sternchen und Rauten', async () => {
    const { cleanReviewText } = await import('./weeklyReview')
    expect(cleanReviewText('**Training:** 3 Sessions')).toBe('Training: 3 Sessions')
    expect(cleanReviewText('## Fokus\n* mehr Eiweiß\n* *früher* schlafen')).toBe(
      'Fokus\n• mehr Eiweiß\n• früher schlafen',
    )
  })
})

// ---------------------------------------------------------------------------
// Uhr-Werte, Kennzahlen, Vorwoche, robustes Lesen
// ---------------------------------------------------------------------------

const MON = '2026-11-30' // ausgewertete Woche: 30.11.–6.12.
const PREV = ['2026-11-23', '2026-11-24', '2026-11-25', '2026-11-26', '2026-11-27', '2026-11-28', '2026-11-29']
const WEEK = ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06']

const dayRow = (date: string, v: Partial<HealthDaily>) =>
  ({
    user_id: 'u',
    date,
    steps: null,
    active_kcal: null,
    resting_hr: null,
    hrv_ms: null,
    vo2max: null,
    ...v,
  }) as HealthDaily
const night = (date: string, asleep_min: number, extra: Partial<HealthSleep> = {}) =>
  ({
    user_id: 'u',
    date,
    start_at: `${date}T00:00:00`,
    end_at: `${date}T08:00:00`,
    asleep_min,
    deep_min: null,
    rem_min: null,
    light_min: null,
    awake_min: null,
    source: null,
    ...extra,
  }) as HealthSleep
const act = (date: string, min: number, km: number) =>
  ({
    type: 'run',
    started_at: `${date}T17:00:00Z`,
    duration_s: min * 60,
    distance_m: km * 1000,
    avg_hr: 150,
  }) as HealthActivity

describe('watchWeek', () => {
  const daily = [
    ...WEEK.map((d, i) => dayRow(d, { steps: i < 3 ? 12000 : 7000, resting_hr: 52, hrv_ms: 60, active_kcal: 500 })),
    ...PREV.map((d) => dayRow(d, { steps: 8000, resting_hr: 55, hrv_ms: 54 })),
  ]
  const sleep = [...WEEK.map((d, i) => night(d, i === 3 ? 500 : 420)), ...PREV.map((d) => night(d, 400))]

  it('rechnet Schnitte, Vorwoche, beste Nacht und Tage im Ziel', () => {
    const w = watchWeek({
      daily,
      sleep,
      activities: [act(WEEK[1], 40, 8), act(PREV[2], 30, 5)],
      start: MON,
      sleepGoalMin: 480,
    })!
    expect(w.steps).toBe(9140) // (3×12000 + 4×7000) / 7, auf 10 gerundet
    expect(w.stepsPrev).toBe(8000)
    expect(w.stepDays).toBe(3)
    expect(w.sleepMin).toBe(431)
    expect(w.sleepPrevMin).toBe(400)
    expect(w.nights).toBe(7)
    expect(w.nightsOnGoal).toBe(1) // nur 500 min ≥ 90 % von 480
    expect(w.bestNight).toEqual({ date: WEEK[3], min: 500 })
    expect(w.restingHr).toBe(52)
    expect(w.restingHrPrev).toBe(55)
    expect(w.hrv).toBe(60)
    expect(w.hrvPrev).toBe(54)
    expect(w.activeKcal).toBe(500)
    expect(w.cardioCount).toBe(1)
    expect(w.cardioMin).toBe(40)
    expect(w.cardioKm).toBe(8)
    expect(w.cardioPrevMin).toBe(30)
    expect(w.sleepByDay).toHaveLength(7)
  })

  it('lässt weg, was die Uhr nicht liefert', () => {
    // Uhr ohne HRV, ohne Schlaf, ohne Aktivitäten – nur Schritte und Ruhepuls
    const only = WEEK.map((d) => dayRow(d, { steps: 6000, resting_hr: 60 }))
    const w = watchWeek({ daily: only, sleep: [], activities: [], start: MON })!
    expect(w.steps).toBe(6000)
    expect(w.restingHr).toBe(60)
    expect(w.hrv).toBeUndefined()
    expect(w.sleepMin).toBeUndefined()
    expect(w.cardioCount).toBeUndefined()
    expect(w.stepsPrev).toBeNull() // keine Werte in der Vorwoche
  })

  it('HRV aus der Nacht, wenn die Tageswerte keine haben', () => {
    const w = watchWeek({ daily: [], sleep: [night(WEEK[0], 420, { hrv_avg: 48 })], activities: [], start: MON })!
    expect(w.hrv).toBe(48)
    expect(w.bestNight).toBeUndefined() // erst ab 2 Nächten
    expect(w.sleepByDay).toBeNull() // eine Nacht reicht nicht für eine Reihe
  })

  it('ganz ohne Werte → null; Nullen zählen nicht als Messung', () => {
    expect(watchWeek({ daily: [], sleep: [], activities: [], start: MON })).toBeNull()
    expect(
      watchWeek({ daily: WEEK.map((d) => dayRow(d, { steps: 0 })), sleep: [], activities: [], start: MON }),
    ).toBeNull()
  })
})

describe('reviewStats', () => {
  const sets = [
    set('a', '2026-11-10', 100, 5), // Historie
    set('a', '2026-11-24', 100, 5), // Vorwoche
    set('a', '2026-11-30', 105, 5), // Woche: Mo (Rekord)
    set('b', '2026-12-03', 50, 10), // Woche: Do
    set('b', '2026-12-05', 50, 0), // Vorlage, nicht gemacht → kein Training
  ]
  const base = {
    start: MON,
    end: WEEK[6],
    sets,
    muscleOf: (id: string) => (id === 'a' ? 'Brust' : 'Rücken'),
    sessionGoal: 3,
    food: [
      { date: WEEK[0], kcal: 2000, protein: 150 },
      { date: WEEK[0], kcal: 400, protein: 10 },
      { date: WEEK[2], kcal: 1800, protein: 100 },
      { date: PREV[0], kcal: 3000, protein: 50 },
    ],
    kcalTarget: 2400,
    proteinTarget: 150,
    weights: [
      { date: PREV[1], weight_kg: 83 },
      { date: PREV[4], weight_kg: 83.4 },
      { date: WEEK[0], weight_kg: 82.8 },
      { date: WEEK[5], weight_kg: '82.4' },
    ],
    watch: null,
  }

  it('Training, Tage, Vorwoche und Rekorde', () => {
    const s = reviewStats(base)
    expect(s.v).toBe(2)
    expect(s.sessions).toBe(2)
    expect(s.days).toEqual([true, false, false, true, false, false, false])
    expect(s.prevSessions).toBe(1)
    expect(s.prevVolumeKg).toBe(500)
    expect(s.volumeKg).toBe(1025)
    expect(s.prs).toBe(1)
    expect(s.topMuscles).toEqual(['Rücken', 'Brust'])
    expect(s.watch).toBeNull()
  })

  it('Ernährung pro Tag und Gewicht im Wochenschnitt', () => {
    const s = reviewStats(base)
    expect(s.daysLogged).toBe(2)
    expect(s.avgKcal).toBe(2100)
    expect(s.avgProtein).toBe(130)
    expect(s.proteinDays).toBe(1)
    expect(s.kcalDays).toBe(1) // 2400 genau im Ziel, 1800 nicht
    expect(s.kcalByDay).toEqual([2400, null, 1800, null, null, null, null])
    expect(s.weightAvg).toBe(82.6)
    expect(s.weightPrevAvg).toBe(83.2)
    expect(s.weightDelta).toBe(-0.4)
    expect(s.weightByDay).toHaveLength(7)
  })

  it('ohne Ernährungs-Bereich keine Essenswerte; ohne Historie kein Vorwochen-Vergleich', () => {
    const s = reviewStats({ ...base, food: null, sets: sets.filter((x) => x.date >= MON) })
    expect(s.daysLogged).toBeNull()
    expect(s.avgKcal).toBeNull()
    expect(s.kcalTarget).toBeNull()
    expect(s.kcalByDay).toBeNull()
    expect(s.prevSessions).toBeNull()
    expect(s.prevVolumeKg).toBeNull()
  })

  it('mit Uhr: Uhr-Werte dabei', () => {
    const s = reviewStats({
      ...base,
      watch: { daily: WEEK.map((d) => dayRow(d, { steps: 9000 })), sleep: [], activities: [], sleepGoalMin: 480 },
    })
    expect(s.watch?.steps).toBe(9000)
  })
})

describe('Vergleich zur Vorwoche', () => {
  it('delta: Richtung, Mindestgröße und Warnung', () => {
    expect(delta(52, 55, { better: 'down', min: 2 })).toEqual({ diff: -3, tone: 'good' })
    expect(delta(58, 55, { better: 'down', min: 2 })).toEqual({ diff: 3, tone: 'warn' })
    expect(delta(56, 55, { better: 'down', min: 2 })).toEqual({ diff: 1, tone: 'neutral' })
    expect(delta(3, 4, { min: 1, warn: false })).toEqual({ diff: -1, tone: 'neutral' })
    expect(delta(5, null)).toBeNull()
  })

  it('Texte mit echtem Minus', () => {
    expect(signed(2)).toBe('+2')
    expect(signed(-0.4)).toBe('−0,4')
    expect(minutesDiffText(18)).toBe('+18 min')
    expect(minutesDiffText(-65)).toBe('−1:05 h')
    expect(pctChange(1100, 1000)).toBe(10)
    expect(pctChange(1100, 0)).toBeNull()
    expect(weekNumberLabel('2026-11-30')).toBe('KW 49')
    expect(weekNumberLabel('2026-01-05')).toBe('KW 2')
  })

  it('Gewicht: Ø zur Vorwoche, sonst innerhalb der Woche', () => {
    expect(weightChange({ weightAvg: 82.6, weightPrevAvg: 83.2, weightDelta: -0.4 })).toEqual({
      kg: -0.6,
      vsPrev: true,
    })
    expect(weightChange({ weightDelta: -0.4 })).toEqual({ kg: -0.4, vsPrev: false })
    expect(weightChange({ weightDelta: null })).toBeNull()
  })
})

describe('watchForAi', () => {
  it('nur vorhandene Werte, lesbar', () => {
    const o = watchForAi({
      sleepMin: 432,
      sleepPrevMin: 400,
      sleepGoalMin: 480,
      nights: 7,
      nightsOnGoal: 3,
      restingHr: 52,
    })
    expect(o).toEqual({
      sleepAvg: '7:12 h',
      sleepAvgPrevWeek: '6:40 h',
      sleepGoal: '8:00 h',
      nightsOnGoal: '3/7',
      restingHr: 52,
    })
    expect(watchForAi({})).toBeNull()
    expect(watchForAi(null)).toBeNull()
  })
})

describe('normalizeReview', () => {
  it('altes Fließtext-Fazit bleibt lesbar', () => {
    const r = normalizeReview({ weekId: '2026-W40', text: '**Gut**', createdAt: 'x' })
    expect(r).toEqual({ weekId: '2026-W40', text: '**Gut**', createdAt: 'x' })
  })

  it('altes Format ohne neue Felder: Kennzahlen bleiben, Neues wird null', () => {
    const r = normalizeReview({
      weekId: '2026-W45',
      text: '',
      createdAt: 'x',
      free: true,
      data: { headline: 'Solide', summary: 'ok', training: 't', nutrition: null, wins: ['a', 3, ''], focus: 'kaputt' },
      stats: { sessions: 3, sessionGoal: 4, volumeKg: 9000, prs: 1, daysLogged: null, weightDelta: -0.2 },
    })!
    expect(r.free).toBe(true)
    expect(r.data?.recovery).toBeNull()
    expect(r.data?.wins).toEqual(['a'])
    expect(r.data?.focus).toEqual([])
    expect(r.stats?.v).toBe(1)
    expect(r.stats?.sessions).toBe(3)
    expect(r.stats?.days).toBeNull()
    expect(r.stats?.watch).toBeNull()
    expect(r.stats?.topMuscles).toEqual([])
    expect(r.stats?.avgKcal).toBeNull()
  })

  it('Uhr-Werte werden übernommen, kaputte Reihen verworfen', () => {
    const r = normalizeReview({
      weekId: '2026-W49',
      text: '',
      createdAt: 'x',
      weekStart: '2026-11-30',
      weekLabel: '30. Nov.–6. Dez.',
      stats: { v: 2, sessions: 2, watch: { sleepMin: 430, sleepByDay: [1, 2], bestNight: { date: 5 } } },
    })!
    expect(r.weekStart).toBe('2026-11-30')
    expect(r.stats?.watch?.sleepMin).toBe(430)
    expect(r.stats?.watch?.sleepByDay).toBeNull()
    expect(r.stats?.watch?.bestNight).toBeNull()
  })

  it('Müll → null', () => {
    expect(normalizeReview(null)).toBeNull()
    expect(normalizeReview('x')).toBeNull()
    expect(normalizeReview({ text: 'ohne Woche' })).toBeNull()
  })
})
