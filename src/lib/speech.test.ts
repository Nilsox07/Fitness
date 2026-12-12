import { describe, expect, it } from 'vitest'
import { rmsToLevel, speechErrorText } from './speech'

describe('Spracheingabe', () => {
  it('Lautstärke wird auf 0–1 begrenzt', () => {
    expect(rmsToLevel(-10)).toBe(0)
    expect(rmsToLevel(4)).toBe(0.5)
    expect(rmsToLevel(30)).toBe(1)
    expect(rmsToLevel(NaN)).toBe(0)
  })

  it('verständliche Fehlertexte', () => {
    expect(speechErrorText(7)).toMatch(/Nichts verstanden/)
    expect(speechErrorText('not-allowed')).toMatch(/Mikrofon/)
    expect(speechErrorText(2)).toMatch(/Verbindung/)
    expect(speechErrorText(42)).toMatch(/nochmal/)
  })
})
