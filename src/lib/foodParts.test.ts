import { describe, expect, it } from 'vitest'
import {
  combineParts,
  editParts,
  entriesFromSavedMeal,
  isMissingParts,
  partAmounts,
  partsOf,
  scaleParts,
  splitRows,
  toPart,
} from './foodParts'

const brot = toPart({
  name: 'Mischbrot',
  amount_g: 50,
  kcal: 110,
  protein: 3.5,
  carbs: 21,
  fat: 0.6,
  fiber: 2.5,
  sugar: 0.8,
  sat_fat: 0.1,
  salt: 0.6,
  micros: { iron: 0.8 },
})
const wurst = toPart({
  name: 'Mettwurst',
  amount_g: 30,
  kcal: 120,
  protein: 5,
  carbs: 0.3,
  fat: 11,
  fiber: 0,
  sugar: 0.2,
  sat_fat: 4,
  salt: 1.1,
  micros: { iron: 0.4, vit_b12: 0.3 },
})

describe('Zusammengesetzte Einträge', () => {
  it('summiert alle Werte und behält die Teile', () => {
    const e = combineParts('Mischbrot mit Mettwurst', [brot, wurst])
    expect(e.name).toBe('Mischbrot mit Mettwurst')
    expect(e.kcal).toBe(230)
    expect(e.protein).toBe(8.5)
    expect(e.fat).toBe(11.6)
    expect(e.salt).toBe(1.7)
    expect(e.amount_g).toBe(80)
    expect(e.micros).toEqual({ iron: 1.2, vit_b12: 0.3 })
    expect(e.parts).toHaveLength(2)
  })

  it('ohne Grammangabe bei einem Teil keine Gesamtmenge', () => {
    const e = combineParts('X', [brot, { ...wurst, amount_g: null }])
    expect(e.amount_g).toBeNull()
  })

  it('ohne Titel: Namen der Teile', () => {
    expect(combineParts('  ', [brot, wurst]).name).toBe('Mischbrot, Mettwurst')
  })

  it('partsOf liest robust und braucht mindestens zwei Teile', () => {
    expect(partsOf({ parts: null })).toEqual([])
    expect(partsOf({ parts: [brot] })).toEqual([])
    expect(partsOf({ parts: 'kaputt' })).toEqual([])
    expect(partsOf({ parts: [brot, wurst] }).map((p) => p.name)).toEqual(['Mischbrot', 'Mettwurst'])
  })

  it('Portion ändern skaliert alle Teile', () => {
    const [b] = scaleParts([brot, wurst], 2)
    expect(b.amount_g).toBe(100)
    expect(b.kcal).toBe(220)
    expect(b.micros?.iron).toBe(1.6)
  })

  it('ohne Spalte wird wieder aufgeteilt', () => {
    const row = { date: '2026-12-11', meal: 'lunch', ...combineParts('Brot', [brot, wurst]) }
    const rows = splitRows([row, { date: '2026-12-11', meal: 'lunch', name: 'Apfel', kcal: 50, parts: null }])
    expect(rows.map((r) => r.name)).toEqual(['Mischbrot', 'Mettwurst', 'Apfel'])
    expect(rows.every((r) => !('parts' in r))).toBe(true)
    // feste ID (offline vergeben) nicht auf mehrere Teile kopieren
    const withId = splitRows([{ id: 'x1', ...row }])
    expect(withId.every((r) => !('id' in r))).toBe(true)
    expect(rows[0]).toMatchObject({ date: '2026-12-11', meal: 'lunch', kcal: 110 })
  })

  it('gespeicherte Mahlzeit wird ein Eintrag', () => {
    const rows = entriesFromSavedMeal('Pausenbrot', [brot, wurst], '2026-12-11', 'snack')
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ name: 'Pausenbrot', kcal: 230, meal: 'snack' })
    expect(entriesFromSavedMeal('Nur Brot', [brot], '2026-12-11', 'snack')[0].name).toBe('Mischbrot')
  })

  it('erkennt die fehlende Spalte', () => {
    expect(isMissingParts({ code: 'PGRST204', message: "Could not find the 'parts' column" })).toBe(true)
    expect(isMissingParts({ code: '23505', message: 'duplicate' })).toBe(false)
  })
})

describe('editParts – einzelne Zutaten ändern', () => {
  const brot = toPart({ name: 'Mischbrot', amount_g: 100, kcal: 220, protein: 7, carbs: 42, fat: 1.5 })
  const wurst = toPart({ name: 'Mettwurst', amount_g: 40, kcal: 160, protein: 6, carbs: 0, fat: 15 })
  const sosse = toPart({ name: 'Soße', amount_g: null, kcal: 80, protein: 1, carbs: 6, fat: 6 })

  it('unverändert bleibt alles gleich', () => {
    expect(editParts([brot, wurst], partAmounts([brot, wurst]))).toEqual([brot, wurst])
  })

  it('Menge eines Teils ändern rechnet nur diesen Teil um', () => {
    const [b, w] = editParts([brot, wurst], [150, 40])
    expect(b.amount_g).toBe(150)
    expect(b.kcal).toBe(330)
    expect(w).toEqual(wurst)
    expect(combineParts('', [b, w]).kcal).toBe(490)
  })

  it('Teil entfernen', () => {
    expect(editParts([brot, wurst, sosse], [100, null, 1]).map((p) => p.name)).toEqual(['Mischbrot', 'Soße'])
  })

  it('Teile ohne Gramm: Menge ist ein Faktor auf die Portion', () => {
    const [s] = editParts([sosse], [0.5])
    expect(s.kcal).toBe(40)
    expect(partAmounts([sosse])).toEqual([1])
  })
})
