import { describe, expect, it } from 'vitest'
import { applyDayChoice, parseDayChoice } from './dayChoice'

describe('parseDayChoice', () => {
  it('gilt nur am selben Tag', () => {
    const raw = JSON.stringify({ date: '2026-12-12', planId: 'p1' })
    expect(parseDayChoice(raw, '2026-12-12')).toBe('p1')
    expect(parseDayChoice(raw, '2026-12-13')).toBeNull()
  })
  it('kaputte oder leere Werte → keine Wahl', () => {
    expect(parseDayChoice(null, '2026-12-12')).toBeNull()
    expect(parseDayChoice('{kaputt', '2026-12-12')).toBeNull()
    expect(parseDayChoice(JSON.stringify({ date: '2026-12-12', planId: '' }), '2026-12-12')).toBeNull()
  })
})

describe('applyDayChoice', () => {
  const pick = { planId: 'a', fromRhythm: true, rest: false }
  const exists = (id: string) => ['a', 'b'].includes(id)
  it('ohne Wahl bleibt der Vorschlag', () => {
    expect(applyDayChoice(pick, null, exists)).toEqual({ ...pick, chosen: false })
  })
  it('gewählter Tag ersetzt den Vorschlag (auch am Ruhetag)', () => {
    expect(applyDayChoice({ ...pick, rest: true }, 'b', exists)).toEqual({
      planId: 'b',
      fromRhythm: false,
      rest: false,
      chosen: true,
    })
  })
  it('Wahl = Vorschlag oder gelöschter Tag zählt nicht', () => {
    expect(applyDayChoice(pick, 'a', exists).chosen).toBe(false)
    expect(applyDayChoice(pick, 'weg', exists)).toEqual({ ...pick, chosen: false })
  })
})
