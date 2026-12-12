import { describe, expect, it } from 'vitest'
import {
  averageNutrients,
  dayNutrients,
  foodTakeaway,
  habit,
  habitAxis,
  kcalBalance,
  lowMicros,
  mealHint,
  mealSplit,
  microAverage,
  microSources,
  percentages,
  streak,
  topFoods,
  weekRangeLabel,
  weekendGap,
  weekendLine,
  type TakeawayInput,
} from './foodWeek'

const e = (date: string, kcal: number, extra: Record<string, unknown> = {}) => ({
  date,
  name: 'x',
  kcal,
  protein: 0,
  carbs: 0,
  fat: 0,
  ...extra,
})

describe('dayNutrients / averageNutrients', () => {
  it('summiert alle Nährwerte je Tag und mittelt über die Tage', () => {
    const m = dayNutrients([
      e('2026-12-07', 500, { protein: 30, fiber: 5, salt: 1.5 }),
      e('2026-12-07', 300, { protein: 10, fiber: null }),
      e('2026-12-08', 1000, { protein: 60, sugar: 20 }),
    ])
    expect(m.get('2026-12-07')).toMatchObject({ kcal: 800, protein: 40, fiber: 5, salt: 1.5, count: 2 })
    const avg = averageNutrients(m, ['2026-12-07', '2026-12-08'])
    expect(avg).toMatchObject({ kcal: 900, protein: 50, fiber: 2.5, sugar: 10 })
    expect(averageNutrients(m, [])).toBeNull()
  })
})

describe('habit', () => {
  // Woche Mo 7.12. – So 13.12., heute Sa 12.12.
  const week = { period: 'week' as const, start: '2026-12-07', end: '2026-12-13', today: '2026-12-12' }

  it('zählt abgeschlossene Tage; heute erst, wenn geschafft; Zukunft = null', () => {
    const done = new Set(['2026-12-07', '2026-12-08', '2026-12-10'])
    const h = habit({ ...week, hit: (d) => done.has(d) })
    expect(h.hits).toBe(3)
    expect(h.days).toBe(5) // Mo–Fr, heute noch offen
    expect(h.cells.map((c) => c.value)).toEqual([1, 1, 0, 1, 0, 0, null])
    expect(h.cells[5].today).toBe(true)

    const withToday = habit({ ...week, hit: (d) => done.has(d) || d === '2026-12-12' })
    expect(withToday.hits).toBe(4)
    expect(withToday.days).toBe(6)
  })

  it('ignoriert Tage vor dem ersten Eintrag', () => {
    const h = habit({ ...week, since: '2026-12-10', hit: () => true })
    expect(h.cells.map((c) => c.value)).toEqual([null, null, null, 1, 1, 1, null])
    expect(h.days).toBe(3)
  })

  it('fasst das Jahr zu Monaten zusammen (Anteil geschaffter Tage)', () => {
    const h = habit({
      period: 'year',
      start: '2026-01-01',
      end: '2026-12-31',
      today: '2026-02-10',
      hit: (d) => d.startsWith('2026-01') && Number(d.slice(8)) <= 15,
    })
    expect(h.cells).toHaveLength(12)
    expect(h.cells[0].value).toBeCloseTo(15 / 31)
    expect(h.cells[1]).toMatchObject({ key: '2026-02', value: 0, today: true })
    expect(h.cells[2].value).toBeNull()
    expect(h.hits).toBe(15)
    expect(h.days).toBe(31 + 9)
  })

  it('beschriftet Wochentage, Monatstage und Monate', () => {
    const h = habit({ ...week, hit: () => false })
    expect(habitAxis('week', h.cells)).toEqual(['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'])
    const m = habit({ period: 'month', start: '2026-12-01', end: '2026-12-31', today: '2026-12-12', hit: () => false })
    expect(habitAxis('month', m.cells).filter(Boolean)).toEqual(['1', '8', '15', '22', '29'])
    const y = habit({ period: 'year', start: '2026-01-01', end: '2026-12-31', today: '2026-12-12', hit: () => false })
    expect(habitAxis('year', y.cells).join('')).toBe('JFMAMJJASOND')
  })
})

describe('streak', () => {
  it('zählt bis gestern, solange heute noch offen ist', () => {
    const done = new Set(['2026-12-09', '2026-12-10', '2026-12-11'])
    expect(streak((d) => done.has(d), '2026-12-12')).toBe(3)
    expect(streak((d) => done.has(d) || d === '2026-12-12', '2026-12-12')).toBe(4)
    expect(streak((d) => done.has(d), '2026-12-12', '2026-12-10')).toBe(2)
    expect(streak(() => false, '2026-12-12')).toBe(0)
  })
})

describe('percentages', () => {
  it('rundet auf Summe 100', () => {
    expect(percentages([1, 1, 1])).toEqual([34, 33, 33])
    expect(percentages([0, 0])).toEqual([0, 0])
    const p = percentages([520, 830, 740, 290])
    expect(p.reduce((a, b) => a + b, 0)).toBe(100)
  })
})

describe('mealSplit / mealHint', () => {
  const entries = [
    { date: '2026-12-07', kcal: 400, meal: 'breakfast' as const },
    { date: '2026-12-07', kcal: 800, meal: 'dinner' as const },
    { date: '2026-12-08', kcal: 600, meal: null },
    { date: '2026-12-08', kcal: 200, meal: 'lunch' as const },
    { date: '2026-12-09', kcal: 9999, meal: 'lunch' as const }, // nicht im Zeitraum
  ]
  it('teilt kcal auf Mahlzeiten auf (ohne Mahlzeit = Snack), Ø je Tag', () => {
    const rows = mealSplit(entries, ['2026-12-07', '2026-12-08'])!
    expect(rows.map((r) => r.pct)).toEqual([20, 10, 40, 30])
    expect(rows.find((r) => r.meal === 'snack')).toMatchObject({ label: 'Snacks', kcal: 300 })
    expect(mealSplit(entries, [])).toBeNull()
    expect(mealSplit([{ date: '2026-12-07', kcal: 0, meal: 'lunch' }], ['2026-12-07'])).toBeNull()
  })
  it('nennt die größte Abweichung vom Plan ab 10 Punkten', () => {
    const rows = mealSplit(entries, ['2026-12-07', '2026-12-08'])!
    expect(mealHint(rows, { breakfast: 25, lunch: 35, dinner: 30, snack: 10 })).toBe(
      'Mittagessen: 10 % statt 35 % geplant',
    )
    expect(mealHint(rows, { breakfast: 20, lunch: 10, dinner: 40, snack: 30 })).toBeNull()
    expect(mealHint(null, { breakfast: 25, lunch: 35, dinner: 30, snack: 10 })).toBeNull()
  })
})

describe('topFoods', () => {
  it('gruppiert gleiche Namen und sortiert nach Häufigkeit, dann kcal', () => {
    const list = topFoods([
      { name: 'Skyr', kcal: 100 },
      { name: ' skyr ', kcal: 100 },
      { name: 'Haferflocken', kcal: 300 },
      { name: 'Pizza', kcal: 900 },
      { name: '', kcal: 500 },
      { name: 'Skyr', kcal: 100 },
    ])
    expect(list.map((f) => [f.name, f.count])).toEqual([
      ['Skyr', 3],
      ['Pizza', 1],
      ['Haferflocken', 1],
    ])
    expect(list[0].share).toBeCloseTo(300 / 2000)
    expect(topFoods([], 3)).toEqual([])
  })
})

describe('microAverage / lowMicros', () => {
  const m = (vit_c: number, folate: number) => ({
    vit_c,
    folate,
    vit_d: 0,
    vit_b12: 4,
    iron: 15,
    calcium: 1000,
    magnesium: 300,
    zinc: 14,
    potassium: 4000,
  })
  it('mittelt über Tage mit Daten und misst die Abdeckung', () => {
    const avg = microAverage(
      [
        { date: '2026-12-07', kcal: 1000, micros: m(110, 60) },
        { date: '2026-12-08', kcal: 1000, micros: m(55, 60) },
        { date: '2026-12-08', kcal: 1000, micros: null },
      ],
      ['2026-12-07', '2026-12-08'],
      'm',
    )!
    expect(avg.days).toBe(2)
    expect(avg.coverage).toBeCloseTo(2 / 3)
    expect(avg.rows.find((r) => r.key === 'vit_c')!.amount).toBe(82.5)
    // Vitamin D zählt nicht als knapp (kommt v. a. über Sonne)
    expect(lowMicros(avg).map((r) => r.key)).toEqual(['folate'])
  })
  it('ohne Daten null, bei wenig Abdeckung keine Warnung', () => {
    expect(microAverage([{ date: '2026-12-07', kcal: 500, micros: null }], ['2026-12-07'], null)).toBeNull()
    const thin = microAverage(
      [
        { date: '2026-12-07', kcal: 100, micros: m(0, 0) },
        { date: '2026-12-07', kcal: 900, micros: null },
      ],
      ['2026-12-07'],
      'f',
    )
    expect(thin!.coverage).toBeCloseTo(0.1)
    expect(lowMicros(thin)).toEqual([])
  })
})

describe('microSources', () => {
  it('nimmt je knappem Wert zwei Quellen, ohne Doppelte', () => {
    expect(microSources([{ key: 'folate' }, { key: 'magnesium' }])).toEqual([
      'Blattgemüse',
      'Hülsenfrüchte',
      'Nüsse',
      'Vollkorn',
    ])
    expect(microSources([{ key: 'iron' }, { key: 'magnesium' }], 3)).toEqual(['Fleisch', 'Hülsenfrüchte', 'Nüsse'])
  })
})

describe('kcalBalance / weekendGap', () => {
  it('summiert die Abweichung vom Ziel', () => {
    expect(
      kcalBalance([
        { kcal: 2200, target: 2000 },
        { kcal: 1700, target: 2000 },
        { kcal: 3000, target: 0 },
      ]),
    ).toBe(-100)
    expect(kcalBalance([{ kcal: 2000, target: 0 }])).toBeNull()
  })
  it('vergleicht Wochenende mit Werktagen', () => {
    // 2026-12-05 Sa, 2026-12-06 So, 07 Mo, 08 Di
    const gap = weekendGap([
      { date: '2026-12-05', kcal: 2800 },
      { date: '2026-12-06', kcal: 3000 },
      { date: '2026-12-07', kcal: 2200 },
      { date: '2026-12-08', kcal: 2400 },
    ])
    expect(gap).toBe(600)
    expect(weekendLine(gap)).toBe('Am Wochenende Ø 600 kcal mehr als werktags')
    expect(weekendLine(-100)).toBeNull()
    expect(weekendGap([{ date: '2026-12-07', kcal: 2000 }])).toBeNull()
  })
})

describe('weekRangeLabel', () => {
  it('kurz innerhalb eines Monats, sonst mit beiden Monaten', () => {
    expect(weekRangeLabel('2026-12-07', '2026-12-13')).toBe('7.–13. Dez.')
    expect(weekRangeLabel('2026-12-28', '2027-01-03')).toBe('28. Dez. – 3. Jan.')
  })
})

describe('foodTakeaway', () => {
  const base: TakeawayInput = {
    period: 'week',
    n: 5,
    inTarget: 4,
    avgKcal: 2550,
    avgTarget: 2600,
    logged: { hits: 6, days: 6 },
    protein: { hits: 5, days: 6 },
    meals: null,
    lowMicros: [],
  }
  it('lobt eine gute Woche', () => {
    expect(foodTakeaway(base)).toMatchObject({
      mood: 'proud',
      line: 'Starke Woche: Kalorien und Eiweiß sitzen – weiter so!',
    })
    expect(foodTakeaway({ ...base, period: 'month', protein: null })!.line).toBe(
      'Starker Monat: Kalorien sitzen – weiter so!',
    )
  })
  it('ohne Einträge oder ohne abgeschlossenen Tag nichts (das sagt die Hauptkarte)', () => {
    expect(foodTakeaway({ ...base, logged: { hits: 0, days: 5 } })).toBeNull()
    expect(foodTakeaway({ ...base, n: 0, avgKcal: null })).toBeNull()
  })
  it('nennt zuerst Lücken im Tagebuch', () => {
    const t = foodTakeaway({ ...base, logged: { hits: 3, days: 6 }, avgKcal: 3200 })!
    expect(t.line).toBe('3 Tage fehlen noch – trag sie nach, dann stimmt dein Schnitt.')
    expect(t.to).toBe('/nutrition')
  })
  it('zu viel, mit Snack-Hinweis', () => {
    const meals = [{ meal: 'snack' as const, label: 'Snacks', kcal: 800, pct: 30 }]
    expect(foodTakeaway({ ...base, avgKcal: 3000, meals })!.line).toBe(
      'Im Schnitt 400 kcal über Ziel – Snacks sind dein größter Hebel.',
    )
    expect(foodTakeaway({ ...base, avgKcal: 3000 })!.line).toBe('Im Schnitt 400 kcal über Ziel.')
  })
  it('Eiweiß, zu wenig, Vitamine, Start', () => {
    expect(foodTakeaway({ ...base, protein: { hits: 1, days: 6 } })!.line).toMatch(/^Eiweiß klappt an 1 von 6/)
    expect(foodTakeaway({ ...base, avgKcal: 2000 })!.line).toBe(
      'Im Schnitt 600 kcal unter Ziel – gönn dir ruhig etwas mehr.',
    )
    expect(foodTakeaway({ ...base, lowMicros: ['Folat', 'Magnesium'] })!.line).toBe(
      'Läuft gut! Nur Folat und Magnesium sind noch knapp.',
    )
    expect(foodTakeaway({ ...base, n: 2, logged: { hits: 2, days: 2 } })!.mood).toBe('cheer')
    expect(foodTakeaway({ ...base, inTarget: 1 })!.line).toBe('Im Schnitt passt es – 1 von 5 Tagen lagen im Ziel.')
  })
})
