import { describe, expect, it } from 'vitest'
import {
  adaptiveTdee,
  bedtimeSpread,
  buildInsights,
  clockText,
  dailyLoad,
  fitnessAge,
  insightsEmptyText,
  intensityMinutes,
  loadByDay,
  loadRatio,
  mergeIntake,
  minText,
  pairedDiff,
  readinessOn,
  sleepByWeekday,
  sleepDebt,
  sleepWeek,
  stepsTrend,
  topInsights,
  vitalTrend,
  vo2Trend,
  watchTdee,
  weeklyIntensity,
  type Insight,
} from './insights'
import { shiftDate } from './day'
import type { HealthActivity, HealthDaily, HealthSleep } from '../types'

const TODAY = '2026-11-02' // Montag

const act = (p: Partial<HealthActivity>): HealthActivity => ({
  id: Math.random().toString(),
  user_id: 'u',
  source_id: Math.random().toString(),
  source: null,
  type: 'run',
  title: null,
  started_at: `${TODAY}T07:00:00Z`,
  duration_s: 3600,
  distance_m: 10000,
  kcal: 600,
  avg_hr: 150,
  max_hr: 170,
  elevation_m: null,
  route: null,
  ...p,
})

const day = (date: string, p: Partial<HealthDaily> = {}): HealthDaily => ({
  user_id: 'u',
  date,
  steps: null,
  active_kcal: null,
  resting_hr: null,
  hrv_ms: null,
  vo2max: null,
  ...p,
})

const night = (date: string, asleep: number, bed = '23:00', p: Partial<HealthSleep> = {}): HealthSleep => {
  const [h, m] = bed.split(':').map(Number)
  // Einschlafen am Vorabend (bzw. nach Mitternacht am selben Tag)
  const startDate = h >= 12 ? shiftDate(date, -1) : date
  return {
    user_id: 'u',
    date,
    start_at: `${startDate}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00`,
    end_at: `${date}T07:00:00`,
    asleep_min: asleep,
    deep_min: null,
    rem_min: null,
    light_min: null,
    awake_min: null,
    source: null,
    ...p,
  }
}

/** n Tage rückwärts ab heute (inkl. heute), älteste zuerst */
const lastDays = (n: number, end = TODAY) => Array.from({ length: n }, (_, i) => shiftDate(end, -(n - 1 - i)))

describe('Belastung (ACWR)', () => {
  it('Tagesbelastung aus Ausdauer und Kraftsätzen', () => {
    const m = dailyLoad(
      [act({ started_at: '2026-11-01T08:00:00Z', duration_s: 3600, avg_hr: null })],
      ['2026-11-01', '2026-11-01', '2026-10-31'],
    )
    // 60 min × 0,65² × 1,5 ≈ 38 + 2 × 2,5
    expect(m.get('2026-11-01')).toBe(38 + 5)
    expect(m.get('2026-10-31')).toBe(2.5)
  })

  it('zu wenig Verlauf → nichts', () => {
    const load = new Map(lastDays(10).map((d) => [d, 50]))
    expect(loadRatio(load, TODAY)).toBeNull()
    expect(loadRatio(new Map(), TODAY)).toBeNull()
  })

  it('gleichmäßig → grüner Bereich', () => {
    const load = new Map(
      lastDays(28)
        .filter((_, i) => i % 2 === 0)
        .map((d) => [d, 50]),
    )
    const r = loadRatio(load, TODAY)!
    expect(r.ratio).toBeGreaterThanOrEqual(0.8)
    expect(r.ratio).toBeLessThanOrEqual(1.3)
    expect(r.status).toBe('ok')
  })

  it('plötzlich viel mehr → steigt zu schnell', () => {
    const load = new Map<string, number>()
    lastDays(28).forEach((d, i) => i % 3 === 0 && load.set(d, 30))
    lastDays(7).forEach((d) => load.set(d, 100))
    const r = loadRatio(load, TODAY)!
    expect(r.ratio).toBeGreaterThan(1.5)
    expect(r.status).toBe('high')
  })

  it('letzte Woche Pause → Form baut ab', () => {
    const load = new Map<string, number>()
    lastDays(28)
      .slice(0, 21)
      .forEach((d, i) => i % 2 === 0 && load.set(d, 60))
    const r = loadRatio(load, TODAY)!
    expect(r.ratio).toBe(0)
    expect(r.status).toBe('low')
  })
})

describe('VO₂max & Fitnessalter', () => {
  it('Fitnessalter aus der Normtabelle', () => {
    expect(fitnessAge(49, 'm', 40)).toBe(35)
    expect(fitnessAge(47, 'm', 30)).toBe(45)
    expect(fitnessAge(40, 'f', 50)).toBe(35)
    // sehr fit → nicht jünger als 20, sehr unfit → nicht älter als 80
    expect(fitnessAge(70, 'm', 40)).toBe(20)
    expect(fitnessAge(12, 'f', 40)).toBe(80)
    // dazwischen interpoliert
    expect(fitnessAge(48, 'm', 40)).toBe(40)
  })

  it('ohne Geschlecht oder Alter kein Fitnessalter', () => {
    expect(fitnessAge(45, null, 40)).toBeNull()
    expect(fitnessAge(45, 'm', null)).toBeNull()
    expect(fitnessAge(45, 'x', 40)).toBeNull()
  })

  it('Trend über ca. 90 Tage', () => {
    const d = [
      day(shiftDate(TODAY, -95), { vo2max: 44 }),
      day(shiftDate(TODAY, -40), { vo2max: 45 }),
      day(TODAY, { vo2max: 46.5 }),
    ]
    const t = vo2Trend(d, TODAY)!
    expect(t.latest).toBe(46.5)
    expect(t.delta).toBe(2.5)
    expect(t.gapDays).toBe(95)
  })

  it('ohne alten Wert kein Trend, zu alter letzter Wert → nichts', () => {
    expect(vo2Trend([day(TODAY, { vo2max: 40 })], TODAY)!.delta).toBeNull()
    expect(vo2Trend([day(shiftDate(TODAY, -70), { vo2max: 40 })], TODAY)).toBeNull()
    expect(vo2Trend([day(TODAY)], TODAY)).toBeNull()
  })
})

describe('Ruhepuls & HRV', () => {
  const series = (key: 'resting_hr' | 'hrv_ms', recent: number, base: number) =>
    lastDays(42).map((d, i) => day(d, { [key]: i >= 28 ? recent : base }))

  it('sinkender Ruhepuls: letzte 14 Tage gegen die 4 Wochen davor', () => {
    const t = vitalTrend(series('resting_hr', 55, 58), 'resting_hr', TODAY)!
    expect(t.diff).toBe(-3)
    expect(t.recent).toBe(55)
    expect(t.base).toBe(58)
  })

  it('steigende HRV in Prozent', () => {
    const t = vitalTrend(series('hrv_ms', 66, 60), 'hrv_ms', TODAY)!
    expect(Math.round(t.pct)).toBe(10)
  })

  it('zu wenige Werte → nichts', () => {
    const d = lastDays(42).map((x, i) => day(x, { resting_hr: i % 3 === 0 ? 60 : null }))
    expect(vitalTrend(d, 'resting_hr', TODAY)).toBeNull()
  })
})

describe('Schlaf', () => {
  it('Schlafschuld der letzten 7 Nächte', () => {
    const s = lastDays(7).map((d) => night(d, 420))
    expect(sleepDebt(s, TODAY)!.debtMin).toBe(7 * 60)
    // lange Nächte gleichen aus
    const s2 = lastDays(7).map((d, i) => night(d, i % 2 ? 420 : 540))
    expect(sleepDebt(s2, TODAY)!.debtMin).toBe(-60)
    // anderer Bedarf
    expect(sleepDebt(s, TODAY, 420)!.debtMin).toBe(0)
  })

  it('zu wenige Nächte → nichts', () => {
    expect(
      sleepDebt(
        lastDays(4).map((d) => night(d, 400)),
        TODAY,
      ),
    ).toBeNull()
  })

  it('Regelmäßigkeit der Schlafenszeit (auch über Mitternacht)', () => {
    const steady = lastDays(10).map((d, i) => night(d, 450, i % 2 ? '23:40' : '0:20'))
    const r = bedtimeSpread(steady, TODAY)!
    expect(r.spreadMin).toBe(20)
    expect(r.avgBed).toBe('0:00')
    const wild = lastDays(10).map((d, i) => night(d, 450, i % 2 ? '21:30' : '1:30'))
    expect(bedtimeSpread(wild, TODAY)!.spreadMin).toBeGreaterThanOrEqual(60)
    expect(
      bedtimeSpread(
        lastDays(5).map((d) => night(d, 450)),
        TODAY,
      ),
    ).toBeNull()
  })

  it('beste und schlechteste Nacht nach Wochentag', () => {
    // Nacht auf Samstag lang, auf Dienstag kurz
    const s = lastDays(56).map((d) => {
      const wd = new Date(d + 'T12:00:00Z').getUTCDay()
      return night(d, wd === 6 ? 540 : wd === 2 ? 360 : 450)
    })
    const r = sleepByWeekday(s, TODAY)!
    expect(r.best.day).toBe('Samstag')
    expect(r.worst.day).toBe('Dienstag')
    expect(r.best.avgMin - r.worst.avgMin).toBe(180)
  })

  it('kein Unterschied → nichts', () => {
    expect(
      sleepByWeekday(
        lastDays(56).map((d) => night(d, 450)),
        TODAY,
      ),
    ).toBeNull()
  })
})

describe('Aktivität', () => {
  it('Intensitätsminuten aus dem Puls-Verlauf (intensiv zählt doppelt)', () => {
    // 10 min locker (110), 20 min moderat (130), 10 min intensiv (160) bei Max 190
    const series: [number, number][] = []
    for (let t = 0; t <= 2400; t += 60) series.push([t, t <= 600 ? 110 : t <= 1800 ? 130 : 160])
    const m = intensityMinutes(act({ duration_s: 2400, hr_series: series }), 190)
    // Übergänge zählen mit dem Mittelwert beider Punkte
    expect(m.vigorous).toBe(9)
    expect(m.moderate).toBe(20)
    expect(m.total).toBe(38)
  })

  it('ohne Verlauf: Durchschnittspuls, ohne Puls: Sportart', () => {
    expect(intensityMinutes(act({ duration_s: 1800, avg_hr: 125 }), 190).moderate).toBe(30)
    expect(intensityMinutes(act({ duration_s: 1800, avg_hr: 100 }), 190).total).toBe(0)
    expect(intensityMinutes(act({ duration_s: 1800, avg_hr: null, type: 'walk' }), 190).total).toBe(30)
    expect(intensityMinutes(act({ duration_s: 1800, avg_hr: null, type: 'run' }), 190).total).toBe(60)
  })

  it('Woche summiert nur die letzten 7 Tage', () => {
    const list = [
      act({ started_at: `${TODAY}T07:00:00Z`, duration_s: 1800, avg_hr: 125 }),
      act({ started_at: `${shiftDate(TODAY, -6)}T07:00:00Z`, duration_s: 1800, avg_hr: 125 }),
      act({ started_at: `${shiftDate(TODAY, -7)}T07:00:00Z`, duration_s: 1800, avg_hr: 125 }),
    ]
    expect(weeklyIntensity(list, TODAY, 190).total).toBe(60)
  })

  it('Schritte-Trend der letzten Woche gegen die 4 Wochen davor', () => {
    const d = lastDays(29).map((x, i) => day(x, { steps: i >= 21 ? 11000 : 10000 }))
    const t = stepsTrend(d, TODAY)!
    expect(t.recent).toBe(11000)
    expect(t.before).toBe(10000)
    expect(t.pct).toBe(10)
    expect(
      stepsTrend(
        lastDays(8).map((x) => day(x, { steps: 5000 })),
        TODAY,
      ),
    ).toBeNull()
  })
})

describe('Energie: tatsächlicher Verbrauch', () => {
  /** 28 Tage gleich viel gegessen, Gewicht linear */
  const setup = (kcal: number, kgPerDay: number, logEvery = 1, weighEvery = 2) => {
    const days = lastDays(28, shiftDate(TODAY, -1))
    const intake = new Map(days.filter((_, i) => i % logEvery === 0).map((d) => [d, kcal]))
    const weights = days
      .filter((_, i) => i % weighEvery === 0)
      .map((d, i) => ({ date: d, kg: 80 + kgPerDay * i * weighEvery }))
    return { intake, weights }
  }

  it('stabiles Gewicht → Verbrauch = Zufuhr', () => {
    const { intake, weights } = setup(2500, 0)
    const r = adaptiveTdee(intake, weights, TODAY)!
    expect(r.tdee).toBe(2500)
    expect(r.weightChangeKg).toBe(0)
    expect(r.confidence).toBe('hoch')
  })

  it('Abnahme von 0,5 kg/Woche → Verbrauch höher als Zufuhr', () => {
    const { intake, weights } = setup(2000, -0.5 / 7)
    const r = adaptiveTdee(intake, weights, TODAY)!
    // 0,5 kg × 7700 / 7 = 550 kcal/Tag
    expect(r.tdee).toBe(2550)
    expect(r.perWeekKg).toBe(-0.5)
  })

  it('Zunahme → Verbrauch niedriger', () => {
    const { intake, weights } = setup(3000, 0.2 / 7)
    expect(adaptiveTdee(intake, weights, TODAY)!.tdee).toBe(2780)
  })

  it('zu wenig erfasst, zu wenige Wiegungen oder zu kurz → nichts', () => {
    const a = setup(2500, 0, 4)
    expect(adaptiveTdee(a.intake, a.weights, TODAY)).toBeNull()
    const b = setup(2500, 0, 1, 10)
    expect(adaptiveTdee(b.intake, b.weights, TODAY)).toBeNull()
    const c = setup(2500, 0)
    expect(adaptiveTdee(c.intake, c.weights.slice(-5), TODAY)).toBeNull()
  })

  it('unvollständige Tage (< 800 kcal) zählen nicht', () => {
    const { intake, weights } = setup(2500, 0)
    const days = [...intake.keys()]
    days.slice(0, 5).forEach((d) => intake.set(d, 300))
    expect(adaptiveTdee(intake, weights, TODAY)!.tdee).toBe(2500)
  })

  it('Health-Connect-Essen nur an Tagen ohne App-Einträge (nie doppelt)', () => {
    const m = mergeIntake(
      [
        { date: '2026-11-01', kcal: 800 },
        { date: '2026-11-01', kcal: 1200 },
      ],
      [day('2026-11-01', { nutrition_kcal: 2500 }), day('2026-10-31', { nutrition_kcal: 2100 }), day('2026-10-30')],
    )
    expect(m.get('2026-11-01')).toBe(2000)
    expect(m.get('2026-10-31')).toBe(2100)
    expect(m.has('2026-10-30')).toBe(false)
  })

  it('Verbrauch laut Uhr', () => {
    const d = lastDays(15).map((x) => day(x, { total_kcal: 2800 }))
    expect(watchTdee(d, TODAY)).toBe(2800)
    expect(watchTdee(d.slice(-5), TODAY)).toBeNull()
  })
})

describe('Zusammenhänge', () => {
  it('Vergleich zweier Tagesgruppen', () => {
    const pairs = [
      ...Array.from({ length: 4 }, () => ({ flag: true, value: 50 })),
      ...Array.from({ length: 8 }, () => ({ flag: false, value: 70 })),
      { flag: null, value: 99 },
    ]
    const r = pairedDiff(pairs)!
    expect(r.diff).toBe(-20)
    expect(r.n).toBe(12)
  })

  it('zu wenige Tage oder eine Gruppe zu klein → nichts', () => {
    expect(pairedDiff([{ flag: true, value: 1 }])).toBeNull()
    expect(
      pairedDiff([
        ...Array.from({ length: 2 }, () => ({ flag: true, value: 50 })),
        ...Array.from({ length: 10 }, () => ({ flag: false, value: 70 })),
      ]),
    ).toBeNull()
  })
})

describe('Texte: Zahlen lesbar', () => {
  it('Dauer als „6:10 h“, Unterschiede als „50 Min“', () => {
    expect(clockText(370)).toBe('6:10 h')
    expect(clockText(59.6)).toBe('1:00 h')
    expect(minText(50)).toBe('50 Min')
    expect(minText(-45)).toBe('45 Min')
    expect(minText(60)).toBe('1 h')
    expect(minText(70)).toBe('1:10 h')
  })

  it('leere Seite sagt, ab wann es Erkenntnisse gibt', () => {
    expect(insightsEmptyText(true)).toMatch(/nach etwa 1 Woche/)
    expect(insightsEmptyText(false)).toMatch(/2 Wochen .* 3 Wochen/)
    expect(insightsEmptyText(false, false)).toBe('Erste Erkenntnisse gibt es nach 3 Wochen Training.')
  })
})

/** Nächte: die letzten 7 mit `week` Minuten, davor 4 Wochen mit `usual` (null = keine) */
const nights = (week: number, usual: number | null) =>
  lastDays(35)
    .map((d, i) => (i >= 28 ? night(d, week) : usual != null ? night(d, usual) : null))
    .filter((n): n is HealthSleep => n != null)

/** 4 Wochen Essen und Gewicht bis gestern (Gewicht ändert sich um kgPerDay) */
const eating = (kcal: number, kgPerDay: number) => {
  const days = lastDays(28, shiftDate(TODAY, -1))
  return {
    food: days.map((d) => ({ date: d, kcal })),
    weights: days.filter((_, i) => i % 2 === 0).map((d, i) => ({ date: d, kg: 80 + kgPerDay * i * 2 })),
  }
}

/** Kraftsätze: je Tag der letzten 28 Tage `perDay(i)` Sätze (i = 0 vor 27 Tagen … 27 heute) */
const strength = (perDay: (i: number) => number) =>
  lastDays(28).flatMap((d, i) => Array.from({ length: perDay(i) }, () => d))

describe('Erkenntnisse: Schlaf', () => {
  it('diese Woche gegen die 4 Wochen davor', () => {
    expect(sleepWeek(nights(370, 420), TODAY)).toEqual({ avgMin: 370, nights: 7, usualMin: 420 })
    expect(sleepWeek(nights(370, null), TODAY)!.usualMin).toBeNull()
    expect(sleepWeek(nights(370, 420).slice(-4), TODAY)).toBeNull()
  })

  it('weniger als sonst – Beispiel aus der Aufgabe', () => {
    const x = buildInsights({ today: TODAY, hasWatch: true, sleep: nights(370, 420) }).find(
      (x) => x.id === 'sleep-week',
    )!
    expect(x.title).toBe('Diese Woche im Schnitt 6:10 h geschlafen – 50 Min weniger als sonst')
    expect(x.sub).toBe('Geh 30 Min früher ins Bett – Ziel 8:00 h.')
    expect(x.trend).toBe('down')
    expect(x.tone).toBe('hint')
    expect(x.compare).toEqual({
      a: { label: 'Diese Woche', value: 370, text: '6:10 h' },
      b: { label: 'Sonst', value: 420, text: '7:00 h' },
    })
  })

  it('ohne Vergleich: unter dem Ziel', () => {
    const x = buildInsights({ today: TODAY, hasWatch: true, sleep: nights(425, null) }).find(
      (x) => x.id === 'sleep-week',
    )!
    expect(x.title).toBe('Diese Woche im Schnitt 7:05 h geschlafen – 55 Min unter deinem Ziel')
    expect(x.compare!.b).toEqual({ label: 'Dein Ziel', value: 480, text: '8:00 h' })
    expect(x.trend).toBeUndefined()
  })

  it('genug geschlafen – auch mit eigenem Ziel', () => {
    const a = buildInsights({ today: TODAY, hasWatch: true, sleep: nights(490, null) })[0]
    expect(a.title).toBe('Diese Woche im Schnitt 8:10 h geschlafen')
    expect(a.sub).toBe('Genug für dein Ziel von 8:00 h.')
    expect(a.tone).toBe('good')
    const b = buildInsights({ today: TODAY, hasWatch: true, sleep: nights(425, null), sleepNeedMin: 420 })[0]
    expect(b.sub).toBe('Genug für dein Ziel von 7:00 h.')
  })

  it('Einschlafzeit: regelmäßig oder Spanne mit Vorschlag', () => {
    const steady = buildInsights({
      today: TODAY,
      hasWatch: true,
      sleep: lastDays(10).map((d, i) => night(d, 450, i % 2 ? '23:40' : '0:20')),
    }).find((x) => x.id === 'bedtime')!
    expect(steady.title).toBe('Letzte 14 Nächte meist um 0:00 Uhr eingeschlafen')
    expect(steady.tone).toBe('good')
    const wild = buildInsights({
      today: TODAY,
      hasWatch: true,
      sleep: lastDays(10).map((d, i) => night(d, 450, i % 2 ? '21:30' : '1:30')),
    }).find((x) => x.id === 'bedtime')!
    expect(wild.title).toBe('Letzte 14 Nächte zwischen 21:30 und 1:30 eingeschlafen')
    expect(wild.sub).toBe('Am besten jeden Abend um 23:30 ins Bett.')
    expect(wild.tone).toBe('hint')
  })

  it('kürzeste Nacht nach Wochentag', () => {
    const sleep = lastDays(56).map((d) => {
      const wd = new Date(d + 'T12:00:00Z').getUTCDay()
      return night(d, wd === 6 ? 540 : wd === 2 ? 360 : 450)
    })
    const x = buildInsights({ today: TODAY, hasWatch: true, sleep }).find((x) => x.id === 'sleep-weekday')!
    expect(x.title).toBe('Letzte 8 Wochen: Nacht auf Dienstag nur 6:00 h')
    expect(x.sub).toBe('In der Nacht auf Samstag 3 h mehr.')
  })

  it('kurze Nächte kosten Tagesform – HRV-Zusammenhang dann nicht noch einmal', () => {
    const dates = lastDays(30)
    const short = (i: number) => i % 3 === 0
    const list = buildInsights({
      today: TODAY,
      hasWatch: true,
      sleep: dates.map((d, i) => night(d, short(i) ? 320 : 470)),
      daily: dates.map((d, i) => day(d, { hrv_ms: short(i) ? 45 : 60, resting_hr: short(i) ? 60 : 55 })),
    })
    const r = list.find((x) => x.id === 'sleep-readiness')!
    expect(r.title).toMatch(/^Nach Nächten unter 6 h: Tagesform \d+ Punkte niedriger$/)
    expect(r.compare!.a.value).toBeLessThan(r.compare!.b.value)
    expect(list.some((x) => x.id === 'sleep-hrv')).toBe(false)
  })
})

describe('Erkenntnisse: Training', () => {
  it('gleich viel wie sonst → gutes Maß', () => {
    const [x] = buildInsights({ today: TODAY, hasWatch: false, strengthSetDates: strength(() => 20) })
    expect(x.title).toBe('Diese Woche so viel trainiert wie im 4-Wochen-Schnitt')
    expect(x.trend).toBe('flat')
    expect(x.tone).toBe('good')
  })

  it('viel weniger als sonst und 7 Tage Pause', () => {
    const [low] = buildInsights({
      today: TODAY,
      hasWatch: false,
      strengthSetDates: strength((i) => (i >= 21 ? 5 : 20)),
    })
    expect(low.title).toBe('Diese Woche 69 % weniger trainiert als sonst')
    expect(low.tone).toBe('hint')
    const [pause] = buildInsights({
      today: TODAY,
      hasWatch: false,
      strengthSetDates: strength((i) => (i < 21 && i % 2 === 0 ? 20 : 0)),
    })
    expect(pause.title).toBe('7 Tage ohne Training')
  })

  it('zu schneller Anstieg + Bewegung nach WHO', () => {
    const activities: HealthActivity[] = []
    lastDays(28).forEach((d, i) => {
      if (i % 4 === 0) activities.push(act({ started_at: `${d}T07:00:00Z`, duration_s: 1800, avg_hr: 120 }))
    })
    lastDays(5).forEach((d) => activities.push(act({ started_at: `${d}T18:00:00Z`, duration_s: 3600, avg_hr: 160 })))
    const list = buildInsights({ today: TODAY, hasWatch: true, activities })
    const load = list.find((x) => x.id === 'load')!
    expect(load.title).toMatch(/^Diese Woche \d+ % mehr trainiert als sonst$/)
    expect(load.sub).toBe('Großer Sprung – plan einen Ruhetag ein.')
    expect(load.tone).toBe('hint')
    const im = list.find((x) => x.id === 'intensity')!
    expect(im.title).toMatch(/^Diese Woche \d+ Min Bewegung – Ziel geschafft$/)
    expect(im.tone).toBe('good')
  })

  it('Bewegung unter dem Ziel nennt, was noch fehlt', () => {
    const list = buildInsights({ today: TODAY, hasWatch: true, activities: [act({ duration_s: 3600, avg_hr: 150 })] })
    const im = list.find((x) => x.id === 'intensity')!
    expect(im.title).toBe('Diese Woche 120 von 150 Min Bewegung')
    expect(im.sub).toBe('Noch 30 Min – z. B. flott spazieren.')
  })

  it('Uhr-Karten verschwinden ohne Uhr-Bereich', () => {
    const activities = lastDays(28).map((d) => act({ started_at: `${d}T07:00:00Z` }))
    expect(buildInsights({ today: TODAY, hasWatch: false, activities })).toEqual([])
  })
})

describe('Erkenntnisse: Körper', () => {
  const vitals = (key: 'resting_hr' | 'hrv_ms', recent: number, base: number) =>
    lastDays(42).map((d, i) => day(d, { [key]: i >= 28 ? recent : base }))

  it('Ruhepuls seit 2 Wochen niedriger bzw. höher – gleichbleibend fällt weg', () => {
    const down = buildInsights({ today: TODAY, hasWatch: true, daily: vitals('resting_hr', 51, 55) })[0]
    expect(down.title).toBe('Ruhepuls seit 2 Wochen 4 Schläge niedriger als sonst')
    expect(down.sub).toBe('Gutes Zeichen: Dein Herz wird fitter.')
    expect(down.trend).toBe('down')
    expect(down.tone).toBe('good')
    const up = buildInsights({ today: TODAY, hasWatch: true, daily: vitals('resting_hr', 59, 55) })[0]
    expect(up.title).toBe('Ruhepuls seit 2 Wochen 4 Schläge höher als sonst')
    expect(up.tone).toBe('hint')
    expect(buildInsights({ today: TODAY, hasWatch: true, daily: vitals('resting_hr', 55, 55) })).toEqual([])
  })

  it('HRV in Prozent zu sonst', () => {
    const up = buildInsights({ today: TODAY, hasWatch: true, daily: vitals('hrv_ms', 66, 60) })[0]
    expect(up.title).toBe('HRV seit 2 Wochen 10 % höher als sonst')
    expect(up.sub).toBe('Heißt: Du bist gut erholt.')
    const down = buildInsights({ today: TODAY, hasWatch: true, daily: vitals('hrv_ms', 54, 60) })[0]
    expect(down.title).toBe('HRV seit 2 Wochen 10 % niedriger als sonst')
    expect(down.tone).toBe('hint')
  })

  it('Fitnessalter mit Alter, Veränderung in Monaten', () => {
    const list = buildInsights({
      today: TODAY,
      hasWatch: true,
      sex: 'm',
      age: 40,
      daily: [day(shiftDate(TODAY, -90), { vo2max: 47 }), day(TODAY, { vo2max: 49 })],
    })
    const fa = list.find((x) => x.id === 'fitness-age')!
    expect(fa.title).toBe('Aktuell fit wie mit 35 – du bist 40')
    expect(fa.sub).toBe('In 3 Monaten 10 Jahre jünger geworden.')
    expect(fa.compare).toEqual({
      a: { label: 'Fitnessalter', value: 35, text: '35 Jahre' },
      b: { label: 'Dein Alter', value: 40, text: '40 Jahre' },
    })
    // dieselben Daten nicht noch einmal als VO₂max
    expect(list.some((x) => x.id === 'vo2')).toBe(false)
  })

  it('sehr fit → „unter 20“ statt einer falschen Jahreszahl', () => {
    const list = buildInsights({ today: TODAY, hasWatch: true, sex: 'm', age: 45, daily: [day(TODAY, { vo2max: 62 })] })
    const fa = list.find((x) => x.id === 'fitness-age')!
    expect(fa.title).toBe('Aktuell fit wie mit unter 20 – du bist 45')
    expect(fa.sub).toBe('Stark – Ausdauer hält dich jung.')
    expect(fa.tone).toBe('good')
  })

  it('ohne Alter: Ausdauer-Veränderung in Prozent, gleichbleibend fällt weg', () => {
    const daily = [
      day(shiftDate(TODAY, -95), { vo2max: 44 }),
      day(shiftDate(TODAY, -40), { vo2max: 45 }),
      day(TODAY, { vo2max: 46.5 }),
    ]
    const [x] = buildInsights({ today: TODAY, hasWatch: true, daily })
    expect(x.title).toBe('Ausdauer in 3 Monaten 6 % besser')
    expect(x.trend).toBe('up')
    expect(buildInsights({ today: TODAY, hasWatch: true, daily: [day(TODAY, { vo2max: 46 })] })).toEqual([])
  })
})

describe('Erkenntnisse: Alltag & Ernährung', () => {
  it('Schritte gerundet, mehr oder weniger als sonst', () => {
    const more = lastDays(29).map((x, i) => day(x, { steps: i >= 21 ? 11000 : 10000 }))
    const [up] = buildInsights({ today: TODAY, hasWatch: true, daily: more })
    expect(up.title).toBe('Diese Woche 11.000 Schritte am Tag – 1.000 mehr als sonst')
    expect(up.tone).toBe('good')
    const less = lastDays(29).map((x, i) => day(x, { steps: i >= 21 ? 5040 : 9010 }))
    const [down] = buildInsights({ today: TODAY, hasWatch: true, daily: less })
    expect(down.title).toBe('Diese Woche 5.000 Schritte am Tag – 4.000 weniger als sonst')
    expect(down.sub).toBe('Ein Spaziergang am Tag gleicht das aus.')
  })

  it('Achtsamkeit der Woche', () => {
    const [x] = buildInsights({
      today: TODAY,
      hasWatch: true,
      daily: lastDays(7).map((d) => day(d, { mindful_min: 5 })),
    })
    expect(x.title).toBe('Diese Woche 35 Min Achtsamkeit')
  })

  it('Verbrauch aus Essen und Gewicht: abnehmen, zunehmen, halten', () => {
    const loss = buildInsights({ today: TODAY, hasWatch: false, ...eating(2000, -0.5 / 7) })[0]
    expect(loss.title).toBe('Letzte 4 Wochen ca. 2.550 kcal am Tag verbraucht')
    expect(loss.sub).toBe('Du isst 550 kcal weniger – Gewicht sinkt.')
    const gain = buildInsights({ today: TODAY, hasWatch: false, ...eating(3000, 0.2 / 7) })[0]
    expect(gain.sub).toBe('Du isst 220 kcal mehr – Gewicht steigt.')
    const hold = buildInsights({ today: TODAY, hasWatch: false, ...eating(2200, 0) })[0]
    expect(hold.title).toBe('Letzte 4 Wochen ca. 2.200 kcal am Tag verbraucht')
    expect(hold.sub).toBe('Du isst etwa so viel – Gewicht bleibt.')
    expect(hold.info).not.toContain('Uhr schätzt')
  })

  it('ohne Uhr nur Ernährung – auch wenn Uhr-Daten im Cache sind', () => {
    const list = buildInsights({
      today: TODAY,
      hasWatch: false,
      sleep: lastDays(7).map((d) => night(d, 300)),
      daily: lastDays(15).map((x) => day(x, { total_kcal: 2800, nutrition_kcal: 2000 })),
      ...eating(2200, 0),
    })
    expect(list.map((x) => x.id)).toEqual(['tdee'])
  })

  it('Verbrauch laut Uhr, ohne Ernährungs-Bereich kein Tipp zum Eintragen', () => {
    const daily = lastDays(15).map((x) => day(x, { total_kcal: 2800 }))
    const [x] = buildInsights({ today: TODAY, hasWatch: true, daily })
    expect(x.title).toBe('Letzte 14 Tage laut Uhr ca. 2.800 kcal am Tag verbraucht')
    expect(x.sub).toBe('Mit Essen und Gewicht wird’s genauer.')
    expect(buildInsights({ today: TODAY, hasWatch: true, daily, nutrition: false })[0].sub).not.toMatch(/Essen/)
  })
})

describe('Erkenntnisse: alle einfach formuliert', () => {
  const vitals = lastDays(42).map((d, i) =>
    day(d, {
      resting_hr: i >= 28 ? 59 : 55,
      hrv_ms: i >= 28 ? 54 : 60,
      steps: i >= 35 ? 5000 : 9000,
      total_kcal: 2600,
      mindful_min: i >= 35 ? 5 : null,
    }),
  )
  const shortEvery3 = lastDays(30).map((d, i) => night(d, i % 3 === 0 ? 320 : 470, i % 2 ? '21:30' : '1:30'))
  const runs = lastDays(28)
    .filter((_, i) => i % 3 === 0)
    .map((d) => act({ started_at: `${d}T07:00:00Z`, duration_s: 2400, avg_hr: 150 }))
  const SCENARIOS = [
    { today: TODAY, hasWatch: true, sleep: nights(370, 420), daily: vitals, activities: runs },
    { today: TODAY, hasWatch: true, sleep: shortEvery3, daily: vitals, sex: 'f', age: 30 },
    {
      today: TODAY,
      hasWatch: true,
      sleep: lastDays(56).map((d) => night(d, new Date(d + 'T12:00:00Z').getUTCDay() === 2 ? 360 : 470)),
      daily: [day(shiftDate(TODAY, -95), { vo2max: 44 }), day(TODAY, { vo2max: 46.5 })],
    },
    {
      today: TODAY,
      hasWatch: true,
      sex: 'm',
      age: 40,
      daily: [day(shiftDate(TODAY, -90), { vo2max: 47 }), day(TODAY, { vo2max: 49 })],
    },
    { today: TODAY, hasWatch: false, strengthSetDates: strength((i) => (i >= 21 ? 5 : 20)), ...eating(2000, -0.5 / 7) },
    { today: TODAY, hasWatch: false, strengthSetDates: strength((i) => (i < 21 && i % 2 === 0 ? 20 : 0)) },
    { today: TODAY, hasWatch: false, strengthSetDates: strength(() => 20) },
  ]
  const all: Insight[] = SCENARIOS.flatMap((s) => buildInsights(s))

  it('die Beispiele decken alle Arten ab', () => {
    const ids = new Set(all.map((x) => x.id))
    for (const id of [
      'load',
      'fitness-age',
      'vo2',
      'rhr',
      'hrv',
      'sleep-week',
      'bedtime',
      'sleep-weekday',
      'sleep-readiness',
      'mindful',
      'intensity',
      'steps',
      'tdee',
      'tdee-watch',
    ])
      expect(ids, id).toContain(id)
  })

  it('jede Überschrift nennt eine Zahl und einen Zeitraum', () => {
    const PERIOD =
      /Diese Woche|Letzte \d+ (Wochen|Tage|Nächte)|seit \d+ Wochen|in \d+ Monaten|\d+ Tage|Nach Nächten|Aktuell/
    for (const x of all) {
      expect(x.title, x.id).toMatch(/\d/)
      expect(x.title, x.id).toMatch(PERIOD)
    }
  })

  it('kurze Unterzeile, keine Fachwörter, lesbare Zahlen', () => {
    for (const x of all) {
      const text = `${x.title} ${x.sub}`
      expect(x.title.length, x.title).toBeLessThanOrEqual(70)
      expect(x.sub.length, x.sub).toBeGreaterThan(0)
      expect(x.sub.length, x.sub).toBeLessThanOrEqual(42)
      expect(x.info.length, x.id).toBeGreaterThan(20)
      expect(text).not.toMatch(/Korrelation|Baseline|Basis|signifikant|Abweichung|bpm|Intensitätsminuten|ACWR|Ø/)
      // „6:10 h“ statt „6,17 h“, „50 Min“ statt „50 min“
      expect(text).not.toMatch(/\d,\d+ h\b/)
      expect(text).not.toMatch(/\d min\b/)
    }
  })

  it('eine Erkenntnis je Art – nichts doppelt', () => {
    for (const s of SCENARIOS) {
      const ids = buildInsights(s).map((x) => x.id)
      expect(new Set(ids).size).toBe(ids.length)
    }
  })

  it('die wichtigste kommt nach oben (Hinweise zuerst)', () => {
    const list = buildInsights(SCENARIOS[0])
    const top = topInsights(list)
    expect(top).toHaveLength(3)
    expect(top[0].priority).toBeGreaterThanOrEqual(top[1].priority)
    expect(top[0].id).toBe('sleep-week')
    expect(top.every((x) => x.tone === 'hint')).toBe(true)
  })
})

describe('Tagesform für frühere Tage', () => {
  it('Belastung je Tag: Ausdauer-Load und Kraftsätze', () => {
    const m = loadByDay(
      [act({ started_at: '2026-11-01T08:00:00Z', duration_s: 3600, avg_hr: 150 })],
      ['2026-11-01', '2026-11-01', '2026-10-31'],
    )
    expect(m.get('2026-11-01')!.sets).toBe(2)
    expect(m.get('2026-11-01')!.cardio).toBeGreaterThan(0)
    expect(m.get('2026-10-31')).toEqual({ cardio: 0, sets: 1 })
  })

  it('rechnet aus Schlaf, HRV und Belastung der Vortage – ohne Uhr-Werte null', () => {
    const daily = lastDays(15).map((d) => day(d, { hrv_ms: 60, resting_hr: 55 }))
    const n = night(TODAY, 300)
    const load = new Map([[shiftDate(TODAY, -1), { cardio: 0, sets: 30 }]])
    const r = readinessOn(TODAY, daily, n, load)!
    expect(r.factors.map((f) => f.key)).toEqual(expect.arrayContaining(['sleep', 'hrv', 'rhr', 'strength']))
    expect(r.factors.find((f) => f.key === 'sleep')!.range!.value).toBe(5)
    expect(readinessOn('2026-01-01', [], null, new Map())).toBeNull()
  })
})

describe('ohne Uhr', () => {
  it('Belastung aus Kraftsätzen auch ohne Uhr', () => {
    const today = '2026-11-07'
    const dates: string[] = []
    for (let d = 0; d < 28; d++) {
      const day = new Date(Date.parse(today + 'T12:00:00Z') - d * 86400000).toISOString().slice(0, 10)
      if (d % 2 === 0) for (let k = 0; k < (d < 7 ? 30 : 12); k++) dates.push(day)
    }
    const out = buildInsights({ today, hasWatch: false, strengthSetDates: dates })
    expect(out.some((x) => x.id.startsWith('load'))).toBe(true)
  })
})
