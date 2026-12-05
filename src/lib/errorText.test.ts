import { describe, expect, it } from 'vitest'
import { errText } from './errorText'

describe('Fehlertexte', () => {
  it('Netzwerk & englische Rohtexte werden deutsch', () => {
    expect(errText(new TypeError('Failed to fetch'), 'x')).toMatch(/Keine Verbindung/)
    expect(errText(new Error('Unexpected token < in JSON'), 'Suche fehlgeschlagen.')).toBe('Suche fehlgeschlagen.')
    expect(errText(new Error('Bitte einen Namen eingeben.'))).toBe('Bitte einen Namen eingeben.')
    expect(errText(null, 'Fehler')).toBe('Fehler')
  })
})
