import { describe, expect, it } from 'vitest'
import { NUDGE_GAP_MS, mayNudge, noteNudge, parseNudgeLog, tipPageFor } from './buddyNudge'

describe('tipPageFor', () => {
  it('ordnet Seiten und Ansichten zu', () => {
    expect(tipPageFor('/today')).toBe('today')
    expect(tipPageFor('/today', '?view=fortschritt')).toBe('progress')
    expect(tipPageFor('/')).toBe('training')
    expect(tipPageFor('/', '?view=verlauf')).toBeNull()
    expect(tipPageFor('/nutrition')).toBe('nutrition')
    expect(tipPageFor('/nutrition', '?view=tag')).toBe('nutrition')
    expect(tipPageFor('/nutrition', '?view=woche')).toBeNull()
    expect(tipPageFor('/sleep')).toBe('sleep')
    expect(tipPageFor('/profile')).toBeNull()
  })
})

describe('Popup-Häufigkeit', () => {
  const day = '2026-12-12'
  it('jeder Hinweis höchstens einmal am Tag', () => {
    const log = noteNudge(parseNudgeLog(null, day), 'a', 0)
    expect(mayNudge(log, 'a', NUDGE_GAP_MS * 10)).toBe(false)
    expect(mayNudge(log, 'b', NUDGE_GAP_MS * 10)).toBe(true)
  })
  it('Pause zwischen zwei Popups', () => {
    const log = noteNudge(parseNudgeLog(null, day), 'a', 1000)
    expect(mayNudge(log, 'b', 1000 + NUDGE_GAP_MS - 1)).toBe(false)
    expect(mayNudge(log, 'b', 1000 + NUDGE_GAP_MS)).toBe(true)
  })
  it('höchstens drei am Tag', () => {
    let log = parseNudgeLog(null, day)
    for (const k of ['a', 'b', 'c']) log = noteNudge(log, k, 0)
    expect(mayNudge(log, 'd', NUDGE_GAP_MS * 10)).toBe(false)
  })
  it('neuer Tag beginnt frisch, kaputte Werte stören nicht', () => {
    const raw = JSON.stringify(noteNudge(parseNudgeLog(null, day), 'a', 5))
    expect(parseNudgeLog(raw, '2026-12-13')).toEqual({ day: '2026-12-13', keys: [], last: 0 })
    expect(parseNudgeLog('{kaputt', day).keys).toEqual([])
  })
})
