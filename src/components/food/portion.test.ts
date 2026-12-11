import { describe, expect, it } from 'vitest'
import { defaultPortion, lastAmount, portionPresets } from './portion'

const e = (name: string, amount_g: number | null, date: string, created_at = date + 'T12:00:00Z') => ({
  name,
  amount_g,
  date,
  created_at,
})

describe('lastAmount', () => {
  it('nimmt die jüngste Menge desselben Lebensmittels', () => {
    const h = [e('Skyr', 150, '2026-12-01'), e('Skyr (250 g)', 250, '2026-12-05'), e('Quark', 500, '2026-12-06')]
    expect(lastAmount('Skyr', h)).toBe(250)
  })
  it('am selben Tag zählt der spätere Eintrag', () => {
    const h = [
      e('Reis', 120, '2026-12-05', '2026-12-05T18:00:00Z'),
      e('Reis', 80, '2026-12-05', '2026-12-05T08:00:00Z'),
    ]
    expect(lastAmount('Reis', h)).toBe(120)
  })
  it('ohne Menge oder unbekannt → null', () => {
    expect(lastAmount('Skyr', [e('Skyr', null, '2026-12-05')])).toBeNull()
    expect(lastAmount('Banane', [e('Skyr', 150, '2026-12-05')])).toBeNull()
  })
})

describe('defaultPortion', () => {
  it('letztes Mal vor Standard', () => {
    expect(defaultPortion({ name: 'Haferflocken' }, [e('Haferflocken', 80, '2026-12-10')])).toBe(80)
  })
  it('Standard: 100 g, Getränke 250 ml', () => {
    expect(defaultPortion({ name: 'Magerquark' }, [])).toBe(100)
    expect(defaultPortion({ name: 'Cola', isDrink: true }, [])).toBe(250)
  })
})

describe('portionPresets', () => {
  it('enthält die Standardmenge, sortiert und ohne Doppelte', () => {
    expect(portionPresets(100)).toEqual([50, 100, 150, 200, 250])
    expect(portionPresets(80)).toEqual([50, 80, 100, 150, 200, 250])
  })
  it('Getränke in ml-Größen', () => {
    expect(portionPresets(250, true)).toEqual([200, 250, 330, 500])
  })
  it('höchstens sechs Werte, die Standardmenge bleibt', () => {
    const p = portionPresets(30, false)
    expect(p.length).toBeLessThanOrEqual(6)
    expect(p).toContain(30)
    expect(portionPresets(400)).toContain(400)
    expect(portionPresets(400).length).toBeLessThanOrEqual(6)
  })
})
